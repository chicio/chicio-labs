---
schemaVersion: 1
id: 01a2bd01-0e72-70ef-9516-19044730195b
title: Chrome Built-in AI Integration
summary: Post pages use the Chrome AI Summarizer API via the chrome-ai-features-toolbar store
type: implementation
status: active
topics: []
applies-to: []
origin:
  agent: chicio-labs-sdlc-implementer
  harness: claude-code
relations: []
sources: []
---

Post pages integrate Chrome's built-in AI Summarizer API through
`apps/website/src/components/content/blog/blog-post-content/chrome-ai-features-toolbar/` (store
`use-chrome-ai-features-toolbar-store.ts`, modal `chrome-summary-modal/`). History: this replaced a
`use-chrome-summarize` hook under the old `src/components/sections/blog/hooks/` tree (verified 2026-09-27).

This is a cutting-edge browser API — only works in Chrome with the feature enabled. The store handles availability detection and graceful fallback.
