---
name: write-new-console
description: "Add a physical Console to the Website videogames collection with owner photos, hardware specs and a verified model. For a Game on an existing Console use write-new-videogame."
user_invocable: true
---

# Add a Console

Work from the repository root. Read apps/website/GLOSSARY.md and the applicable rules. Write English content.
Use apps/website/src/content/videogames/console/playstation-portable/content.mdx as the structural example
for a handheld. Read the actual file before drafting. Do not copy its facts, SKU, startup video or media paths.
Before creating files, fetch and branch off the updated origin/main.

1. Inspect the supplied photos in the requested order. Verify the exact hardware revision against manufacturer
   sources. Ask for the model code and acquisition year if unknown. Never infer acquisition from EXIF dates.
   Do not publish serial numbers, account names, barcodes identifying the unit or private backgrounds.
   Distinguish the model SKU from a unique serial number. When a photo shows private details, ask for a safe
   replacement or, with the user's approval, cover them with a solid opaque fill, never blur or pixelation.
   Work on a temporary copy outside the repository, open the result at full size and check that nothing
   identifying is still readable anywhere in the photo.
2. Check existing Console names, aliases and slugs. Prefer a supplied canonical slug, otherwise derive a lowercase
   hyphenated name (PlayStation Vita → playstation-vita). Stop on a duplicate. Create no placeholder Games.
   Use one canonical display name for title, metadata.name and future Game metadata.console.
3. Locate a separate model logo supplied by the user or approved for reuse. Ask if unavailable. Before
   downloading one, check its licence, then get the user's approval of the source, file and licence.
   JPEG, PNG and SVG work (SVG needs the checkout's node_modules). Transparency is flattened on white, so a white
   or very light logo becomes invisible: pick a dark or colored version and look at logo.jpg. Reuse an existing
   manufacturer logo under apps/website/src/content/videogames/media/manufacturer when applicable.
   Set ENTRY to apps/website/src/content/videogames/console/<slug>. Run once with all approved JPEG/PNG photos
   as separate arguments in display order. Choose the most representative photo first. Keep originals untouched.

```bash
uv run --script ai-plugins/claude-code/website-content/skills/write-new-console/prepare-photos.py --kind console --entry "$ENTRY" --logo "$LOGO" "${PHOTOS[@]}"
```

4. Write content.mdx at ENTRY. Follow the neighboring Console's YAML indentation and component imports.
   Include title, description, today's date, image, tags and authors [fabrizio_duroni]. Set image to
   /media/content/videogames/console/<slug>/gallery/1.jpeg. Include metadata.logo (same URL base plus /logo.jpg),
   releaseYear, acquiredYear, bits, generation, manufacturer, manufacturerLogo, name and sku as strings.
   releaseYear is the first release anywhere of the console family the entry is named after, not of the owned
   revision: PSP-3004 uses 2004, CFI-2016 uses 2020. Put the revision's own dates in the trivia.
   Keep every MDX prose line under 300 characters. Verify the release market, hardware table
   and trivia against reliable sources. Report uncertainties.
5. List every gallery/N.jpeg URL in an ImageCarousel, then render <ConsoleInformation />. Follow the existing
   Hardware specs, Startup and Trivia & Fun Facts sections. Only embed a verified matching startup video.
   A title is not proof: a "PS Vita Startup" video can be captured from a PlayStation TV. Look at frames from the
   whole video and match the visible hardware and boot screens to the owned revision. If the hardware is never
   shown or differs, look for another video or ask the user.
   Do not edit the Game skill or IGDB mapping merely to register a Console.
6. Build the Website, review both public/filesystem.json and public/search-index.json for just the intended
   addition, and include them with the content. Run npm run format:check, lint, knip, typecheck,
   validate-architecture and test:run. Serve the build on a free port other than 3000, where another checkout may
   be running: npm run start --workspace=website -- -p 3100. There check the console listing and
   /videogames/console/<slug> on desktop and mobile, plus images, orientation, metadata removal and links.
7. Report sources, checks and missing assets. A Console with no Games shows a "Games" heading with nothing under
   it: do not change the UI, ask in the report whether the user wants an empty state or a hidden heading.
   Only push or open a PR when requested. Never merge.
