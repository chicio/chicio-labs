# The design system plays the sound

The design system already kept the Sound Preference. With the Matrix sounds it also plays them: one shared Web Audio
engine (a single audio context, unlocked by the visitor's first click or keypress, silent when the Sound Preference is
off) and the Rain Sound, generated beside `MatrixRain` from the rain settings, so it follows both renderers and stops
whenever the rain stops falling. A host never opens an audio context of its own: it asks the engine for a sound, as the
Website's Terminal does.

## Considered Options

- **The Website plays everything**: no change to the published package, but the rain settings, the rain's pause and
  both of its renderers live in the design system, so the Website would have to rebuild their logic to know when the
  rain is falling.
- **The WebGPU rain package plays the Rain Sound**: it holds only one of the two renderers (the 2D fallback belongs to
  the design system) and knows nothing about the Sound Preference.

## Consequences

- A UI library now makes sound. Every sound goes through the Sound Preference, a single on/off: the Rain Sound plays
  wherever the rain falls while it is on, with no switch of its own and no page asking for it.
- The Sound Preference, the Terminal sounds, the soundtrack and the Rain Sound's silence request are public exports
  (the engine is not, and the Rain Sound plays inside `MatrixRain`): a minor release of `matrix-design-system`.
- The package ships no audio. The Rain Sound's room and opening boom are files the host supplies, as it supplies its
  other assets (ADR-0001); without them the Rain Sound is the code's chirps alone.
