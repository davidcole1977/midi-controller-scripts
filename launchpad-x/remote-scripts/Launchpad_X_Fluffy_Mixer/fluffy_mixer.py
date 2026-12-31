"""Mute, solo and arm for the 8 highlighted tracks, on the Launchpad X.

Runs in the Launchpad's Custom mode 4 on the "LPX MIDI" port, alongside Live's
built-in Launchpad X script, which uses the "LPX DAW" port.

The tracks are the ones inside the coloured outline in Live's Session View, which
belongs to the built-in script. The top row of the grid moves it in sets of 8. The
Launchpad's arrow buttons move it too, but only in Session mode: they send nothing
in Custom modes.

The LEDs always follow Live: pressing a pad only changes the track, and the
resulting change in Live is what updates the LED.

The Launchpad forgets our colours when it leaves Custom mode 4, and doesn't tell
us when it returns, so we regularly ask which layout is showing and redraw. The
pads are ignored in other layouts, because Note mode sends the same notes.

The Launchpad also blanks our colours when Live's built-in script switches Note
mode between its drum and scale layouts. That happens when the armed track (or
the selected one, if none is armed) changes between a drum rack and another
instrument. We can't prevent it, so we relight the pads in a quick burst.
"""

from functools import partial

import Live
from _Framework.ButtonElement import ButtonElement
from _Framework.ControlSurface import ControlSurface
from _Framework.InputControlElement import MIDI_NOTE_TYPE

NUM_TRACKS = 8
BUILT_IN_SCRIPT = "Launchpad_X"

# Novation: "Selecting layouts". Sent without a layout, it asks for the current one.
LAYOUT_COMMAND = (0xF0, 0x00, 0x20, 0x29, 0x02, 0x0C, 0x00)
LAYOUT_QUERY = LAYOUT_COMMAND + (0xF7,)
CUSTOM_MODE_4 = 7
LAYOUT_QUERY_INTERVAL = 1  # ticks of about 100 ms

# The blanking happens a few milliseconds after the armed track changes.
RELIGHT_INTERVAL = 10  # milliseconds
RELIGHT_COUNT = 15

# MIDI channel sent by the pads in Custom mode 4 (0 means channel 1).
PAD_CHANNEL = 0

# Novation: note-on on channel 1 sets a static colour, velocity is the colour.
LED_NOTE_ON = 0x90
LED_OFF = 0

# Track property: (first note in the row, colour when on, colour when off).
# Colours are from the palette in Novation's Programmer's Reference Guide. Exact
# RGB colours need a SysEx message that also turns off the menu button lights.
ROWS = {
    # Mute is pale when on, like Live's track button, which is orange when unmuted.
    "mute": (31, 12, 9),  # third row from the bottom, orange
    "solo": (21, 45, 91),  # second row, blue
    "arm": (11, 5, 107),  # bottom row, red
}

# Top row of the grid: each pad highlights a set of 8 tracks.
FIRST_SET_NOTE = 81
SET_SELECTED_COLOUR = 13  # yellow
SET_AVAILABLE_COLOUR = 1  # grey

# First note in each of the four middle rows, which we don't use.
UNUSED_ROWS = (71, 61, 51, 41)


def has_property(track, name):
    """Some tracks, such as groups, can't be armed."""
    if track == None:  # noqa: E711
        return False  # A track deleted in Live compares equal to None.
    return name != "arm" or track.can_be_armed


class FluffyMixer(ControlSurface):
    def __init__(self, c_instance):
        super().__init__(c_instance)
        self._tracks = []
        self._track_listeners = []
        self._is_showing = False
        self._relights_left = 0
        self._relight_timer = Live.Base.Timer(
            callback=self._relight, interval=RELIGHT_INTERVAL, repeat=True
        )
        with self.component_guard():
            self._buttons = [
                self._create_button(first_note + column, partial(self._on_pad, name, column))
                for name, (first_note, _, _) in ROWS.items()
                for column in range(NUM_TRACKS)
            ] + [
                self._create_button(FIRST_SET_NOTE + column, partial(self._on_set_pad, column))
                for column in range(NUM_TRACKS)
            ] + [
                self._create_button(first_note + column, self._on_unused_pad)
                for first_note in UNUSED_ROWS
                for column in range(NUM_TRACKS)
            ]
        self.song().view.add_selected_track_listener(self._start_relighting)
        self._update_tracks()
        self._query_layout()
        self.log_message("Fluffy Mixer loaded")

    def disconnect(self):
        self._relight_timer.stop()
        self._relight_timer = None
        self.song().view.remove_selected_track_listener(self._start_relighting)
        self._remove_track_listeners()
        self._tracks = []
        self._update_all_leds()
        super().disconnect()

    def refresh_state(self):
        """Called by Live when the Launchpad is connected or reconnected."""
        super().refresh_state()
        self._update_all_leds()

    def _query_layout(self):
        self._send_midi(LAYOUT_QUERY)
        self.schedule_message(LAYOUT_QUERY_INTERVAL, self._query_layout)

    def handle_sysex(self, midi_bytes):
        """Receive the reply to the layout query."""
        if tuple(midi_bytes[:-2]) == LAYOUT_COMMAND:
            self._set_showing(midi_bytes[-2] == CUSTOM_MODE_4)
            self._update_tracks()
            # Redraw every time, in case the Launchpad has blanked our colours.
            self._update_all_leds()

    def _set_showing(self, is_showing):
        if is_showing == self._is_showing:
            return
        self._is_showing = is_showing
        for button in self._buttons:
            button.suppress_script_forwarding = not is_showing

    def _start_relighting(self):
        self._relights_left = RELIGHT_COUNT
        self._relight_timer.restart()

    def _relight(self):
        self._update_all_leds()
        self._relights_left -= 1
        if self._relights_left <= 0:
            self._relight_timer.stop()

    def _create_button(self, note, listener):
        button = ButtonElement(True, MIDI_NOTE_TYPE, PAD_CHANNEL, note)
        button.add_value_listener(listener)
        button.suppress_script_forwarding = True  # until Custom mode 4 is showing
        return button

    def _on_pad(self, name, column, velocity):
        if velocity == 0 or column >= len(self._tracks):
            return
        track = self._tracks[column]
        if has_property(track, name):
            turn_on = not getattr(track, name)
            setattr(track, name, turn_on)
            if turn_on and self._is_exclusive(name):
                self._turn_off_others(name, track)

    def _on_set_pad(self, column, velocity):
        script = self._built_in_script()
        if velocity == 0 or not script:
            return
        highlight = script._session_ring
        first_track = column * NUM_TRACKS
        if first_track < len(highlight.tracks_to_use()):
            with script.component_guard():
                highlight.set_offsets(first_track, highlight.scene_offset)
            self._update_tracks()
            self._update_all_leds()

    def _on_unused_pad(self, velocity):
        """Do nothing. Without a listener, Live would play the note on armed tracks."""

    def _is_exclusive(self, name):
        """Follow Live's own settings for exclusive solo and arm."""
        if name == "solo":
            return self.song().exclusive_solo
        if name == "arm":
            return self.song().exclusive_arm
        return False

    def _turn_off_others(self, name, chosen_track):
        """Includes tracks outside the highlight, as clicking in Live does."""
        tracks = list(self.song().tracks)
        if name == "solo":
            tracks += self.song().return_tracks
        for track in tracks:
            if track != chosen_track and has_property(track, name) and getattr(track, name):
                setattr(track, name, False)

    def _built_in_script(self):
        """None if it isn't running, or hasn't finished starting."""
        for script in Live.Application.get_application().control_surfaces:
            if type(script).__name__ == BUILT_IN_SCRIPT and getattr(script, "_session_ring", None):
                return script
        return None

    def _highlighted_tracks(self):
        script = self._built_in_script()
        if script:
            return list(script._session_ring.controlled_tracks())
        return list(self.song().visible_tracks)[:NUM_TRACKS]

    def _update_tracks(self):
        """Follow the highlight, and tracks being added, removed or reordered."""
        tracks = self._highlighted_tracks()
        if tracks == self._tracks:
            return
        self._remove_track_listeners()
        self._tracks = tracks
        for column, track in enumerate(self._tracks):
            for name in ROWS:
                if has_property(track, name):
                    listener = partial(self._on_property_changed, name, column)
                    getattr(track, f"add_{name}_listener")(listener)
                    self._track_listeners.append((track, name, listener))
        self._update_all_leds()

    def _on_property_changed(self, name, column):
        self._update_led(name, column)
        if name == "arm":
            self._start_relighting()

    def _remove_track_listeners(self):
        for track, name, listener in self._track_listeners:
            # A track deleted in Live compares equal to None.
            if track != None and getattr(track, f"{name}_has_listener")(listener):  # noqa: E711
                getattr(track, f"remove_{name}_listener")(listener)
        self._track_listeners = []

    def _update_all_leds(self):
        for name in ROWS:
            for column in range(NUM_TRACKS):
                self._update_led(name, column)
        self._update_set_leds()

    def _update_set_leds(self):
        script = self._built_in_script()
        highlight = script._session_ring if script else None
        for column in range(NUM_TRACKS):
            first_track = column * NUM_TRACKS
            colour = LED_OFF
            if highlight and first_track < len(highlight.tracks_to_use()):
                is_selected = highlight.track_offset == first_track
                colour = SET_SELECTED_COLOUR if is_selected else SET_AVAILABLE_COLOUR
            self._send_led(FIRST_SET_NOTE + column, colour)

    def _update_led(self, name, column):
        first_note, on_colour, off_colour = ROWS[name]
        colour = LED_OFF
        if column < len(self._tracks):
            track = self._tracks[column]
            if has_property(track, name):
                colour = on_colour if getattr(track, name) else off_colour
        self._send_led(first_note + column, colour)

    def _send_led(self, note, colour):
        if self._is_showing:
            self._send_midi((LED_NOTE_ON, note, colour))
