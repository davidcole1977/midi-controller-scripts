from .n32b_fluffy_mixer import N32BFluffyMixer


def create_instance(c_instance):
    """Called by Ableton Live to load the script."""
    return N32BFluffyMixer(c_instance)
