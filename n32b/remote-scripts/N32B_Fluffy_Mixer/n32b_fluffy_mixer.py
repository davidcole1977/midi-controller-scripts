"""Sends, pan and level for the 8 highlighted tracks, on the SHIK N32B.

Each column of knobs is a track. The tracks are the ones inside the coloured outline
in Live's Session View, which belongs to Live's built-in Launchpad X script.

Live maps the sends and pan itself, so those knobs follow its Takeover Mode setting.
It can't limit a mapping's range, so the script sets the levels, to stop at 0 dB. Those
knobs always work like Live's Pick-Up mode.
"""

from functools import partial

import Live
from _Framework.ControlSurface import ControlSurface
from _Framework.EncoderElement import EncoderElement
from _Framework.InputControlElement import MIDI_CC_TYPE

NUM_TRACKS = 8
NUM_ROWS = 4
BUILT_IN_SCRIPT = "Launchpad_X"
UPDATE_INTERVAL = 1  # ticks of about 100 ms

# The N32B's factory settings: knobs 1 to 32 send CC 0 to 31 on channel 1. They're
# numbered down each column, so knobs 1 to 4 are the first track.
KNOB_CHANNEL = 0  # 0 means channel 1
FIRST_KNOB_CC = 0
MAX_KNOB_VALUE = 127

LEVEL_ROW = 3  # counting from 0
MAX_LEVEL = 0.85  # 0 dB. Live's levels run from 0 to 1, which is +6 dB.


def track_parameters(track):
    """What a column of knobs controls, from top to bottom."""
    mixer = track.mixer_device
    sends = list(mixer.sends)[:2]
    sends += [None] * (2 - len(sends))  # there may be fewer than 2 return tracks
    return sends + [mixer.panning, mixer.volume]


class N32BFluffyMixer(ControlSurface):
    def __init__(self, c_instance):
        super().__init__(c_instance)
        self._parameters = [None] * (NUM_TRACKS * NUM_ROWS)
        self._level_knob_positions = {}
        with self.component_guard():
            self._knobs = [
                self._create_knob(index)
                for index in range(NUM_TRACKS * NUM_ROWS)
            ]
        self._update()
        self.log_message("N32B Fluffy Mixer loaded")

    def _create_knob(self, index):
        knob = EncoderElement(
            MIDI_CC_TYPE, KNOB_CHANNEL, FIRST_KNOB_CC + index, Live.MidiMap.MapMode.absolute
        )
        if self._is_level(index):
            knob.add_value_listener(partial(self._on_level_knob, index))
        else:
            knob.add_value_listener(self._on_unused_knob)
        return knob

    def _is_level(self, index):
        return index % NUM_ROWS == LEVEL_ROW

    def _on_unused_knob(self, value):
        """Do nothing. Without a listener, Live would send the CC to armed tracks,
        where knob 2 would act as a mod wheel."""

    def _on_level_knob(self, index, value):
        """Set the level, but only once the knob reaches or passes the current one."""
        position = value / MAX_KNOB_VALUE * MAX_LEVEL
        previous = self._level_knob_positions.get(index, position)
        self._level_knob_positions[index] = position

        parameter = self._parameters[index]
        # A track deleted in Live has a parameter that compares equal to None.
        if parameter == None or not parameter.is_enabled:  # noqa: E711
            return
        # A level above 0 dB is out of reach, so it's picked up at the top of the knob.
        current = min(parameter.value, MAX_LEVEL)
        one_step = MAX_LEVEL / MAX_KNOB_VALUE
        if min(previous, position) - one_step <= current <= max(previous, position) + one_step:
            parameter.value = position

    def _update(self):
        """Follow the highlight, and tracks or sends being added, removed or reordered."""
        parameters = self._highlighted_parameters()
        if parameters != self._parameters:
            self._parameters = parameters
            with self.component_guard():
                for index, parameter in enumerate(parameters):
                    if not self._is_level(index):
                        self._connect(self._knobs[index], parameter)
        self.schedule_message(UPDATE_INTERVAL, self._update)

    def _connect(self, knob, parameter):
        is_used = parameter is not None
        if is_used:
            knob.connect_to(parameter)
        else:
            knob.release_parameter()
        knob.suppress_script_forwarding = is_used  # Live handles knobs that are in use

    def _highlighted_parameters(self):
        parameters = []
        for track in self._highlighted_tracks()[:NUM_TRACKS]:
            parameters += track_parameters(track)
        return parameters + [None] * (len(self._knobs) - len(parameters))

    def _highlighted_tracks(self):
        """The first 8 tracks if the built-in script isn't running or ready."""
        for script in Live.Application.get_application().control_surfaces:
            if type(script).__name__ == BUILT_IN_SCRIPT and getattr(script, "_session_ring", None):
                return list(script._session_ring.controlled_tracks())
        return list(self.song().visible_tracks)
