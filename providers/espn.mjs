import { createHash } from 'node:crypto';
const API = 'https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/';
const TEAM_API = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams';
const lineupSlots = {
  0: 'QB', 1: 'TQB', 2: 'RB', 3: 'WRRB_FLEX', 4: 'WR', 5: 'REC_FLEX', 6: 'TE', 7: 'SUPER_FLEX',
  8: 'DT', 9: 'DE', 10: 'LB', 11: 'DL', 12: 'CB', 13: 'S', 14: 'DB', 15: 'IDP',
  16: 'DST', 17: 'K', 18: 'P', 19: 'HC', 20: 'BN', 21: 'IR', 23: 'FLEX', 24: 'EDGE',
};
const playerPositions = { 1: 'QB', 2: 'RB', 3: 'WR', 4: 'TE', 5: 'K', 6: 'P', 7: 'DT', 8: 'DE', 9: 'LB', 10: 'CB', 11: 'S', 16: 'DST' };
const finite = value => Number.isFinite(value) ? value : null;
const positiveId = value => Number.isSafeInteger(value) && value > 0;

// Private leagues need the member's ESPN sign-in cookies. They are only forwarded to ESPN.
export function normalizeEspnAuth(auth) {
  if (!auth || (!auth.espnS2 && !auth.swid)) return null;
  const espnS2 = String(auth.espnS2 || '').trim();
  let swid = String(auth.swid || '').trim().toUpperCase();
  if (/^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/.test(swid)) swid = '{' + swid + '}';
  if (!/^[A-Za-z0-9%+/=_.-]{40,2000}$/.test(espnS2) || !/^\{[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}\}$/.test(swid))
    throw new EspnError('Check your ESPN sign-in values: espn_s2 is a long code and SWID looks like {XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX}.', 400);
  return { espnS2, swid };
}

export class EspnError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.name = 'EspnError';
    this.status = status;
  }
}

export function validateEspnSelection(leagueId, season, week) {
  if (!/^\d{1,15}$/.test(leagueId) || Number(leagueId) < 1) throw new EspnError('Enter a valid ESPN league ID.', 400);
  if (!/^20\d{2}$/.test(String(season)) || Number(season) < 2018) throw new EspnError('Enter a season from 2018 onward.', 400);
  if (week != null && (!Number.isInteger(week) || week < 1 || week > 22)) throw new EspnError('Enter a week between 1 and 22.', 400);
}

export function normalizeEspnLeague(raw, teams, selectedWeek) {
  if (!positiveId(raw?.id) || !Array.isArray(raw.teams) || !raw.teams.length || !raw.settings?.rosterSettings?.lineupSlotCounts) {
    throw new EspnError('ESPN did not return a complete public league. Check its public viewability setting.');
  }
  const slotCounts = raw.settings.rosterSettings.lineupSlotCounts;
  const orderedSlots = Object.entries(slotCounts).filter(([, count]) => Number.isInteger(count) && count > 0 && count <= 50);
  const startingSlots = orderedSlots.filter(([slot]) => !['20', '21'].includes(slot));
  const rosterPositions = orderedSlots.flatMap(([slot, count]) => Array(count).fill(lineupSlots[slot] ?? 'SLOT_' + slot));
  const scoringPeriod = selectedWeek ?? (positiveId(raw.scoringPeriodId) && raw.scoringPeriodId <= 22 ? raw.scoringPeriodId : null);
  const season = String(raw.seasonId);
  const players = {};
  const rosterPoints = new Map();
  const users = [];
  const rosters = raw.teams.map(team => {
    if (!positiveId(team?.id) || !Array.isArray(team.roster?.entries)) throw new EspnError('ESPN did not return all public rosters.');
    const teamName = team.name || [team.location, team.nickname].filter(Boolean).join(' ') || 'Team ' + team.id;
    // Team IDs identify the selected public roster. Account and manager details are discarded.
    users.push({ id: String(team.id), teamName, displayName: teamName });
    const entries = team.roster.entries;
    const starters = startingSlots.flatMap(([slot, count]) => {
      const ids = entries.filter(entry => entry.lineupSlotId === Number(slot)).map(entry => String(entry.playerId));
      return Array.from({ length: count }, (_, index) => ids[index] ?? null);
    });
    const pointMap = {};
    for (const entry of entries) {
      const player = entry.playerPoolEntry?.player;
      if (!player || !Number.isSafeInteger(entry.playerId) || entry.playerId === 0 || typeof player.fullName !== 'string') {
        throw new EspnError('ESPN returned incomplete player metadata.');
      }
      const id = String(entry.playerId);
      players[id] = {
        id, espnId: id, name: player.fullName, position: playerPositions[player.defaultPositionId] ?? null,
        team: teams.get(String(player.proTeamId)) ?? null, status: player.active === false ? 'Inactive' : null,
        injuryStatus: typeof player.injuryStatus === 'string' && player.injuryStatus !== 'ACTIVE' ? player.injuryStatus : null,
      };
      const actual = player.stats?.find(stat => stat.statSourceId === 0 && stat.statSplitTypeId === 1 && stat.scoringPeriodId === scoringPeriod);
      if (Number.isFinite(actual?.appliedTotal)) pointMap[id] = actual.appliedTotal;
    }
    rosterPoints.set(team.id, pointMap);
    const reserveIds = entries.filter(entry => entry.lineupSlotId === 21).map(entry => String(entry.playerId));
    const playerIds = entries.map(entry => String(entry.playerId));
    const excluded = new Set([...starters.filter(Boolean), ...reserveIds]);
    const overall = team.record?.overall ?? {};
    return {
      id: team.id, ownerId: String(team.id), coOwnerIds: [], playerIds, starterIds: starters,
      reserveIds, taxiIds: [], benchIds: playerIds.filter(id => !excluded.has(id)),
      record: { wins: finite(overall.wins), losses: finite(overall.losses), ties: finite(overall.ties) },
      pointsFor: finite(overall.pointsFor), pointsAgainst: finite(overall.pointsAgainst),
      waiverPosition: finite(team.waiverRank), waiverBudgetUsed: finite(team.transactionCounter?.acquisitionBudgetSpent),
    };
  });
  if (new Set(rosters.map(roster => roster.id)).size !== rosters.length) throw new EspnError('ESPN returned duplicate teams.');
  const periods = raw.settings.scheduleSettings?.matchupPeriods ?? {};
  const matchupPeriod = Object.keys(periods).find(period => periods[period]?.includes(scoringPeriod));
  const round = matchupPeriod == null ? (selectedWeek ?? raw.status?.currentMatchupPeriod) : Number(matchupPeriod);
  const matchups = (raw.schedule ?? []).filter(matchup => matchup.matchupPeriodId === round).map(matchup => {
    const sides = [matchup.home, matchup.away].filter(side => positiveId(side?.teamId));
    return {
      id: matchup.id, bye: sides.length < 2,
      teams: sides.map(side => {
        const roster = rosters.find(item => item.id === side.teamId);
        if (!roster) throw new EspnError('ESPN returned an unknown matchup team.');
        const periodPoints = side.pointsByScoringPeriod?.[scoringPeriod];
        const singleWeek = !periods[round] || periods[round].length === 1;
        return {
          rosterId: side.teamId, score: finite(periodPoints) ?? (singleWeek ? finite(side.totalPoints) : null),
          playerPoints: rosterPoints.get(side.teamId) ?? {}, starterIds: roster.starterIds,
          playerIds: roster.playerIds, benchIds: roster.benchIds,
        };
      }),
    };
  });
  const reception = raw.settings.scoringSettings?.scoringItems?.find(item => item.statId === 53);
  const rankType = raw.settings.scoringSettings?.playerRankType;
  const rec = reception ? finite(reception.points) : ({ PPR: 1, HALF: 0.5, STANDARD: 0, ESPN: 0 })[rankType] ?? 0;
  return {
    provider: 'espn',
    league: { id: String(raw.id), provider: 'espn', name: raw.settings.name || 'ESPN league', season, sport: 'nfl',
      teamCount: rosters.length, rosterPositions, scoringSettings: { rec }, draftId: null },
    rosters, users, players, matchups, week: scoringPeriod, state: { season, week: scoringPeriod },
    capabilities: { readLeague: true, readMatchups: true, submitLineup: false, submitTrade: false, projections: false },
    warnings: ['Public ESPN team access. Select your team by name.'], fetchedAt: new Date().toISOString(),
  };
}

/** Completed scoring weeks only; future/default zeroes are not historical scores. */
export function normalizeEspnResults(raw) {
  if (!positiveId(raw?.id) || !/^20\d{2}$/.test(String(raw.seasonId)) || !Array.isArray(raw.teams) || !raw.teams.length || !Array.isArray(raw.schedule)) {
    throw new EspnError('ESPN did not return a complete public schedule.');
  }
  const teams = raw.teams.map(team => {
    if (!positiveId(team?.id)) throw new EspnError('ESPN returned an invalid schedule team.');
    const record = team.record?.overall ?? {};
    return { id: team.id, name: typeof team.name === 'string' && team.name ? team.name : [team.location, team.nickname].filter(value => typeof value === 'string' && value).join(' ') || 'Team ' + team.id,
      record: { wins: finite(record.wins), losses: finite(record.losses), ties: finite(record.ties) },
      pointsFor: finite(record.pointsFor), pointsAgainst: finite(record.pointsAgainst) };
  });
  const teamIds = new Set(teams.map(team => team.id));
  if (teamIds.size !== teams.length) throw new EspnError('ESPN returned duplicate schedule teams.');
  const validWeek = value => Number.isInteger(value) && value >= 1 && value <= 22;
  const currentWeek = validWeek(raw.scoringPeriodId) ? raw.scoringPeriodId : validWeek(raw.status?.latestScoringPeriod) ? raw.status.latestScoringPeriod : null;
  const firstWeek = validWeek(raw.status?.firstScoringPeriod) ? raw.status.firstScoringPeriod : 1;
  const periods = raw.settings?.scheduleSettings?.matchupPeriods ?? {};
  const grouped = new Map();
  for (const matchup of raw.schedule) {
    if (!positiveId(matchup?.matchupPeriodId)) throw new EspnError('ESPN returned an invalid matchup period.');
    const supplied = periods[matchup.matchupPeriodId];
    const periodWeeks = (Array.isArray(supplied) ? supplied : [matchup.matchupPeriodId]).filter(validWeek).filter((value, index, values) => values.indexOf(value) === index).sort((a, b) => a - b);
    if (!periodWeeks.length) continue;
    const sides = [matchup.home, matchup.away].filter(side => positiveId(side?.teamId));
    if (!sides.length || sides.some(side => !teamIds.has(side.teamId)) || new Set(sides.map(side => side.teamId)).size !== sides.length) throw new EspnError('ESPN returned an unknown matchup team.');
    const decided = ['HOME', 'AWAY', 'TIE'].includes(matchup.winner);
    for (const week of periodWeeks) {
      if (week < firstWeek || (currentWeek !== null && week > currentWeek)) continue;
      const past = currentWeek !== null && week < currentWeek;
      const final = decided && week === periodWeeks.at(-1);
      const scores = sides.map(side => ({ rosterId: side.teamId,
        score: finite(side.pointsByScoringPeriod?.[week]) ?? (periodWeeks.length === 1 && decided ? finite(side.totalPoints) : null) }));
      const complete = (past || decided) && scores.every(side => side.score !== null);
      if (!grouped.has(week)) grouped.set(week, []);
      grouped.get(week).push({ id: matchup.id, periodId: matchup.matchupPeriodId, multiweek: periodWeeks.length > 1, bye: sides.length < 2, teams: scores,
        complete, final, outcome: final ? matchup.winner : null,
        winnerRosterId: final && matchup.winner !== 'TIE' ? (matchup.winner === 'HOME' ? matchup.home?.teamId : matchup.away?.teamId) ?? null : null });
    }
  }
  const weeks = [...grouped].sort(([a], [b]) => a - b).filter(([, matches]) => matches.length && matches.every(match => match.complete)).map(([week, matches]) => ({ week,
    matchups: matches.map(({ complete, ...match }) => match) }));
  return { provider: 'espn', league: { id: String(raw.id), name: typeof raw.settings?.name === 'string' && raw.settings.name ? raw.settings.name : 'ESPN league', season: String(raw.seasonId) }, teams, weeks,
    currentWeek, firstWeek, completedThroughWeek: weeks.at(-1)?.week ?? null };
}

export function createEspnProvider({ fetchImpl = fetch, now = Date.now } = {}) {
  const cache = new Map();
  async function request(url, ttl = 60000, auth = null) {
    // Signed-in responses are cached per member so one user's private league never reaches another.
    const key = String(url) + (auth ? '#' + createHash('sha256').update(auth.espnS2 + auth.swid).digest('hex') : '');
    const cached = cache.get(key);
    if (cached && cached.until > now()) return cached.pending;
    const pending = (async () => {
      const headers = { accept: 'application/json' };
      if (auth) headers.cookie = `espn_s2=${auth.espnS2}; SWID=${auth.swid}`;
      const response = await fetchImpl(String(url), { headers, redirect: 'error', signal: AbortSignal.timeout(12000) });
      if ([401, 403].includes(response.status)) throw auth
        ? new EspnError('ESPN did not accept these sign-in values. Copy fresh espn_s2 and SWID values and try again.', 403)
        : new EspnError('This ESPN league is private. Add your ESPN sign-in to connect it.', 403);
      if (response.status === 404) throw new EspnError('ESPN could not find this league in the selected season.', 404);
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json') || !response.body) throw new EspnError('ESPN is temporarily unavailable.');
      const chunks = [];
      let size = 0;
      for await (const chunk of response.body) {
        size += chunk.byteLength;
        if (size > 16 * 1024 * 1024) throw new EspnError('The ESPN league response is too large.');
        chunks.push(chunk);
      }
      try { return JSON.parse(Buffer.concat(chunks, size).toString('utf8')); }
      catch { throw new EspnError('ESPN returned an invalid league response.'); }
    })();
    if (cache.size >= 64) cache.delete(cache.keys().next().value);
    cache.set(key, { pending, until: now() + ttl });
    try { return await pending; }
    catch (error) {
      if (cache.get(key)?.pending === pending) cache.delete(key);
      throw error;
    }
  }
  return {
    async getLeagueResults({ leagueId, season, auth } = {}) {
      validateEspnSelection(leagueId, season);
      auth = normalizeEspnAuth(auth);
      const url = new URL(API + season + '/segments/0/leagues/' + leagueId);
      for (const view of ['mSettings', 'mTeam', 'mMatchupScore']) url.searchParams.append('view', view);
      const raw = await request(url, 60000, auth);
      if (String(raw.id) !== leagueId || String(raw.seasonId) !== String(season)) throw new EspnError('ESPN returned a different league or season.');
      return normalizeEspnResults(raw);
    },
    async getLeagueSnapshot({ leagueId, season, week, auth } = {}) {
      validateEspnSelection(leagueId, season, week);
      auth = normalizeEspnAuth(auth);
      const url = new URL(API + season + '/segments/0/leagues/' + leagueId);
      // mMatchup expands historical matchup rosters. Current rosters and schedule
      // scores are already supplied by mRoster and mMatchupScore.
      for (const view of ['mSettings', 'mRoster', 'mTeam', 'mMatchupScore']) url.searchParams.append('view', view);
      if (week != null) url.searchParams.set('scoringPeriodId', week);
      const [raw, teamData] = await Promise.all([request(url, 60000, auth), request(TEAM_API, 86400000)]);
      if (String(raw.id) !== leagueId || String(raw.seasonId) !== String(season)) throw new EspnError('ESPN returned a different league or season.');
      const teams = teamData.sports?.[0]?.leagues?.[0]?.teams;
      if (!Array.isArray(teams)) throw new EspnError('ESPN team metadata is unavailable.');
      const abbreviations = new Map(teams.map(item => [String(item.team?.id), item.team?.abbreviation]));
      return normalizeEspnLeague(raw, abbreviations, week);
    },
  };
}
