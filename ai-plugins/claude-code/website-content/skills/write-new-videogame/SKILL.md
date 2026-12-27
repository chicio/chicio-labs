---
name: write-new-videogame
description: "Use when adding a new videogame entry to an existing console in the videogames collection"
user_invocable: true
---

# New Videogame Entry

Bootstrap a new game entry under `apps/website/src/content/videogames/console/<console>/game/<slug>/`.

## Steps

### 1. Check IGDB Credentials

Before collecting any input, without displaying values, verify `apps/website/.env.others` (fallback: repository-root `.env.others`) exists and contains `IGDB_CLIENT_ID` and `IGDB_CLIENT_SECRET`.
If missing, **stop** and ask the user to add them. Do not proceed without credentials.

### 2. Gather Information

Read the supplied assets first. Verify developer, publisher, genre, PEGI and release year for the specific edition
using official sources. Use the actual box for region and format, and flag mismatched artwork. Ask only for
missing details, especially acquisition year. Do not infer ownership dates from EXIF or silently default them.

1. Game title including edition.
2. Console — discover existing directories under apps/website/src/content/videogames/console/ and read the
   matching content.mdx metadata.name. For a missing Console use write-new-console first.
3. **Developer** (e.g., "FromSoftware")
4. **Publisher** (e.g., "Bandai Namco Entertainment")
5. **Genre** — title-cased (e.g., "Action RPG", "Platformer")
6. **PEGI rating** — one of: 3, 7, 8, 12, 16, 18
7. **Region** — PAL or NTSC
8. **Formats** — Physical, Digital, or both
9. **Release year** (e.g., "2022")
10. **Acquired year**

### 3. Validate

- **Console exists**: verify `apps/website/src/content/videogames/console/<console>/` directory exists. If missing, stop and list the Console slugs discovered in step 2.
- **Game does not exist**: verify `apps/website/src/content/videogames/console/<console>/game/<slug>/` does NOT exist. If it does, abort.
- Use an explicit user slug when supplied. Otherwise derive the **slug** from the title: lowercase, hyphens for spaces, strip special characters (e.g., "Elden Ring" -> `elden-ring`).

- Keep Roman numerals and edition suffixes. Normalize Unicode, collapse separators and require lowercase
  alphanumeric segments separated by single hyphens. Check for duplicate titles on this Console even if slugs differ.
  Never derive a slug solely from a branch name.

### 4. Derive Fields

From the collected inputs, derive:

| Field | Value |
|---|---|
| `slug` | Title in kebab-case |
| `description` | `"{title} is a/an {genre-lowercase} game developed by {developer} for the {consoleName}"` — use "an" before vowel sounds (e.g., "an action RPG"), "a" otherwise (e.g., "a platformer"). Genre in lowercase. |
| `date` | Today's date (YYYY-MM-DD) |
| `image` | `/media/content/videogames/console/{console}/game/{slug}/cover.jpg` |
| `tags` | `[{console-slug}, game, {genre-lowercase}]` |
| `authors` | `[fabrizio_duroni]` |
| `metadata.console` | Console display name from Console metadata (e.g., "PlayStation 5") |
| own-copy photos | Actual photo paths, listed in the MDX body carousel (step 6, never in the frontmatter): `/media/content/videogames/console/{console}/game/{slug}/media/N.jpeg` for every supplied photo |

### 5. Prepare the photos and cover

Set ENTRY to apps/website/src/content/videogames/console/<console>/game/<slug>. Ask for missing artwork or
photos. Use the supplied cover even if its rating differs, flag that difference and use the physical copy for
metadata. Do not publish private details visible in the photos. Use a shell array PHOTOS of approved JPEG/PNG
paths in display order, excluding the cover. Run from the checkout root before creating any media directories.

```bash
uv run --script ai-plugins/claude-code/website-content/skills/write-new-videogame/prepare-photos.py --kind game --entry "$ENTRY" --cover "$COVER" "${PHOTOS[@]}"
```

This creates media/cover.jpg and media/media/N.jpeg, corrects EXIF orientation, strips metadata and limits
the long edge to 2048 px. Inspect the results. Adjust the example below to the exact number of files.

### 6. Create content.mdx

Write `content.mdx` with the frontmatter, then a body holding the own-copy carousel and the `<GameInformation />` slot (the page binds it, its data comes from the frontmatter; see ADR-0002). The Gameplay section will be added by the screenshot script in step 7. There is no `gallery` in the frontmatter.

```mdx
---
title: "<title>"
description: "<description>"
date: YYYY-MM-DD
image: /media/content/videogames/console/<console>/game/<slug>/cover.jpg
tags: [<console-slug>, game, <genre-lowercase>]
authors: [fabrizio_duroni]
metadata:
    formats: ["<format1>", "<format2>"]
    releaseYear: "<releaseYear>"
    acquiredYear: "<acquiredYear>"
    developer: "<developer>"
    publisher: "<publisher>"
    console: "<consoleName>"
    genre: "<genre>"
    pegiRating: "<pegiRating>"
    region: "<region>"
---
import { ImageCarousel } from "@/components/features/design-system-next/image-carousel";

<ImageCarousel
    images={[
        "/media/content/videogames/console/<console>/game/<slug>/media/1.jpeg",
        "/media/content/videogames/console/<console>/game/<slug>/media/2.jpeg",
        "/media/content/videogames/console/<console>/game/<slug>/media/3.jpeg",
    ]}
    alt="<title>"
    className="mb-6"
/>

<GameInformation />
```

**Formatting rules:**
- 4-space indentation for metadata fields
- String values in double quotes
- `formats` is a YAML array: `["Physical"]`, `["Digital"]`, or `["Physical", "Digital"]`
- The own-copy photos live only in the body `ImageCarousel`, one quoted path per line with a trailing comma
- `<GameInformation />` takes no props: never inline the pills, the page binds the slot
- No blank line between `---` and body content

### 7. Run Screenshot Script

Run the `add-game-screenshots.py` script to download gameplay screenshots and add the Gameplay section to the MDX:

```bash
uv run --script ai-plugins/claude-code/website-content/skills/write-new-videogame/add-game-screenshots.py \
    --game-folder apps/website/src/content/videogames/console/<console>/game/<slug>
```

The script:
- Downloads gameplay screenshots from Wikimedia Commons and/or IGDB
- Saves them to `<game>/media/gameplay/` as numbered JPEGs
- Adds the `## Gameplay` section with `ImageCarousel` component and imports to `content.mdx`, leaving the own-copy carousel and the `<GameInformation />` slot untouched

**If the script fails** (no screenshots found, network error): the entry is still valid. Inform the user the Gameplay section was not added and they can re-run the script later.

### 8. Review and verify

Inspect each downloaded image for the correct game, edition and actual gameplay. Reject unrelated games,
menus, promotional art or cinematic-only selections. Keep the carousel, source credits and files consistent.
If nothing usable remains, omit the Gameplay section and report why. Report any platform mapping changes.

Build the Website, review the intended additions in apps/website/public/filesystem.json and search-index.json
and commit them with the content. After integrating concurrent changes regenerate both indexes from the combined
tree. Check the Console grid and Game page on mobile and desktop, both carousels, orientation and image URLs.
Report sources, acquisition assumptions, image counts and outstanding checks. Only publish a PR when asked.
