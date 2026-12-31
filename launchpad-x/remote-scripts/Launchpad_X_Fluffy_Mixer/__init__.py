from .fluffy_mixer import FluffyMixer


def create_instance(c_instance):
    """Called by Ableton Live to load the script."""
    return FluffyMixer(c_instance)
