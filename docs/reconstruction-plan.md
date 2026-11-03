# FantasyPros reconstruction plan

Status: discovery; application implementation has not started.

## Objective

Reconstruct https://www.fantasypros.com/ with matching appearance and observed interactions, excluding DFS tools and all betting content, links, integrations, promotions, and add-ons. Preserve the full requested scope; this document is not a claim of completion.

## Premium access

On November 3, 2026, the signed-in browser reached the MVP 3-day trial checkout. The form requires a card. It states $0 due today, then $71.88 annually on November 6, 2026 unless canceled beforehand. No payment data was entered and the trial was not activated by the agent. Recheck checkout terms before activation.

MVP is the initial inspection tier because it includes PRO tools plus live draft sync, keeper/dynasty support, and additional league management. The HOF tier also advertises non-DFS features (including Coach AI and Waiver Planner); inspect those access requirements separately rather than assuming MVP covers everything. DFS and betting features remain excluded regardless of tier.

Premium pages must be observed with legitimate account access. A subscription does not supply a fantasy league: league-dependent pages may also require a connected league or an available demo. Do not connect a league, submit lineups, transact trades, or change the source account's teams during discovery without an instruction covering that action.

For each premium tool, capture desktop/mobile layouts, empty state, populated state if available, controls, navigation, validation, and visible results. Distinguish observation from inference. If access is unavailable, record the gap; do not label an invented screen or algorithm as a faithful reconstruction.

## Discovery checklist

- [x] Resolve repository: antoniosaladrigas/fantasyproscopy (initially empty).
- [x] Read the requested REA skill and browser workflow.
- [x] Run REA public homepage capture, including DOM, accessibility tree, and screenshot.
- [ ] Activate trial through user checkout; verify entitlement.
- [ ] Map public routes and shared navigation, including sport variants.
- [ ] Inventory rankings, projections, research, player pages, news, articles, and draft tools.
- [ ] Inspect My Playbook, start/sit, waivers, trades, league analysis, draft sync, and keeper/dynasty views.
- [ ] Determine HOF-only non-DFS coverage and access.
- [ ] Capture responsive layouts and interaction states per route family.
- [ ] Implement the observed application in this repository.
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
