# League recap and transaction evidence

The Post-Game and Transactions routes reconstruct the saved source layouts using live public league data. Private source-account and user-league captures remain outside the repository. No account, subscription, roster, waiver or trade action was submitted.

## Source observations

The observed Post-Game page has Weekly/Season-to-date controls, a completed-week picker, award cards, All Play/Actual/Power Rankings standings and a sharing panel. A shipped public bundle supplied presentation details: All Play percentages have one decimal; Actual percentages have two; weekly Actual rows can show RK/Team/Week/Record; records append ties only when nonzero. The page preserves backend ordering and reads backend power scores. Neither those ordering rules nor the source award/model formulas were recovered. The clone calculates its own explicit score-based summaries and leaves proprietary power scores unavailable.

Sixteen bounded inert presentation fragments were parsed with REA, without executing the bundle or querying its private backend: `ev_72e3ae9fcd3f433b2151bc1c1fc9503f61af6e8fcdf6d6825843950b38bbbb68`. Static evidence does not establish runtime behavior.

## Live providers and calculation boundaries

ESPN history uses anonymous league settings, team and matchup-score views, excludes member/account fields, bounds responses and shares cached reads. A user-supplied public league was verified with ten teams and completed weeks 7–8; the earlier inactive schedule weeks and in-progress/future scores are excluded. A finalized zero is retained. Multiweek periods use explicit per-week scores and apply the aggregate actual winner only on the final scoring week. Earlier weekly cumulative records use the available history through that selection; latest/season actual standings use supplied host records.

Sleeper history uses its [documented read-only API](https://docs.sleeper.com/), caps historical reads at 18 weeks and shares a maximum of three concurrent history requests. Current incomplete weeks are excluded. Unknown historical completion returns an explicit unavailable result. Transaction types, completion state, player ownership, pick/budget facts and minimal player metadata are normalized from the [documented transactions feed](https://docs.sleeper.com/#get-transactions). The legacy trade-only response is preserved.

ESPN's official application source identified its communication activity endpoint and filter. An anonymous exact request returned HTTP 401; cookies, keys and alternate endpoint variants were not tried. REA parsed the inert official request/filter fragments: `ev_352f9f4f546394bf62f946962e45c1e49c7b5ff616f5858d41f3ef71c4b349c1`. The clone displays the member-access restriction and a host link rather than claiming there were no transactions.

All-play compares every pair of scored teams within a completed week; ties count as half a win. Duplicate doubleheader scores are counted once for all-play, and conflicting scores are unavailable. Actual records exclude byes and unfinished multiweek periods. High/low totals, largest/closest margins, observed winning streaks and differences between actual/all-play results use only available completed scores. These local rules are an adaptation, not a claim to reproduce the source backend's award thresholds or tie-breakers.

## Verification

All 88 Node tests pass. Coverage includes zero/missing/future scores, inactive periods, aggregate winners and ties, byes, completed-week bounds, historical versus current cumulative records, doubleheaders, transaction types/status/privacy, cache/concurrency and existing workflows.

| Browser flow | REA evidence | Result |
| --- | --- | --- |
| Real public ESPN sync, week 8 recap, Actual, week 7, season All Play, copy summary, unavailable power scores, ESPN activity restriction, return to recap | `ev_9512bdd64336022c67bcaaa8a62e68eae4e8961bce784e93f0d7ebcd3617d428` | Passed |
| Same real ESPN flow through mobile navigation at 390px | `ev_9d2134008b1f614ae784e9c5d6a16bd3df1970210b5781b5680f7dd8020df510` | Passed |
| Sleeper sync, real application transaction columns, season recap and Actual, using controlled upstream HTTP responses | `ev_ba2d6170f2839731f497ce4949afa291c61e48335a3710fb1b08504380700bcf` | Passed; upstream fixture |
| Same controlled Sleeper flow at 390px | `ev_16f7af1e5808653855015def8e683e35725cd4890cc5e99e7be0c08023fa9539` | Passed; upstream fixture |

The first Sleeper replay's selector incorrectly expected combined child text to be a direct text node. The actual columns were rendered; the selector was corrected to the observed player span, and the replacement desktop/mobile scenarios passed. No live personal Sleeper league was queried.

Full source fidelity, all award formulas, historical lineup accuracy, waiver-add scoring, source power rankings, complete authenticated ESPN activity and native social publication remain unfinished. The clipboard summary is a local sharing adaptation; no message is sent automatically.
