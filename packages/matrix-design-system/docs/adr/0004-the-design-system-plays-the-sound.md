# The design system plays the sound

The design system already kept the Sound Preference. With the Matrix sounds it also plays them: one shared Web Audio
engine (a single audio context, unlocked by the visitor's first click or keypress, silent when the Sound Preference is
off) and the Matrix Background Music, from a player the host mounts once, around all of its pages, so the music carries
on from page to page. A host never opens an audio context of its own: it asks the engine for a sound, as the Website's
Terminal does.

## Considered Options

- **The Website plays everything**: no change to the published package, but the engine, its unlocking at the first
  gesture and the music's synthesis would live in one host, and every other host of the design system would rebuild
  them.
- **The music follows the rain, inside `MatrixRain`**: how it was first built, as the Rain Sound. Every page mounts its
  own rain, so the music stopped and started over on every page change and was silent on pages without rain, and
  knowing when the rain was falling meant following both of its renderers.

## Consequences

- A UI library now makes sound. Every sound goes through the Sound Preference, a single on/off: the Matrix Background
  Music plays on every page while it is on, with no switch of its own.
- The Sound Preference, the Terminal sounds, the soundtrack, the Matrix Background Music and its silence request are
  public exports (the engine is not): a minor release of `matrix-design-system`.
- The package ships no audio. The music's room and opening boom are files the host supplies, as it supplies its other
  assets (ADR-0001); without them the Matrix Background Music is the code's chirps alone.
