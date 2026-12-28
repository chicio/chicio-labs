---
schemaVersion: 1
id: 01a2bd01-0e72-7599-bce2-e8eb8947dee4
title: mdx-link-routing-crawl-targets
summary: when MDX in-text links (or any link wrapper) switch from plain <a> to next/link, crawl every unique internal target on the built app and probe the next.config redirect ones with a document marker; Link strips trailing slashes
type: pitfall
status: active
topics:
  - mdx
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

Rule: a diff that routes MDX `a` (via `mdx-components.tsx`) or another link wrapper through next/link changes how
hundreds of content links navigate, and unit tests only see a handful of synthetic hrefs. At review, extract the real
targets and check them against the build:

- `grep -rhoE '(^|[^!])\[[^]]*\]\(/[^/)][^) ]*' --include='*.mdx' apps/website/src/content` gives the anchor links
  (the `[^!]` drops image syntax, which is mapped to `img`, not `a`; a naive `\]\(/` count is half images).
- Group by first segment: old Posts use `/YYYY/MM/DD/slug/` paths that only resolve through next.config's 308 chain
  (trailing-slash strip, then the date redirect to `/blog/post/...`). App Router's Link follows it client-side and
  lands on the final URL with the document intact (verified 2026-12-12), and the rendered `href` loses its trailing
  slash, so a probe selector must use `a[href^="…"]` without the slash.
- `curl -s -o /dev/null -L -w "%{http_code}"` each unique target on a `next start -p 32xx` of the existing `.next`:
  non-200s are pre-existing content bugs (several DSA and `/2017/05/10/about-me/` links 404), not the diff's fault;
  report them as out of scope, never as blocking.
- A target that is a file or a route handler (`/media/...pdf`, `/rss.xml`, `/api/...`) would make Link do an RSC fetch
  and a hover prefetch of the file: grep for them specifically.

**Why:** the music-continuity Integration Review (WU10 mapped MDX `a` to a hover-prefetch NextLink) had ~87 date-path
links that no test followed; the unit reviewer could only flag it, since Unit Reviews may not bind a port.

**How to apply:** at the Integration Review of any link-routing change, with the gate's `.next` still on disk; stop
the server you started by PID. Related: [[e2e-reuse-existing-server-stale-app]], [[e2e-chrome-assertion-on-a-404-url]].
