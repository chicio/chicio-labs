---
schemaVersion: 1
id: 01a2bd01-0e72-76c9-812e-1f0b56957a43
title: Site deployment info
summary: Production domain and key deployment details for fabrizioduroni.it
type: implementation
status: stale
topics: []
applies-to: []
origin:
  agent: chicio-labs-sdlc-implementer
  harness: claude-code
relations: []
sources: []
---

Production URL: **https://fabrizioduroni.it**

**Why:** The user confirmed this during MCP server work. Previous code incorrectly used `chicio.dev`.

**How to apply:** Always use `fabrizioduroni.it` when constructing absolute URLs (e.g. in MCP tool responses, SEO metadata, RSS feed, sitemaps). The MCP constant lives at `apps/website/src/lib/mcp/config.ts` as `MCP_SITE_URL` (value `https://www.fabrizioduroni.it`, with `www`).
