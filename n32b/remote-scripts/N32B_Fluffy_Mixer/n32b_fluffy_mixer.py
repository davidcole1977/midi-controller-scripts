"""Sends, pan and level for the 8 highlighted tracks, on the SHIK N32B.

Each column of knobs is a track. The tracks are the ones inside the coloured outline
in Live's Session View, which belongs to Live's built-in Launchpad X script.

Live does the mapping itself, so the knobs follow its Takeover Mode setting.
"""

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
        with self.component_guard():
            self._knobs = [
                self._create_knob(FIRST_KNOB_CC + index)
                for index in range(NUM_TRACKS * NUM_ROWS)
            ]
        self._update()
        self.log_message("N32B Fluffy Mixer loaded")

    def _create_knob(self, cc):
        knob = EncoderElement(MIDI_CC_TYPE, KNOB_CHANNEL, cc, Live.MidiMap.MapMode.absolute)
        knob.add_value_listener(self._on_unused_knob)
        return knob

    def _on_unused_knob(self, value):
        """Do nothing. Without a listener, Live would send the CC to armed tracks,
        where knob 2 would act as a mod wheel."""

    def _update(self):
        """Follow the highlight, and tracks or sends being added, removed or reordered."""
        parameters = self._highlighted_parameters()
        if parameters != self._parameters:
            self._parameters = parameters
            with self.component_guard():
                for knob, parameter in zip(self._knobs, parameters):
                    self._connect(knob, parameter)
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
