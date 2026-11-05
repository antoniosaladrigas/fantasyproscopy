# FantasyPros Copy

An in-progress reconstruction of FantasyPros with DFS and betting excluded. The finished site is intended to use live fantasy data and real leagues. The tool catalog is route inventory, not proof that every linked tool works yet.

## Run locally

Requires Node.js 22 or newer. No package installation is needed.

```sh
node server.mjs
```

Open http://127.0.0.1:4173.

- `/` is the public landing page and feed.
- `/content-feed/` is the live feed with sport, content, order, density, and linked-roster filters over the available items.
- `/?view=member` previews the member-home layout and its Dashboard, My Feed, Performance, and Tools tabs. The NFL catalog includes 224 observed non-DFS, non-betting entries.
- `/nfl/discover/rankings/` links to live NFL weekly, rest-of-season, draft, dynasty, and waiver wire consensus rankings. Weekly pages include position tabs, available scoring formats, and an overview with opponents, matchup stars, start/sit grades, and projected points. Pick Experts averages ranks from selected available public expert pages for players in the published consensus. Latest ECR restores the published results. A connected NFL league from the same season enables the Available, Rostered, and My Team filters. Ownership matches normalized names and positions or defense team codes. Incomplete roster metadata is treated as unknown for unmatched players.
- `/myleagues/league-sync/` supports Football → Sleeper → public username → league, and Football → ESPN → public league URL/ID + season → team selection. After sync, My Team, My Playbook, and Matchup read the real roster and observed scores. Start/Sit compares eligible bench players with current starters using FantasyPros projections for the matching season and week. Each suggestion is an individual comparison and uses the closest supported reception scoring format only when it matches league PPR. ESPN supports public viewability and uses a team selection, with no account login. ESPN public access is verified against a user-supplied live league through sync, team selection, roster, and matchup browser flows. Restricted-league access errors are also verified. Waiver Central combines live weekly, rest-of-season, and dynasty ranks with the synced roster and filters weekly waiver targets to confirmed available players. The selected league reference stays in this browser.

- `/nba/discover/rankings/`, `/mlb/discover/rankings/`, and `/nhl/discover/rankings/` now link to live rankings for those sports. NBA and MLB include draft, rest-of-season, and dynasty; NHL includes draft and rest-of-season. Position tabs use each sport's public route map. NBA supports Roto/Categories and Yahoo, ESPN, and CBS points formats. Tables include consensus ranges, eligible positions, and ECR versus ADP when supplied by the public page. Search and sport navigation work on desktop and mobile. Seasons and update dates follow the source, including older lists for some scoring formats. League availability and selected-expert recalculation remain NFL-only.

- `/nfl/adp/overall.php`, `/nba/adp/overall.php`, `/mlb/adp/overall.php`, and `/nhl/adp/overall.php` provide live Average Draft Position tables, linked from the rankings sidebar. Position pages preserve both position and overall rank. NFL includes scoring, Best Ball, Rookies, and Half PPR Superflex routes; NFL and MLB support the seasons supplied by the source. Search, column sorting, source inspection, CSV export, and print controls are implemented. NFL currently exposes the public five-player preview and links to the official sign-in for the full table. Custom source selection and authenticated full NFL tables remain unfinished; published averages are preserved.

- `/nfl/myplaybook/are-they-playing.php` provides live playing probabilities, injury labels, opponents, and practice reports from the public source page. Position and chance filters, probability sorting, and highlighting/filtering the connected ESPN or Sleeper roster are supported. Player search uses the public FantasyPros autocomplete and opens local player reports with the published probability, current practice participation, position rank, matchup stars, and five-week practice history. Source status overrides, floor-based percentages, practice days, and past-game/long-term-absence exclusions are retained. Full news articles and expert commentary remain linked to the source; complete detail-page visual parity is unfinished.

Default league views require a connection; they do not substitute fabricated recommendations or projections. Use `?fixture=1` on the My Playbook, Start/Sit, Waiver Central, or member-home route for an explicitly selected development reference with sample data. Live lineup submission and expert voting in Start/Sit are still pending.

- `/nfl/myplaybook/available-players.php` and `/nfl/myplaybook/taken-players.php` provide live Top Available and Top Taken lists for connected NFL ESPN or Sleeper leagues. They include six positions, Overview/Projections/Statistics/Schedule views, weekly/preseason/rest-of-season overview ranges, and Show My Players. Ownership uses the actual league rosters, including reserve, taxi, and co-owned teams. Statistics and schedule use current weekly ECR; overview defaults to rest of season. Full public season statistics, the remaining matchup calendar, and published weekly projected points are joined to FantasyPros player identities. Detailed projections retain the public preview limit and show missing values as dashes. Trade links preselect the player's real fantasy team and player in the read-only analyzer. Add opens the ESPN Add Players page or Sleeper league for the user to complete a transaction. Analyze currently compares rest-of-season ranks with same-position bench players; the full source Waiver Assistant remains unfinished. News opens public headlines and links to the source. Full expert notes, historical-statistics controls, sortable/colored statistics cells, future kickoff times, and complete visual parity remain open.

## Live sources

The feed server reads the first public content-feed page, extracts only the posts that seed its interface, and normalizes allowed fields. It ignores pagination credentials, ad modules, betting/DFS items, and other page scripts. Live fetch failures are shown without silently substituting fixtures. Filters currently cover the loaded first page; full upstream pagination and historical archives are not implemented.

The Sleeper adapter uses its documented read-only NFL API, bounds upstream requests, and caches player metadata. See [provider notes](providers/README.md). The ESPN adapter reads the public league and team APIs, bounds requests and response size, and discards account and manager fields. Live public league access, current rosters, and selected-week scores have been verified with a user-supplied shared league. Redundant historical matchup rosters are excluded from requests, and public responses are bounded to 16 MiB. No source-account cookies or credentials are used. Yahoo and other hosts and sports still need implementations. No actual lineup, waiver, or trade is submitted by the clone.

## Verification and remaining scope

Run `node --test` for feed extraction and exclusions, roster matching, tool filters, lineup swap eligibility, and Sleeper/ESPN normalization and error coverage. Current verification includes live feed and Sleeper state HTTP checks, REA replay of feed filtering/density, and a complete browser sync → roster flow with a controlled Sleeper upstream fixture. A user-supplied public ESPN league was verified through the live provider and REA browser sync → roster → matchup flow; account and manager fields are discarded.

The reconstruction uses the [REA skill](https://github.com/morluto/rea/blob/main/.agents/skills/reverse-engineer-anything/SKILL.md); see [reconstruction plan](docs/reconstruction-plan.md) for evidence and limits. The active MVP trial enabled source discovery; Waiver Plan remains HOF-gated. Unfinished work includes account/auth flows, broader sports and league hosts, standalone projections and source-equivalent expert consensus, the remaining My Playbook and Draft Wizard routes, full feed interactions/pagination, HOF interiors, and visual comparison across the full site.

Do not commit private account captures, account cookies, credentials, or payment details.
