import test from 'node:test';
import assert from 'node:assert/strict';
import { createEspnProvider, normalizeEspnLeague, validateEspnSelection } from './espn.mjs';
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
