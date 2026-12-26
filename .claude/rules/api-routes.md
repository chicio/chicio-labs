---
paths:
  - "apps/website/src/app/api/**/*"
  - "apps/website/src/lib/chat/**/*"
  - "apps/website/src/lib/rate-limit/**/*"
  - "apps/website/src/lib/page-view-limit/**/*"
  - "apps/website/src/lib/tracking/**/*"
---

# API Route Conventions

## Chat API (`apps/website/src/app/api/chat/route.ts`)
- Model: Groq `openai/gpt-oss-120b` (reasoning model), max tokens: 2000, temperature: 0.5
- `providerOptions.groq.reasoningFormat: "hidden"` suppresses reasoning parts from the stream (the chat UI only
  handles `text` and `tool-getFabrizioDuroniBlogKnowledge` part types, so unhidden reasoning would render as an
  empty bubble). Reasoning tokens are generated before answer text and count against `maxOutputTokens`.
- RAG tool: `getFabrizioDuroniBlogKnowledge` queries Upstash Vector
- Streaming via `toUIMessageStreamResponse()`
- System prompt defined in `apps/website/src/lib/chat/llm-prompt.ts`
- Guardrails (`apps/website/src/lib/chat/guardrails.ts`) topic-relevance check uses Groq `openai/gpt-oss-20b` with
  `reasoningFormat: "hidden"` and `reasoningEffort: "low"`; an empty completion is treated as inconclusive and
  fails open (`safe: true`), matching the module's fail-open design. Input-safety check still uses
  `meta-llama/llama-prompt-guard-2-86m` (not a reasoning model, unaffected by this migration).

## Contact API (`apps/website/src/app/api/contact/route.ts`)
- Resend API for transactional emails
- Honeypot field for spam protection
- Rate limiting via Upstash Redis (IP-based, `apps/website/src/lib/rate-limit/rate-limit.ts`)
- Sends both notification (to owner) and confirmation (to user)
- Uses React Email components for templates

## Page View API (`apps/website/src/app/api/page-view/route.ts`)
Counts the Anonymous Page Views, the page views of people who have not accepted cookies, which Google Analytics
cannot see. The browser (`features/tracking/anonymous-page-views`) beacons the path of the page; the server sends a
Measurement Protocol `page_view` (`lib/tracking/measurement-protocol.ts`, `content_type: "anonymous"`, one client id
per UTC day, no session, nothing that identifies the visitor).
- Always answers `204 No Content`, whatever happened, so a script learns nothing about which check stopped it.
  The count runs in `after()`, so the response returns at once. A failed check drops the request silently.
- Checks, cheapest first: same origin (`Origin` host equals the request host, `Sec-Fetch-Site` is `same-origin` when
  present); payload (`text/plain`, at most 1 KB, a path starting with `/` with no `?` and no `#`); a real page (the
  sitemap's URLs, built by `lib/sitemap/sitemap-urls.ts`, plus `/chat`, which robots.txt keeps out of the sitemap;
  `/offline` is not counted); no crawlers (no user agent, `isbot`, or a named Agent Family, already counted as an
  Agent Fetch); a rate limit of 30 per IP per 10 minutes (`lib/page-view-limit/page-view-limit.ts`, its own key prefix,
  awaited, fails open); production only.
- Both Measurement Protocol senders (Agent Fetch and Anonymous Page View) send only when `VERCEL_ENV` is
  `production`, so local development and previews never write into the real GA4 property.
- What it cannot stop: a script spread over many IPs sending real paths with a browser user agent. The counts cannot
  be made tamper-proof; the checks make faking them expensive.

## Required Environment Variables
- `UPSTASH_VECTOR_REST_URL`, `UPSTASH_VECTOR_REST_TOKEN` (chat RAG)
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (rate limiting, contact form and page views)
- `GOOGLE_ANALYTICS_API_SECRET` (Measurement Protocol: Agent Fetches and Anonymous Page Views)
- `RESEND_API_KEY` (email)
- `CONTACT_EMAIL` (contact-form notification recipient; must be set in Vercel Production/Preview or the form send fails at runtime)

<!-- Generated from packages/agent-tooling/rules/api-routes.md -->
