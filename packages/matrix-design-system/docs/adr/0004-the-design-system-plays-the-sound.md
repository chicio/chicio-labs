# The design system plays the sound

The design system already kept the Sound Preference. With the Matrix sounds it also plays them: one shared Web Audio
engine (a single audio context, unlocked by the visitor's first click or keypress, silent when the Sound Preference is
off) and the Matrix Background Music, from a player the host mounts once, around all of its pages, so the music carries
on from page to page. A host never opens an audio context of its own: it asks the engine for a sound, as the Website's
Terminal does.

Browsers keep a page silent until the visitor interacts with it, so on a first landing in a tab the music waits for
the first click, key press or tap, and nothing is created or fetched before it. Once the music has started in a tab,
a later page load in that tab tries to start it on arrival: Chromium allows it after an interaction on the same site,
WebKit does not, and where the browser refuses the music waits for the first gesture as before. The opening boom is
marked as played only once it starts, so a tab hears it exactly once, even when the first start is cut short.

## Considered Options

- **The Website plays everything**: no change to the published package, but the engine, its unlocking at the first
  gesture and the music's synthesis would live in one host, and every other host of the design system would rebuild
  them.
- **The music follows the rain, inside `MatrixRain`**: how it was first built, as the Rain Sound. Every page mounts its
  own rain, so the music stopped and started over on every page change and was silent on pages without rain, and
  knowing when the rain was falling meant following both of its renderers.
- **Every page load waits for its own first gesture**: how the music first started, so a page load never made an
  audio context before a click. A full page load then silenced the music until the next click, even where the browser
  would have let it play.

## Consequences

- A UI library now makes sound. Every sound goes through the Sound Preference, a single on/off: the Matrix Background
  Music plays on every page while it is on, with no switch of its own.
- The Sound Preference, the Terminal sounds, the soundtrack, the Matrix Background Music and its silence request are
  public exports (the engine is not): a minor release of `matrix-design-system`.
- The package ships no audio. The music's room and opening boom are files the host supplies, as it supplies its other
  assets (ADR-0001); without them the Matrix Background Music is the code's chirps alone.
- The music only carries on through navigations that stay within the page: a host's internal links must go through
  its router (a Binding), since a full page load starts the music over, waiting for a gesture where the browser
  requires one.
