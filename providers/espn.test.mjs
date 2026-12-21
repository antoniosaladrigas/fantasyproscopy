import test from 'node:test';
import assert from 'node:assert/strict';
import { createEspnProvider, normalizeEspnAuth, normalizeEspnLeague, normalizeEspnResults, validateEspnSelection } from './espn.mjs';
import { parseEspnLeagueInput } from '../league-sync.js';

function fixture() {
  const entry = (id, name, position, slot, points = 0) => ({
    playerId: id, lineupSlotId: slot,
    playerPoolEntry: { player: { fullName: name, defaultPositionId: position, proTeamId: 2,
      stats: [{ statSourceId: 0, statSplitTypeId: 1, scoringPeriodId: 9, appliedTotal: points },
        { statSourceId: 1, statSplitTypeId: 1, scoringPeriodId: 9, appliedTotal: 30 }] } },
  });
  return {
    id: 10001, seasonId: 2026, scoringPeriodId: 9, status: { currentMatchupPeriod: 9 },
    settings: { name: 'Public QA League', rosterSettings: { lineupSlotCounts: { 0: 1, 2: 1, 16: 1, 20: 1, 21: 1, 23: 1 } },
      scoringSettings: { scoringItems: [{ statId: 53, points: 0.5 }] }, scheduleSettings: { matchupPeriods: { 9: [9] } } },
    members: [{ id: 'discard-me', email: 'private@example.invalid' }],
    teams: [
      { id: 1, name: 'QA Falcons', owners: ['discard-me'], record: { overall: { wins: 0, losses: 8, ties: 0, pointsFor: 0, pointsAgainst: 900 } },
        roster: { entries: [entry(101, 'Joe Burrow', 1, 0, 0), entry(102, 'Chase Brown', 2, 2),
          entry(-2, 'Buffalo Bills D/ST', 16, 16), entry(103, 'Tee Higgins', 3, 20), entry(104, 'Reserve Player', 2, 21)] } },
      { id: 2, name: 'QA Bills', roster: { entries: [entry(105, 'Josh Allen', 1, 0, 8.5)] } },
    ],
    schedule: [{ id: 90, matchupPeriodId: 9, home: { teamId: 1, totalPoints: 0, pointsByScoringPeriod: { 9: 0 } },
      away: { teamId: 2, totalPoints: 8.5, pointsByScoringPeriod: { 9: 8.5 } } }],
  };
}

test('ESPN normalization preserves vacant slots, IR, defense metadata and actual zero scores', () => {
  const snapshot = normalizeEspnLeague(fixture(), new Map([['2', 'BUF']]));
  assert.deepEqual(snapshot.rosters[0].starterIds, ['101', '102', '-2', null]);
  assert.deepEqual(snapshot.rosters[0].benchIds, ['103']);
  assert.deepEqual(snapshot.rosters[0].reserveIds, ['104']);
  assert.equal(snapshot.players['-2'].position, 'DST');
  assert.equal(snapshot.players['-2'].team, 'BUF');
  assert.equal(snapshot.league.scoringSettings.rec, 0.5);
  assert.equal(snapshot.matchups[0].teams[0].score, 0);
  assert.equal(snapshot.matchups[0].teams[0].playerPoints['101'], 0);
  assert.equal(snapshot.rosters[0].record.wins, 0);
  assert.equal(snapshot.users[0].id, '1');
  assert.ok(!JSON.stringify(snapshot).includes('private@example.invalid'));
  assert.ok(!JSON.stringify(snapshot).includes('discard-me'));
});

test('an ESPN multiweek matchup uses the selected scoring week and does not substitute total points', () => {
  const raw = fixture();
  raw.settings.scheduleSettings.matchupPeriods = { 5: [9, 10] };
  raw.schedule[0].matchupPeriodId = 5;
  raw.schedule[0].home.pointsByScoringPeriod = {};
  raw.schedule[0].home.totalPoints = 100;
  assert.equal(normalizeEspnLeague(raw, new Map(), 9).matchups[0].teams[0].score, null);
});

test('ESPN provider validates requests, shares in-flight reads and excludes credentials', async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push([url, options]);
    const body = url.includes('site.api.espn.com') ? { sports: [{ leagues: [{ teams: [{ team: { id: '2', abbreviation: 'BUF' } }] }] }] } : fixture();
    return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
  };
  const provider = createEspnProvider({ fetchImpl });
  await Promise.all([provider.getLeagueSnapshot({ leagueId: '10001', season: '2026' }), provider.getLeagueSnapshot({ leagueId: '10001', season: '2026' })]);
  assert.equal(calls.length, 2);
  const views = new URL(calls.find(([url]) => url.includes('lm-api-reads'))[0]).searchParams.getAll('view');
  assert.ok(views.includes('mRoster') && views.includes('mMatchupScore'));
  assert.ok(!views.includes('mMatchup'));
  assert.ok(calls.every(([, options]) => !options.headers.cookie && !options.headers.authorization));
  assert.throws(() => validateEspnSelection('https://example.com/', '2026'), /league ID/);
  assert.throws(() => validateEspnSelection('10001', '2026', 0), /week/);
  const restricted = createEspnProvider({ fetchImpl: async () => new Response('{}', { status: 403 }) });
  await assert.rejects(restricted.getLeagueSnapshot({ leagueId: '10001', season: '2026' }), error => error.status === 403);
});

test('ESPN reads larger public leagues while keeping a bounded response', async () => {
  const league = fixture();
  league.extra = 'x'.repeat(5 * 1024 * 1024);
  const teamData = { sports: [{ leagues: [{ teams: [] }] }] };
  const fetchImpl = async url => new Response(JSON.stringify(url.includes('site.api.espn.com') ? teamData : league),
    { headers: { 'Content-Type': 'application/json' } });
  const snapshot = await createEspnProvider({ fetchImpl }).getLeagueSnapshot({ leagueId: '10001', season: '2026' });
  assert.equal(snapshot.rosters.length, 2);
  assert.equal(snapshot.extra, undefined);
  league.extra = 'x'.repeat(17 * 1024 * 1024);
  await assert.rejects(createEspnProvider({ fetchImpl }).getLeagueSnapshot({ leagueId: '10001', season: '2026' }), /too large/);
});

test('ESPN connection accepts a shared league URL without turning it into an upstream request', () => {
  assert.equal(parseEspnLeagueInput('https://fantasy.espn.com/football/team?leagueId=10001&teamId=2'), '10001');
  assert.equal(parseEspnLeagueInput('0010001'), '10001');
  assert.throws(() => parseEspnLeagueInput('https://example.com/?leagueId=10001'), /league URL/);
});

test('ESPN results exclude inactive/future default zeroes and retain finalized zeroes and ties', () => {
  const raw = fixture();
  raw.status.firstScoringPeriod = 7;
  raw.settings.scheduleSettings.matchupPeriods = { 1: [1], 7: [7], 8: [8], 9: [9], 10: [10] };
  const matchup = (id, week, winner, score, other, by = true) => ({ id, matchupPeriodId: week, winner,
    home: { teamId: 1, totalPoints: score, ...(by ? { pointsByScoringPeriod: { [week]: score } } : {}) },
    away: { teamId: 2, totalPoints: other, ...(by ? { pointsByScoringPeriod: { [week]: other } } : {}) } });
  raw.schedule = [matchup(1, 1, 'UNDECIDED', 0, 0, false), matchup(7, 7, 'AWAY', 0, 10), matchup(8, 8, 'TIE', 20, 20),
    matchup(9, 9, 'UNDECIDED', 0, 0), matchup(10, 10, 'UNDECIDED', 0, 0, false)];
  const result = normalizeEspnResults(raw);
  assert.deepEqual(result.weeks.map(w => w.week), [7, 8]);
  assert.equal(result.currentWeek, 9);
  assert.equal(result.completedThroughWeek, 8);
  assert.equal(result.weeks[0].matchups[0].teams[0].score, 0);
  assert.equal(result.weeks[0].matchups[0].winnerRosterId, 2);
  assert.equal(result.weeks[1].matchups[0].outcome, 'TIE');
  assert.equal(result.weeks[1].matchups[0].winnerRosterId, null);
  assert.ok(!JSON.stringify(result).includes('private@example.invalid'));
  assert.ok(!JSON.stringify(result).includes('discard-me'));
});

test('ESPN multiweek results use per-week values and count the aggregate result only on its last week', () => {
  const raw = fixture();
  raw.settings.scheduleSettings.matchupPeriods = { 4: [7, 8] };
  raw.schedule = [{ id: 40, matchupPeriodId: 4, winner: 'HOME',
    home: { teamId: 1, totalPoints: 160, pointsByScoringPeriod: { 7: 100, 8: 60 } },
    away: { teamId: 2, totalPoints: 150, pointsByScoringPeriod: { 7: 50, 8: 100 } } }];
  let result = normalizeEspnResults(raw);
  assert.deepEqual(result.weeks.map(w => w.matchups[0].teams[0].score), [100, 60]);
  assert.equal(result.weeks[0].matchups[0].final, false);
  assert.equal(result.weeks[0].matchups[0].multiweek, true);
  assert.equal(result.weeks[0].matchups[0].outcome, null);
  assert.equal(result.weeks[1].matchups[0].final, true);
  assert.equal(result.weeks[1].matchups[0].winnerRosterId, 1);
  delete raw.schedule[0].home.pointsByScoringPeriod[7];
  result = normalizeEspnResults(raw);
  assert.deepEqual(result.weeks.map(w => w.week), [8]);
  raw.scoringPeriodId = 8; raw.schedule[0].winner = 'UNDECIDED';
  raw.schedule[0].home.pointsByScoringPeriod[7] = 100;
  result = normalizeEspnResults(raw);
  assert.deepEqual(result.weeks.map(w => w.week), [7]);
  assert.equal(result.weeks[0].matchups[0].final, false);
});

test('ESPN results require all weekly sides, preserve byes, and validate team references', () => {
  const raw = fixture(); raw.scoringPeriodId = 10;
  raw.schedule = [{ id: 9, matchupPeriodId: 9, winner: 'UNDECIDED', home: { teamId: 1, pointsByScoringPeriod: { 9: 0 } } }];
  const result = normalizeEspnResults(raw);
  assert.equal(result.weeks[0].matchups[0].bye, true);
  assert.equal(result.weeks[0].matchups[0].teams[0].score, 0);
  raw.schedule[0].away = { teamId: 2 };
  assert.deepEqual(normalizeEspnResults(raw).weeks, []);
  raw.schedule[0].away.teamId = 999;
  assert.throws(() => normalizeEspnResults(raw), /unknown matchup team/);
});

test('ESPN results provider shares bounded public reads and validates league identity', async () => {
  const calls = [], raw = fixture();
  const provider = createEspnProvider({ fetchImpl: async (url, options) => {
    calls.push([url, options]);
    return new Response(JSON.stringify(raw), { headers: { 'content-type': 'application/json' } });
  } });
  await assert.rejects(provider.getLeagueResults({ leagueId: '../bad', season: '2026' }), /league ID/);
  assert.equal(calls.length, 0);
  const [a, b] = await Promise.all([provider.getLeagueResults({ leagueId: '10001', season: '2026' }), provider.getLeagueResults({ leagueId: '10001', season: '2026' })]);
  assert.deepEqual(a, b); assert.equal(calls.length, 1);
  assert.deepEqual(new URL(calls[0][0]).searchParams.getAll('view'), ['mSettings', 'mTeam', 'mMatchupScore']);
  assert.equal(calls[0][1].headers.cookie, undefined);
  assert.equal(calls[0][1].headers.authorization, undefined);
  await assert.rejects(provider.getLeagueResults({ leagueId: '99999', season: '2026' }), /different league/);
});

test('ESPN private leagues forward validated sign-in cookies and cache per member', async () => {
  const s2 = 'AEB' + 'x'.repeat(60) + '%2B%3D';
  const swid = '{1234ABCD-1234-ABCD-1234-ABCDEF123456}';
  assert.deepEqual(normalizeEspnAuth({ espnS2: s2, swid: swid.slice(1, -1).toLowerCase() }), { espnS2: s2, swid });
  assert.equal(normalizeEspnAuth({}), null);
  assert.throws(() => normalizeEspnAuth({ espnS2: s2 + ';evil=1', swid }), error => error.status === 400);
  assert.throws(() => normalizeEspnAuth({ espnS2: s2, swid: 'not-a-swid' }), error => error.status === 400);
  const cookies = [];
  const teamData = { sports: [{ leagues: [{ teams: [] }] }] };
  const fetchImpl = async (url, options) => {
    if (url.includes('site.api.espn.com')) return new Response(JSON.stringify(teamData), { headers: { 'Content-Type': 'application/json' } });
    cookies.push(options.headers.cookie);
    if (!options.headers.cookie) return new Response('{}', { status: 401 });
    return new Response(JSON.stringify(fixture()), { headers: { 'Content-Type': 'application/json' } });
  };
  const provider = createEspnProvider({ fetchImpl });
  await assert.rejects(provider.getLeagueSnapshot({ leagueId: '10001', season: '2026' }), /private/);
  const snapshot = await provider.getLeagueSnapshot({ leagueId: '10001', season: '2026', auth: { espnS2: s2, swid } });
  assert.equal(snapshot.rosters.length, 2);
  assert.equal(cookies.at(-1), `espn_s2=${s2}; SWID=${swid}`);
  await assert.rejects(provider.getLeagueSnapshot({ leagueId: '10001', season: '2026' }), /private/);
});
