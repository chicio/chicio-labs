---
name: write-new-console
description: "Add a physical Console to the Website videogames collection with owner photos, hardware specs and a verified model. For a Game on an existing Console use write-new-videogame."
user_invocable: true
---

# Add a Console

Work from the repository root. Read apps/website/GLOSSARY.md and the applicable rules. Write English content.
Use apps/website/src/content/videogames/console/playstation-portable/content.mdx as the structural example
for a handheld. Read the actual file before drafting. Do not copy its facts, SKU, startup video or media paths.

1. Inspect the supplied photos in the requested order. Verify the exact hardware revision against manufacturer
   sources. Ask for the model code and acquisition year if unknown. Never infer acquisition from EXIF dates.
   Do not publish serial numbers, account names, barcodes identifying the unit or private backgrounds.
   Ask for a safe replacement when needed. Distinguish the model SKU from a unique serial number.
2. Check existing Console names, aliases and slugs. Prefer a supplied canonical slug, otherwise derive a lowercase
   hyphenated name (PlayStation Vita → playstation-vita). Stop on a duplicate. Create no placeholder Games.
   Use one canonical display name for title, metadata.name and future Game metadata.console.
3. Locate a separate model logo supplied by the user or approved for reuse. Ask if unavailable. Reuse an existing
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
   Verify the release market, hardware table and trivia against reliable sources. Report uncertainties.
5. List every gallery/N.jpeg URL in an ImageCarousel, then render <ConsoleInformation />. Follow the existing
   Hardware specs, Startup and Trivia & Fun Facts sections. Only embed a verified matching startup video.
   Check the empty Games grid, console listing and /videogames/console/<slug> on desktop and mobile.
   Do not edit the Game skill or IGDB mapping merely to register a Console.
6. Build the Website, review both public/filesystem.json and public/search-index.json for just the intended
   addition, and include them with the content. Verify images, orientation, metadata removal and links.
   Report sources, checks and missing assets. Only push or open a PR when requested. Never merge.
