# Simulations use a third-party design system, only behind a Threshold

The site is drawn entirely with its own Matrix Design System, yet its first Simulation (Final Fantasy VII over the
Videogames Collection) is drawn with a second, third-party one: `@bruceblay/materia-ui`, a fan recreation of the 1997
Final Fantasy VII menus. The two never share a screen. A visitor loads the Simulation from a Videogames page, a
Threshold carries them out of the Matrix and into the game (the page they are on spins into a Final Fantasy battle
start) and back, and everything between the two crossings is pure Final Fantasy VII. Coherence comes from that rule and
from what both sides share (the same Collection data, the Motion Preference and the Sound Preference), not from
blending two visual languages into a compromise.

## Considered Options

- **Blend**: Final Fantasy windows inside the Matrix pages, recoloured with Matrix greens. Cheapest, but it puts two
  typographies, two motion languages and two cursor models on one screen.
- **A screen inside the page**: the Simulation playing in a drawn CRT inside a Matrix page. Diegetic, but cramped,
  and hopeless on a phone.
- **Restyle the whole Videogames Section**: immersive, but every indexed page would change language and a Nintendo
  Game would end up in a Final Fantasy menu.
- **Only the library's CSS, or a vendored copy, with our own components**: full control and no beta dependencies, at
  the cost of rebuilding its keyboard behaviour; rejected because the package is used as its author intended and
  stays contained.

## Consequences

- The package is loaded only by the Simulation's lazily loaded client bundle: its JavaScript, stylesheet and fonts
  never reach any other page. It ships no `"use client"` directive, so it is only ever imported from client modules.
- It is pinned to an exact version and `dependabot-auto-merge.yml` never merges it: a release of it is a change of
  look and sound that no check can see, and under 0.x its "minor" bumps break freely.
- Full homage: the Simulation plays the original Final Fantasy VII music and sounds, and later the film's music, as
  files Fabrizio supplies under `public/media/audio/`. They are copyrighted and hosted knowingly, as the Easter Egg
  film clips already are. The package's menu font, Reactor7, is licensed CC BY-NC-SA 3.0, so the site must stay
  non-commercial while it uses it.
- A Simulation has no URL of its own: it adds one history entry, so Back leaves through the Threshold, and there are no
  links into it. Where it can be loaded from is decided by the MDX of the page that offers it.
