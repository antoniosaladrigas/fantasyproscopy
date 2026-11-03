# Sleeper provider

`sleeper.mjs` is a Node-only, GET-only NFL integration using [Sleeper's official API](https://docs.sleeper.com/). Create one adapter for the server process, not per request:

```js
import { createSleeperProvider, SleeperError } from './providers/sleeper.mjs';
const sleeper = createSleeperProvider();

// Values come from the visitor's connect form, not a source account's cookies.
const account = await sleeper.connectUser({ username, season: '2026' });
const snapshot = await sleeper.getLeagueSnapshot({ leagueId, week: 9 });
```

Exports: `createSleeperProvider`, `SleeperError`, `normalizeState`, `normalizeUser`, `normalizeLeague`, `normalizeRoster`, `normalizeMatchups`, `normalizePlayerMap`. The adapter exposes `getState`, `getUser`, `listUserLeagues`, `connectUser`, `getLeague`, `getUsers`, `getRosters`, `getMatchups`, `getPlayerMap`, and `getLeagueSnapshot`. Inputs are strings for usernames/IDs/seasons; week is a number. Snapshot options include `includePlayers: false` for metadata-free reads.

Scores are observed league scores, including commissioner overrides. Starter order and empty slots are preserved; reserve/taxi are separate from the active bench. The adapter supplies no projections, expert advice, or write capability. A historical league needs an explicit week; it will not inherit the current season's week.

Map `SleeperError.status`, `.code`, and `.message` to JSON errors; do not expose `.cause` or a stack trace. Honor numeric `.retryAfter` for upstream throttling. The server should enforce its own request-rate/concurrency limits and keep all cache responses private to the app's chosen access model.

Regular responses use a bounded 128-entry, 60-second in-memory cache. Concurrent reads share one request. The normalized player map uses a separate single-flight cache for at least 24 hours; the endpoint is not refreshed on individual player lookup. Failed full-map reads cool down for at least five minutes. For multi-instance deployment or process restarts, provide a shared durable daily cache before production to avoid duplicate full-map downloads. Request timeout is eight seconds, regular payload allowance 2 MiB, player-map allowance 20 MiB. No external league was queried. A single live `/state/nfl` read succeeded during validation; other tests use mocked responses.

Sleeper documents token-free reads, non-commercial usage, and commercial licensing contact requirements. Confirm appropriate usage arrangements before a commercial release. This provider neither authenticates ownership of a public league nor confers authorization to modify it.

Run `node --test providers/sleeper.test.mjs`.

## Public feed provider

`public-feed.mjs` reads the public FantasyPros content-feed page without cookies or credentials, parses its bounded `var feed` JSON assignment without executing scripts, and returns only normalized public posts. Pagination links/access tokens and ad modules are discarded. A short in-process cache coalesces concurrent reads; the browser filters the available first page. The direct feed API returned 403 without credentials and is not used. No account access or paid endpoint is emulated.
