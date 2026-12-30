---
schemaVersion: 1
id: 01a2bd01-0e72-7702-a417-279b531ea297
title: run-format-check-with-unit-checks
summary: Unit Checks omit Prettier; always run npm run format:check (and prettier --write on touched test files) before reporting
type: practice
status: active
topics:
  - prettier
applies-to: []
origin:
  agent: chicio-labs-sdlc-implementer
  harness: claude-code
relations: []
sources: []
---

Lint, validate-architecture, typecheck and test:run do NOT include Prettier, and ESLint ignores spec files, so long
lines in tests pass every Unit Check yet fail CI's `format` job and the pre-push hook.

**Why:** a fix round on the Matrix sound unit (2026-12-11) shipped an unformatted rain-notes.test.ts (B2).
**How to apply:** after editing, run `npx prettier --write` on the touched files and `npm run format:check` before the
handoff. Also: a Stryker "ConditionalExpression -> true" at the start column of an `a && b` can be the left operand
alone (equivalent) rather than the whole condition: confirm by applying each by hand.
