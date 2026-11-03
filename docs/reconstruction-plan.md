# FantasyPros reconstruction plan

Status: discovery and initial implementation; the reconstruction is incomplete.

## Objective

Reconstruct https://www.fantasypros.com/ with matching appearance and observed interactions, excluding DFS tools and all betting content, links, integrations, promotions, and add-ons. Preserve the full requested scope; this document is not a claim of completion.

## Premium access

On November 3, 2026, the signed-in browser reached the MVP 3-day trial checkout. The form requires a card. It states $0 due today, then $71.88 annually on November 6, 2026 unless canceled beforehand. The agent entered no payment data. A later browser observation confirmed that the user completed checkout: MVP Yearly, $0 paid, renewal November 6, 2026.

MVP is the initial inspection tier because it includes PRO tools plus live draft sync, keeper/dynasty support, and additional league management. The HOF tier also advertises non-DFS features (including Coach AI and Waiver Planner); inspect those access requirements separately rather than assuming MVP covers everything. DFS and betting features remain excluded regardless of tier.

Premium pages must be observed with legitimate account access. A subscription does not supply a fantasy league: league-dependent pages may also require a connected league or an available demo. Do not connect a league, submit lineups, transact trades, or change the source account's teams during discovery without an instruction covering that action.

For each premium tool, capture desktop/mobile layouts, empty state, populated state if available, controls, navigation, validation, and visible results. Distinguish observation from inference. If access is unavailable, record the gap; do not label an invented screen or algorithm as a faithful reconstruction.

## Discovery checklist

- [x] Resolve repository: antoniosaladrigas/fantasyproscopy (initially empty).
- [x] Read the requested REA skill and browser workflow.
- [x] Run REA public homepage capture, including DOM, accessibility tree, and screenshot.
- [x] Activate trial through user checkout; verify entitlement (receipt and populated premium pages observed).
- [ ] Map public routes and shared navigation, including sport variants.
- [ ] Inventory rankings, projections, research, player pages, news, articles, and draft tools.
- [ ] Inspect My Playbook, start/sit, waivers, trades, league analysis, draft sync, and keeper/dynasty views.
- [ ] Determine HOF-only non-DFS coverage and access.
- [ ] Capture responsive layouts and interaction states per route family.
- [ ] Implement the observed application in this repository (initial dashboard, Start/Sit, Waiver Central, and public hero are on the reconstruction branch; remaining scope is open).
- [ ] Verify route coverage, functionality, responsive layout, visual comparisons, and absence of DFS/betting surfaces.

## Evidence ledger

### Public homepage

REA CLI 6.8.0, operation `capture_browser_scenario`, evidence ID:
`ev_f1b510bd3fe8f3aadf55fd9d53a3a5bde74e9b7ef7c7ad70559425812182f0f6`.

Observed at 1280 x 720 in an unauthenticated temporary Chrome profile. Both initial navigation and the bounded body-visible wait completed. Screenshot, DOM, accessibility, and URL were captured. REA reported `terminated-owned-process` cleanup.

Visible above-fold structure: consent notice, shared navigation, dark purple Waiver Wire Planner hero, large condensed italic headline, blue primary action, and bottom cookie notice. The captured accessibility tree also includes the feed, sport/content/league filters, articles, polls, video/podcast entries, and My Playbook promotions. Initial content is time-dependent.

Boundaries: one initial viewport and initial loaded DOM; no responsive comparison, hover menus, premium entitlement, backend behavior, or algorithm behavior has been verified. Network response bodies and credentials were not requested. Raw captures stay in the local work area because a live capture can include transient third-party identifiers. Do not commit browser storage, account credentials, card data, or unreviewed captures.

## REA execution

The active chat has no REA MCP tools. A workspace-local CLI is available through the package's public `scripts/rea.mjs` launcher. The first package-runner attempt failed because `incur` could not resolve `@toon-format/toon`; a local hoisted install with that dependency resolved the CLI startup. No native-analysis engines are needed for this browser workflow; Frida build scripts were not enabled.

`rea doctor --client codex --json` confirms the Node runtime works and reports missing MCP registration. The successful CLI capture is independent of MCP registration. No global client configuration was changed. Do not describe the MCP server as connected.

Sources: [REA skill](https://github.com/morluto/rea/blob/main/.agents/skills/reverse-engineer-anything/SKILL.md), [FantasyPros plans](https://www.fantasypros.com/premium/), and the live signed-in trial checkout.

## Authenticated discovery update

The signed-in account already has a connected league. The populated dashboard, Start/Sit Assistant, Trade Analyzer, Waiver Central, and Coach entry screen were observed through the browser. No lineup, trade, or account subscription changes were submitted by the agent. Raw authenticated captures remain local and are not repository assets.

- Dashboard: left icon rail, secondary My Playbook navigation, top search/Coach/account bar, metrics, matchup, power-rank radar, weekly points, accuracy, and expert suggestions. Betting sidebar entries, promotional banners, and betting widgets are excluded from the copy.
- Start/Sit: Optimal Lineup heading, expert poll subtitle, Edit Lineup and Multi-League controls, Pick Experts, start/bench tables with position, player, expert percentage, week matchup and star rating. Initial results loaded; expert changes and lineup mutations remain unobserved.
- Trade Analyzer: player selectors for both teams, ECR rows, Pick Experts, pending offers, image analysis entry. Trade submission/results remain unobserved.
- Waiver Central: position ranks with ROS/Week/Dynasty controls, position-filtered targets, add/drop suggestions. Waiver Plan explicitly displays Upgrade to HOF despite active MVP access. Its interior remains unknown.
- Coach: entry view, suggested prompts, football/baseball toggle, league selector, and 10 free messages remaining. No prompt was submitted; generated behavior remains unknown.

## Initial implementation verification

Node syntax checks pass for app.js and server.mjs. A local browser smoke check verified Dashboard rendering, no page-level desktop horizontal overflow, no DFS/betting links in the rendered Dashboard, tool search filtering/navigation, and Start/Sit with 9 starter rows and 8 bench rows. These are narrow checks, not proof of full route or functional coverage. The 390x844 Start/Sit render was captured with REA (evidence `ev_4f58b5e671d8f10d11c621dabae6eb3717479efdd85473a64dd40b02da6d3beb`); capture completed and its owned browser terminated. Responsive visual comparison against the source is still pending. README lists incomplete behavior and fixture-data limitations.

## Start/Sit refinement

Further browser observations corrected the desktop layout: starters and bench are side by side, compact bordered rows use public headshots, position color bars, pale green high-vote cells, blue matchup stars, and a summary beneath the bench. Source mobile observation at 390x844 showed a dark top navigation bar, secondary league/tool navigation, abbreviated names without headshots, horizontally scrollable tables, and a fixed bottom summary.

The source expert panel contains search, expert/recency selectors, select-all, sortable metadata columns, ten initial experts, Save My Experts, Cancel and Apply. Selecting Pat alone persisted the checkbox state when reopened, but the observed result still reported ten experts and unchanged percentages; the consensus-refresh behavior is unresolved. All ten checkboxes were restored, and no Save My Experts action was submitted to the source account. Edit Lineup exposes Move buttons; choosing a QB exposes a Here target on the other QB and an empty bench slot. No player move or lineup submission was performed on the source account. The edit toggle was restored to off.

The clone now implements local position-compatible swaps and reset, expert filtering/sorting/selection, and local selection persistence. It does not implement consensus recalculation or external lineup submission. Empty bench-slot moves and expanded expert pools are still missing. Four Node tests cover legal swaps, roster preservation, incompatible positions, FLEX compatibility, and invalid indices. Browser checks verified a QB swap/reset, unchanged 9/8 row counts, cancel restoring ten expert selections, empty-selection Apply disabled, and a contained mobile expert dialog.

REA replay evidence `ev_efdccc7a300eb6f826082d08637457d5ec9ff62b6b272116b06a02a7d2eb3a5c` completed all eight declared interactions plus initial navigation at 1920x900 and confirmed termination of its temporary browser. The earlier attempt `ev_1f54ae79a1152132056ea3704b162274c2c1ee3d24e145176d1a1b9ec960de8f` failed because a decorative toggle span intercepted pointer events; subsequent steps were canceled. The CSS obstruction was corrected before the successful replay. This does not establish general tool correctness or pixel parity across the site.

## Live feed and league sync milestone

The user clarified that the finished site must use live data and real leagues. The default Playbook/Team/Matchup pages now ask for a real connection rather than substituting fixture scores. Explicit `?fixture=1` remains a development reference for measured premium layouts. The overall reconstruction is still in progress.

Authenticated Home has a different shell and Dashboard/My Feed/Performance/Tools tabs. Recorded the source member banner, feed/card layout, latest-content panel, and tool categories. Expanded the NFL Tools catalog until Show More disappeared: 247 displayed entries; 224 retained after omitting the observed DFS/betting group. Those entries are a discovery inventory, not completed routes. Member-home visual scaffolding, public/standalone live feed, catalog search/grid/list/favorites, and mobile full-height All Filters are implemented. The source mobile comfortable default resolves to Compact at 390px; measured compact cards were 375px wide and 153px high, with a 130×119 thumbnail. The local mobile check matched those measured card dimensions and applied the Articles filter with no page overflow.

REA source network evidence `ev_66dec3a74d9812901b9bc01ae445cd0fd1f92abe55297703e24d1f3e5e3c3169` recorded public content-feed requests, but the wait step failed strict matching on multiple articles. A direct, unauthenticated request to the observed feed API returned 403; that endpoint is not used. An ordinary GET of the public feed page returned HTML with a JSON assignment that seeds the visible posts. The server extracts bounded public items, ignores pagination credentials/ad modules, strips unsafe URL parameters, and caches normalized records. No source cookies or keys are used. Live endpoint QA saw 21 usable records across Articles, Polls, Videos, Podcasts and Player News. This covers the public first page only. Local filters operate on those loaded items; source pagination, votes, and all-sports coverage remain open.

Observed the source Sport → Site → Connect with Sleeper username form without submitting a source sync. The clone now uses Sleeper's documented read-only API for username discovery, NFL leagues, users, rosters, player metadata, and matchups. My Team and Matchup show actual observed roster/score fields; league feed filtering matches public article player names to the chosen roster. The integration is read-only and does not calculate projections or submit lineups. ESPN, Yahoo, CBS, other hosts, and other sports remain open.

Verification: 25 Node tests passed. Live local HTTP checks returned public feed items and official Sleeper NFL state (2026, week 9), with invalid username rejected and unknown API route returning 404. REA evidence `ev_6dcff63ba6a751a7e42278f8609cd126b7681301147d151f13a7cd7adf2ae699` completed the live Articles/Compact path. REA evidence `ev_bb040aec686478bcc83482fb140a323ec93753cfbc408cf4e9bdd2f83d021d13` completed Football → Sleeper → controlled test username → league → loaded roster, including empty starter preservation and real-shaped player points. Both temporary browsers terminated. The league replay used a controlled upstream fixture; no personal league was queried. These checks do not establish parity for the full site.
