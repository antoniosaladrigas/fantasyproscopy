# Who Should I Start? reconstruction evidence

This is a partial reconstruction of the [NFL comparison tool](https://www.fantasypros.com/nfl/start/). DFS and betting views are excluded. Source layouts and controls were inspected read-only. Private account and league captures remain outside this repository.

## Observed behavior and implementation

- Two to four players, compatible NFL positions, scoring settings, player search, result tabs, expert selection and a random wheel were observed. The clone implements these for currently ranked players and also filters the connected ESPN or Sleeper roster.
- Pair routes sort the two player filenames. The clone adds a `players` query for reloadable three/four-player comparisons; this is an adaptation to the source history-based state.
- Anonymous browser inspection confirmed the complete visible table on the [public Andrew Erickson weekly RB ranking page](https://www.fantasypros.com/nfl/rankings/andrew-erickson.php?type=weekly&scoring=PPR&position=RB), including its final published row. The clone reads public expert pages with no source cookies or account keys. Coverage can differ from the source comparison service. Only complete ballots with a unique winner count.
- Season and weekly statistics come from public reports. Requested year and week are validated. Detailed projections retain the public preview boundary. Missing information remains unavailable.
- The random wheel's twelve-sector mapping was inspected in an extracted fragment from the shipped public bundle. Static parsing establishes source structure only; local browser replay separately verifies the clone's interaction.

## Verification

All 73 Node tests pass, including position/URL validation, complete-ballot voting, wheel boundaries, weekly-statistics validation, shared expert-download concurrency, roster ownership and existing providers.

REA browser evidence retained locally:

| Behavior | Evidence ID | Result |
| --- | --- | --- |
| Anonymous public expert table, final row visible | `ev_42e6f8821588ea901dc4661d8cd2cddb3274a0e64e5b2eaf9f3dee24d267cc3b` | Passed |
| Two-player selection, scoring, statistics/history/projections, third player | `ev_093acd611644d4a0448307f58639df05458b7a8c3158e164888270f482a4af6f` | Passed |
| Real public ESPN sync and My Team comparison filter | `ev_d5fb7756879e3d4e8208c638fef5b313ca96219d3619b49c1e371f4f46e8bbf8` | Passed |
| Mobile three-player statistics and random-wheel open/spin/result/close | `ev_1bbc62d90f923fb531944b9e388dfdacb3a76a4d89e6b1857d7b1bca6da6bd22` | Passed |
| Mobile four-player comparison, exclude one expert, recalculation, wheel and stats | `ev_1f2656c9a8b0d044ed8a42712d75cc13203f6492245da96ecec87327813d9d8c` | Passed |
| Inert parsing of extracted wheel helper | `ev_b1769b6e572a68e0616d89af067de1b8902838afced9b159284a4cf09e8aae40` | Static evidence only |

## Remaining limits

The private comparison service and its expert-pool rules were not recovered. Draft/trade advice modes, custom league scoring, advanced statistics, complete projections/editorial content and full visual parity remain incomplete. Passing these bounded scenarios does not establish full tool or full-site equivalence. No lineup, waiver, trade or subscription was changed.
