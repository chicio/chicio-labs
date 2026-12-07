# Analytics Archive

The Website's traffic figures for every finished month, kept in the repository so that they outlive the analytics
service they were collected by. Universal Analytics was shut down and took its history with it; the pre-2022 series on
`/blog/stats` survives only as an estimate read off `historical-2017-2022.jpeg`, the one screenshot that was saved in
time. This folder is what keeps that from happening to GA4.

## What the files are

One file per finished month, `YYYY-MM.json`, from the first month GA4 holds data for (2022-09) to the last finished
month (UTC): a month counts as finished only from the 4th of the next month, so a run on the 1st to the 3rd never
freezes a month GA4 is still revising (the Measurement Protocol accepts events up to 72 hours late). Each file holds GA4's own answers for that month, as GA4 returned them: dimension values and metric values,
raw (a `date` is GA4's `yyyymmdd`, a `pagePath` is the raw path), never figures computed by `/blog/stats`, so the archive
does not depend on how the Website reads them today.

| Key                             | What it holds                                                                                                               |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `totals`                        | `screenPageViews`, `totalUsers`, `sessions`, `eventCount` for the month                                                     |
| `daily`                         | per `date` x `eventName` x `contentType` (x `hostName` from 2026-12): `screenPageViews`, `sessions`, `eventCount`           |
| `pages`                         | every `pagePath` of the whole site by `contentType` (x `hostName` from 2026-12), with its `screenPageViews`                 |
| `pageAgentFetches`              | Agent Fetches (`agent_fetch` events) per `pagePath`, as `eventCount`                                                        |
| `breakdowns.<dimension>.people` | `totalUsers` by `continent`, `deviceCategory`, `browser` or `operatingSystem` (each x `hostName` from 2026-12), people only |
| `breakdowns.<dimension>.agents` | the same, for agent traffic                                                                                                 |
| `agentFetches`                  | Agent Fetches (`agent_fetch` events) by `agent_family` x `agent_purpose`, as `eventCount`                                   |

Every report is `{ dimensions, metrics, rows }`, and a row is `[dimensionValues, metricValues]` in that order.

How to tell the traffic apart:

- Agents are events with `contentType = markdown` or `eventName = agent_fetch`; people are everything else.
- Anonymous Page Views, from December 2026, are the `page_view` rows with `contentType = anonymous`: the page views
  counted for people who have not accepted cookies, sent by the server. They are people, not agents. GA4 sees no
  visitor details for them, so their continent, browser and operating system are `(not set)` and their device is
  `desktop`. From 2026-12, `totals.totalUsers` and the people `breakdowns` include one anonymous user per day for them
  (the server sends one client id per UTC day), a figure that is not a count of visitors; `/blog/stats` leaves them
  out of its users and audiences.
- Test Traffic, the visits made while building the site (its automated tests, local development, Vercel previews),
  is told apart by host name. From December 2026 the `daily`, `pages` and `breakdowns` rows carry `hostName` as their
  last dimension; keep only `www.fabrizioduroni.it` and `fabrizioduroni.it` to read the production site's traffic
  (`/blog/stats` does exactly that). Months up to November 2026 have no host name, so their figures include Test
  Traffic: localhost from end-to-end and local runs, and Vercel previews. It was large: in 2026 GA4 saw about 3,860
  sessions (about 8,430 views) on localhost and about 200 sessions (about 890 views) on `*.vercel.app`, against about
  8,600 sessions on the production hosts. Views are not sessions: localhost averaged about 2.2 views per session over
  the year, so estimate Test Traffic views from views, never from sessions. The end-to-end runs have accepted cookies
  on `/blog` since late June 2026, so every month from June 2026 includes their `/blog` Test Traffic: the archived
  `/blog` views go from 60 in May 2026 to 308 in June and 1,208 in July.
  `totals` has no host name in any month: it is GA4's raw figure, Test Traffic included.
- Past agent views are the `page_view` rows of `daily` with `contentType = markdown`. Agent Fetches, from the
  deployment that introduced them, are the `agent_fetch` rows.
- Per page, the same split lives in `pages` (the `contentType` of its page views: `markdown` for past agent views) and
  `pageAgentFetches` (Agent Fetches).
- Weekly figures and the date of the first Agent Fetch can be rebuilt from `daily`.
- `daily` sessions are split by `eventName`, so summing them overcounts: one session appears in every event row it
  fired (in 2022-09 the daily sessions sum to 12,799 against `totals.sessions` 3,587). The month's sessions are in
  `totals`.

The raw agent string of a request is not archived.

## Users do not add up

`totalUsers` is a distinct count over the period it was asked for. A month's users, and every breakdown of them, are
monthly figures: summing them over several months counts a returning visitor once per month. The same holds across
host names: a visitor seen on both `www.fabrizioduroni.it` and `fabrizioduroni.it` is in both rows, and so is a
session that touched both. `screenPageViews`,
`sessions` (a session counts in the month it started) and `eventCount` do add up.

## How the files are written

The `Analytics Archive` workflow (`.github/workflows/analytics-archive.yml`) runs on the 4th of every month, 06:00 UTC,
and can be started by hand (a manual run on the 1st to the 3rd stops at the month before, like the scheduled one). It
fills every finished month missing from this folder, so a missed run heals on the next,
and it commits straight to `main`.

- **A month is a new file, never an edit.** The job never rewrites an archived month. To redo one, delete its file in a
  commit and run the job.
- **All of a month or nothing.** Any GA4 error, a missing credential, a month GA4 cannot return in full, or a month for
  which GA4 returns no rows at all (an outage must not be saved as zeros) fails the job with a non-zero exit, and
  nothing is committed. A month with little data is saved as it is.
- The files are generated: prettier ignores them, and a test validates every committed file against the archive type.

The three secrets the workflow needs are repository secrets with the same values as in Vercel:
`GOOGLE_ANALYTICS_PROPERTY_ID`, `GOOGLE_ANALYTICS_SA_CLIENT_EMAIL`, `GOOGLE_ANALYTICS_SA_PRIVATE_KEY`.

To run it locally, from `apps/website`, with those variables in an env file:

```bash
npx tsx --env-file=.env.production src/lib/analytics-archive/analytics-archive.ts
```

The code lives in `apps/website/src/lib/analytics-archive/`.
