/** Read-only NFL league integration. Official contract: https://docs.sleeper.com/ */
const ORIGIN = 'https://api.sleeper.app/v1';
const DAY = 86_400_000;

export class SleeperError extends Error {
  constructor(code, message, { status = 502, retryAfter = null, cause } = {}) {
    super(message, { cause });
    this.name = 'SleeperError';
    this.code = code;
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string' && value.trim() ? value.trim() : null;
const number = value => typeof value === 'number' && Number.isFinite(value) ? value : null;
const integer = value => Number.isInteger(value) ? value : null;
const invalid = message => new SleeperError('INVALID_INPUT', message, { status: 400 });
const malformed = resource => new SleeperError('INVALID_UPSTREAM_RESPONSE', `Sleeper returned an invalid ${resource} response.`);
function id(value, label = 'League ID') {
  if (typeof value !== 'string' || !/^\d{1,25}$/.test(value)) throw invalid(`${label} must contain only digits.`);
  return value;
}
function username(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(value)) throw invalid('Enter a Sleeper username or numeric user ID.');
  return value;
}
function season(value) {
  const result = typeof value === 'number' ? String(value) : value;
  if (typeof result !== 'string' || !/^20\d{2}$/.test(result) || +result < 2017 || +result > 2100) throw invalid('Season must be a year between 2017 and 2100.');
  return result;
}
function week(value) {
  if (!Number.isInteger(value) || value < 1 || value > 22) throw invalid('Week must be an integer between 1 and 22.');
  return value;
}
function ids(value, { placeholders = false } = {}) {
  if (value == null) return [];
  if (!Array.isArray(value) || value.some(x => typeof x !== 'string' || !/^(?:\d{1,25}|[A-Z]{2,4})$/.test(x))) throw malformed('player IDs');
  return placeholders ? [...value].map(x => x === '0' ? null : x) : [...new Set(value.filter(x => x !== '0'))];
}
function numericMap(value) {
  if (value == null) return {};
  if (!record(value)) throw malformed('settings');
  return Object.fromEntries(Object.entries(value).filter(([, n]) => number(n) !== null));
}
function decimalPoints(whole, fraction) {
  if (number(whole) === null) return null;
  return Math.round((whole + (number(fraction) ?? 0) / 100) * 100) / 100;
}
function avatar(value) {
  return typeof value === 'string' && /^[a-fA-F0-9]{16,64}$/.test(value)
    ? `https://sleepercdn.com/avatars/thumbs/${value}` : null;
}
function frozen(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(frozen);
    Object.freeze(value);
  }
  return value;
}

export function normalizeState(raw) {
  if (!record(raw) || typeof raw.season !== 'string' || !/^20\d{2}$/.test(raw.season)) throw malformed('NFL state');
  return {
    sport: 'nfl', season: raw.season, leagueSeason: text(raw.league_season),
    seasonType: text(raw.season_type), week: integer(raw.week),
    displayWeek: integer(raw.display_week), leg: integer(raw.leg),
    seasonStartDate: text(raw.season_start_date),
  };
}

export function normalizeUser(raw) {
  if (!record(raw) || typeof raw.user_id !== 'string' || !/^\d{1,25}$/.test(raw.user_id)) throw malformed('user');
  return {
    id: raw.user_id, username: text(raw.username), displayName: text(raw.display_name) || text(raw.username),
    avatarUrl: avatar(raw.avatar), teamName: record(raw.metadata) ? text(raw.metadata.team_name) : null,
    commissioner: raw.is_owner === true,
  };
}

export function normalizeLeague(raw) {
  if (!record(raw) || typeof raw.league_id !== 'string' || !/^\d{1,25}$/.test(raw.league_id) || raw.sport !== 'nfl' || typeof raw.season !== 'string' || !/^20\d{2}$/.test(raw.season) || !Array.isArray(raw.roster_positions) || raw.roster_positions.some(p => typeof p !== 'string')) throw malformed('NFL league');
  return {
    provider: 'sleeper', id: raw.league_id, name: text(raw.name) || 'Sleeper league', sport: 'nfl',
    season: raw.season, seasonType: text(raw.season_type), status: text(raw.status),
    draftId: typeof raw.draft_id === 'string' && /^\d{1,25}$/.test(raw.draft_id) ? raw.draft_id : null,
    teamCount: integer(raw.total_rosters), rosterPositions: [...raw.roster_positions],
    scoringSettings: numericMap(raw.scoring_settings), settings: numericMap(raw.settings),
    avatarUrl: avatar(raw.avatar), previousLeagueId: typeof raw.previous_league_id === 'string' && /^\d{1,25}$/.test(raw.previous_league_id) ? raw.previous_league_id : null,
  };
}

export function normalizeRoster(raw) {
  if (!record(raw) || !Number.isInteger(raw.roster_id) || raw.roster_id < 1) throw malformed('roster');
  const settings = numericMap(raw.settings), starters = ids(raw.starters, { placeholders: true });
  const players = ids(raw.players), starterSet = new Set(starters.filter(Boolean));
  const reserve = ids(raw.reserve), taxi = ids(raw.taxi), unavailable = new Set([...reserve, ...taxi]);
  return {
    id: raw.roster_id, ownerId: text(raw.owner_id), coOwnerIds: Array.isArray(raw.co_owners) ? raw.co_owners.filter(x => typeof x === 'string' && /^\d{1,25}$/.test(x)) : [],
    playerIds: players, starterIds: starters, benchIds: players.filter(x => !starterSet.has(x) && !unavailable.has(x)),
    reserveIds: reserve, taxiIds: taxi,
    record: { wins: settings.wins ?? null, losses: settings.losses ?? null, ties: settings.ties ?? null },
    pointsFor: decimalPoints(settings.fpts, settings.fpts_decimal),
    pointsAgainst: decimalPoints(settings.fpts_against, settings.fpts_against_decimal),
    waiverPosition: settings.waiver_position ?? null, waiverBudgetUsed: settings.waiver_budget_used ?? null,
    totalMoves: settings.total_moves ?? null,
  };
}

export function normalizeMatchups(raw) {
  if (!Array.isArray(raw)) throw malformed('matchups');
  const groups = new Map(), rosterIds = new Set();
  for (const row of raw) {
    if (!record(row) || !Number.isInteger(row.roster_id) || row.roster_id < 1 || rosterIds.has(row.roster_id)) throw malformed('matchups');
    rosterIds.add(row.roster_id);
    const matchupId = row.matchup_id === null ? null : integer(row.matchup_id);
    if (matchupId === null && row.matchup_id !== null) throw malformed('matchups');
    const starters = ids(row.starters, { placeholders: true }), players = ids(row.players);
    const starterSet = new Set(starters.filter(Boolean));
    if ((row.custom_points != null && number(row.custom_points) === null) || (row.points != null && number(row.points) === null)) throw malformed('matchup scores');
    const customPoints = number(row.custom_points), points = number(row.points);
    // A zero-point commissioner override is real data, not a missing value.
    const team = {
      rosterId: row.roster_id, points, customPoints, score: customPoints ?? points,
      starterIds: starters, playerIds: players, benchIds: players.filter(x => !starterSet.has(x)),
      playerPoints: numericMap(row.players_points),
    };
    const key = matchupId === null ? `bye:${row.roster_id}` : matchupId;
    if (!groups.has(key)) groups.set(key, { id: matchupId, teams: [], bye: matchupId === null });
    groups.get(key).teams.push(team);
  }
  return [...groups.values()].map(group => ({ ...group, bye: group.bye || group.teams.length === 1 }));
}

export function normalizePlayerMap(raw) {
  if (!record(raw)) throw malformed('player map');
  const result = Object.create(null);
  for (const [playerId, p] of Object.entries(raw)) {
    if (!/^(?:\d{1,25}|[A-Z]{2,4})$/.test(playerId) || !record(p)) throw malformed('player map');
    result[playerId] = {
      id: playerId, name: text(p.full_name) || [text(p.first_name), text(p.last_name)].filter(Boolean).join(' ') || null,
      firstName: text(p.first_name), lastName: text(p.last_name), position: text(p.position),
      fantasyPositions: Array.isArray(p.fantasy_positions) ? p.fantasy_positions.filter(x => typeof x === 'string') : [],
      team: text(p.team), status: text(p.status), active: typeof p.active === 'boolean' ? p.active : null,
      injuryStatus: text(p.injury_status), injuryBodyPart: text(p.injury_body_part),
      number: integer(p.number), age: integer(p.age), yearsExperience: integer(p.years_exp),
      espnId: typeof p.espn_id === 'string' && /^\d+$/.test(p.espn_id) ? p.espn_id : null,
    };
  }
  return result;
}

export function normalizeTransactions(raw) {
  if (!Array.isArray(raw)) throw malformed('transactions');
  const seen = new Set();
  const playerMoves = value => Object.fromEntries(Object.entries(numericMap(value))
    .filter(([playerId, rosterId]) => /^(?:\d{1,25}|[A-Z]{2,4})$/.test(playerId) && Number.isInteger(rosterId) && rosterId > 0));
  return [...raw].sort((a,b)=>(number(b?.status_updated)??0)-(number(a?.status_updated)??0)).filter(tx => {
    if (!record(tx) || !['trade', 'waiver', 'free_agent'].includes(tx.type) || typeof tx.transaction_id !== 'string' || !/^\d{1,25}$/.test(tx.transaction_id) || seen.has(tx.transaction_id)) return false;
    seen.add(tx.transaction_id); return true;
  }).map(tx => ({
    id: tx.transaction_id, type: tx.type, status: text(tx.status), updated: number(tx.status_updated),
    teams: Array.isArray(tx.roster_ids) ? [...new Set(tx.roster_ids.filter(value => Number.isInteger(value) && value > 0))] : [],
    adds: playerMoves(tx.adds), drops: playerMoves(tx.drops),
    picks: Array.isArray(tx.draft_picks) ? tx.draft_picks.filter(record).map(pick => ({
      season: text(pick.season), round: integer(pick.round), from: integer(pick.previous_owner_id), to: integer(pick.owner_id),
    })) : [],
    budget: Array.isArray(tx.waiver_budget) ? tx.waiver_budget.filter(record).map(move => ({
      amount: number(move.amount), from: integer(move.sender), to: integer(move.receiver),
    })) : [],
  })).sort((a, b) => (b.updated ?? 0) - (a.updated ?? 0));
}

async function boundedJson(response, limit) {
  const length = Number(response.headers?.get('content-length'));
  if (Number.isFinite(length) && length > limit) throw new SleeperError('RESPONSE_TOO_LARGE', 'Sleeper response exceeded its size allowance.');
  let body;
  if (response.body?.getReader) {
    const reader = response.body.getReader(), chunks = [];
    let total = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > limit) { await reader.cancel(); throw new SleeperError('RESPONSE_TOO_LARGE', 'Sleeper response exceeded its size allowance.'); }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    const bytes = new Uint8Array(total); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    body = new TextDecoder().decode(bytes);
  } else {
    body = await response.text();
    if (Buffer.byteLength(body) > limit) throw new SleeperError('RESPONSE_TOO_LARGE', 'Sleeper response exceeded its size allowance.');
  }
  try { return JSON.parse(body); } catch (cause) { throw new SleeperError('INVALID_UPSTREAM_RESPONSE', 'Sleeper returned unreadable JSON.', { cause }); }
}

/**
 * Create one process-wide adapter, not one per HTTP request. All methods are GET-only.
 * The large player map is single-flight and cached for >=24 hours; never expose a
 * force-refresh endpoint. For multi-instance hosting use a shared daily player cache.
 */
export function createSleeperProvider({ fetchImpl = globalThis.fetch, now = Date.now, timeoutMs = 8_000, cacheTtlMs = 60_000, maxCacheEntries = 128, playersTtlMs = DAY } = {}) {
  if (typeof fetchImpl !== 'function' || typeof now !== 'function') throw new TypeError('fetchImpl and now must be functions.');
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1 || timeoutMs > 60_000) throw new TypeError('timeoutMs must be between 1 and 60000.');
  if (!Number.isInteger(maxCacheEntries) || maxCacheEntries < 1 || maxCacheEntries > 1000) throw new TypeError('maxCacheEntries must be between 1 and 1000.');
  if (!Number.isFinite(cacheTtlMs) || cacheTtlMs < 0 || !Number.isFinite(playersTtlMs) || playersTtlMs < DAY) throw new TypeError('Invalid cache lifetime; player data must be cached for at least 24 hours.');
  const cache = new Map(), inFlight = new Map();
  let playerCache = null, playerFlight = null, playerFailure = null;
  let activeHistory = 0;
  const historyQueue = [];
  async function limitedHistory(task) {
    if (activeHistory < 3) activeHistory++; else await new Promise(resolve => historyQueue.push(resolve));
    try { return await task(); }
    finally { if (historyQueue.length) historyQueue.shift()(); else activeHistory--; }
  }

  async function request(path, normalize, ttl = cacheTtlMs, maxBytes = 2 * 1024 * 1024) {
    const cached = cache.get(path);
    if (cached && cached.expires > now()) { cache.delete(path); cache.set(path, cached); return cached.value; }
    if (inFlight.has(path)) return inFlight.get(path);
    const promise = (async () => {
      const controller = new AbortController(); let timer;
      const timeout = new Promise((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(new SleeperError('UPSTREAM_TIMEOUT', 'Sleeper did not respond in time.', { status: 504 })); }, timeoutMs); });
      try {
        const work = (async () => {
          const response = await fetchImpl(ORIGIN + path, { method: 'GET', headers: { Accept: 'application/json' }, credentials: 'omit', redirect: 'error', signal: controller.signal });
          if (!response || typeof response.status !== 'number') throw malformed('HTTP');
          if (!response.ok) {
            const retry = response.headers?.get('retry-after');
            if (response.status === 404) throw new SleeperError('NOT_FOUND', 'The requested Sleeper resource was not found.', { status: 404 });
            if (response.status === 429) throw new SleeperError('RATE_LIMITED', 'Sleeper is limiting requests. Try again later.', { status: 429, retryAfter: /^\d{1,6}$/.test(retry ?? '') ? Number(retry) : null });
            throw new SleeperError('UPSTREAM_UNAVAILABLE', 'Sleeper is temporarily unavailable. Try again later.');
          }
          const raw = await boundedJson(response, maxBytes);
          if (raw === null) throw new SleeperError('NOT_FOUND', 'The requested Sleeper resource was not found.', { status: 404 });
          return frozen(normalize(raw));
        })();
        const value = await Promise.race([work, timeout]);
        if (ttl > 0) {
          cache.delete(path);cache.set(path, { expires: now() + ttl, value });
          while (cache.size > maxCacheEntries) cache.delete(cache.keys().next().value);
        }
        return value;
      } catch (error) {
        if (error instanceof SleeperError) throw error;
        if (controller.signal.aborted) throw new SleeperError('UPSTREAM_TIMEOUT', 'Sleeper did not respond in time.', { status: 504, cause: error });
        throw new SleeperError('UPSTREAM_UNAVAILABLE', 'Unable to reach Sleeper. Try again later.', { cause: error });
      } finally { clearTimeout(timer); }
    })();
    inFlight.set(path, promise);
    try { return await promise; } finally { inFlight.delete(path); }
  }

  const getState = () => request('/state/nfl', normalizeState);
  const getUser = input => request(`/user/${encodeURIComponent(username(input))}`, normalizeUser);
  const getLeague = leagueId => request(`/league/${id(leagueId)}`, normalizeLeague);
  const getUsers = leagueId => request(`/league/${id(leagueId)}/users`, raw => {
    if (!Array.isArray(raw)) throw malformed('league users');
    return raw.map(normalizeUser);
  });
  const getRosters = leagueId => request(`/league/${id(leagueId)}/rosters`, raw => {
    if (!Array.isArray(raw)) throw malformed('rosters');
    const normalized = raw.map(normalizeRoster);
    if (new Set(normalized.map(r => r.id)).size !== normalized.length) throw malformed('rosters');
    return normalized;
  });
  const getMatchups = (leagueId, selectedWeek) => request(`/league/${id(leagueId)}/matchups/${week(selectedWeek)}`, normalizeMatchups);
  const listUserLeagues = (userId, selectedSeason) => request(`/user/${id(userId, 'User ID')}/leagues/nfl/${season(selectedSeason)}`, raw => {
    if (!Array.isArray(raw)) throw malformed('user leagues');
    return raw.map(normalizeLeague);
  });

  async function getLeagueDraft(leagueId) {
    const league = await getLeague(leagueId);
    if (!league.draftId) return null;
    return request(`/draft/${league.draftId}`, raw => {
      if (raw == null) return null;
      if (!record(raw) || raw.league_id !== league.id || raw.season !== league.season) throw malformed('draft');
      return {
        type: text(raw.type),
        teams: integer(raw.settings?.teams),
        rounds: integer(raw.settings?.rounds),
        order: numericMap(raw.draft_order),
        slots: numericMap(raw.slot_to_roster_id),
        thirdRoundReversal: raw.settings?.reversal_round === 3,
      };
    });
  }

  async function transactionPlayers(transactions) {
    const players = {};
    if (transactions.some(tx => Object.keys(tx.adds).length || Object.keys(tx.drops).length)) {
      const playerMap = await getPlayerMap();
      for (const tx of transactions) {
        for (const playerId of [...Object.keys(tx.adds), ...Object.keys(tx.drops)]) {
          if (Object.hasOwn(playerMap, playerId)) {
            const { id, name, position, team } = playerMap[playerId];
            players[playerId] = { id, name, position, team };
          }
        }
      }
    }
    return players;
  }

  async function getLeagueTransactions(leagueId, selectedWeek) {
    const path = `/league/${id(leagueId)}/transactions/${week(selectedWeek)}`;
    const transactions = await request(path, normalizeTransactions);
    return frozen({ transactions, players: await transactionPlayers(transactions), week: selectedWeek });
  }

  async function getTradeActivity(leagueId, selectedWeek) {
    const path = `/league/${id(leagueId)}/transactions/${week(selectedWeek)}`;
    const trades = (await request(path, normalizeTransactions)).filter(tx => tx.type === 'trade').map(({ type, ...trade }) => trade);
    const players = await transactionPlayers(trades);
    return { trades, players: Object.fromEntries(Object.entries(players).map(([playerId, player]) => [playerId, player.name])) };
  }

  async function getLeagueResults({ leagueId } = {}) {
    id(leagueId);
    const [league, users, rosters, state] = await Promise.all([getLeague(leagueId), getUsers(leagueId), getRosters(leagueId), getState()]);
    const sameSeason = league.season === state.season;
    const currentWeek = sameSeason && league.seasonType !== 'post' && state.seasonType === 'regular' && state.week >= 1 && state.week <= 18 ? state.week : null;
    const finalLeg = Number.isInteger(league.settings.leg) && league.settings.leg >= 1 && league.settings.leg <= 22 ? Math.min(18, league.settings.leg) : null;
    const completedThroughWeek = ['pre_draft', 'drafting'].includes(league.status) ? 0
      : league.status === 'complete' ? finalLeg
      : currentWeek !== null ? currentWeek - 1 : null;
    const rosterIds = new Set(rosters.map(roster => roster.id));
    const weeks = await Promise.all(Array.from({ length: completedThroughWeek ?? 0 }, (_, index) => limitedHistory(async () => {
      const selectedWeek = index + 1, matchups = await getMatchups(leagueId, selectedWeek);
      if (matchups.some(matchup => matchup.teams.some(team => !rosterIds.has(team.rosterId)))) throw malformed('matchup roster references');
      return { week: selectedWeek, matchups: matchups.map(({ id, bye, teams }) => ({ id, bye, final: true,
        teams: teams.map(({ rosterId, score }) => ({ rosterId, score })),
      })) };
    })));
    return frozen({
      provider: 'sleeper', league: { id: league.id, name: league.name, season: league.season },
      teams: rosters.map(roster => {
        const owner = users.find(user => user.id === roster.ownerId);
        return { id: roster.id, name: owner?.teamName || owner?.displayName || `Team ${roster.id}`,
          userIds: [...new Set([roster.ownerId, ...roster.coOwnerIds].filter(value => typeof value === 'string' && /^\d{1,25}$/.test(value)))],
          record: roster.record, pointsFor: roster.pointsFor, pointsAgainst: roster.pointsAgainst };
      }), weeks, currentWeek, completedThroughWeek,
      warnings: completedThroughWeek === null ? ['Completed weeks could not be inferred for this league. Historical results are unavailable.'] : [],
      fetchedAt: new Date(now()).toISOString(),
    });
  }

  async function getPlayerMap() {
    if (playerCache && playerCache.expires > now()) return playerCache.value;
    if (playerFlight) return playerFlight;
    if (playerFailure && playerFailure.until > now()) throw playerFailure.error;
    playerFlight = request('/players/nfl', normalizePlayerMap, 0, 20 * 1024 * 1024).then(value => {
      playerCache = { value, expires: now() + playersTtlMs }; playerFailure = null; return value;
    }).catch(error => {
      // A bad full-map response must not trigger another large download per request.
      playerFailure = { error, until: now() + Math.max(300_000, (error.retryAfter ?? 0) * 1000) };
      throw error;
    });
    try { return await playerFlight; } finally { playerFlight = null; }
  }

  async function connectUser({ username: publicUsername, season: selectedSeason } = {}) {
    username(publicUsername);
    if (selectedSeason !== undefined) season(selectedSeason);
    const [user, state] = await Promise.all([getUser(publicUsername), getState()]);
    const resolvedSeason = season(selectedSeason ?? state.leagueSeason ?? state.season);
    const leagues = await listUserLeagues(user.id, resolvedSeason);
    return frozen({ provider: 'sleeper', user, season: resolvedSeason, leagues, fetchedAt: new Date(now()).toISOString() });
  }

  async function getLeagueSnapshot({ leagueId, week: selectedWeek, includePlayers = true } = {}) {
    id(leagueId);
    if (selectedWeek !== undefined) week(selectedWeek);
    if (typeof includePlayers !== 'boolean') throw invalid('includePlayers must be a boolean.');
    const [league, users, rosters, state] = await Promise.all([getLeague(leagueId), getUsers(leagueId), getRosters(leagueId), getState()]);
    const resolvedWeek = selectedWeek ?? (state.season === league.season && state.week >= 1 && state.week <= 22 ? state.week : null);
    const [matchups, playerMap] = await Promise.all([resolvedWeek === null ? [] : getMatchups(leagueId, resolvedWeek), includePlayers ? getPlayerMap() : null]);
    const wantedIds = [...new Set(rosters.flatMap(r => [...r.playerIds, ...r.starterIds.filter(Boolean), ...r.reserveIds, ...r.taxiIds]))];
    const relevantPlayers = includePlayers ? Object.fromEntries(wantedIds.filter(playerId => Object.hasOwn(playerMap, playerId)).map(playerId => [playerId, playerMap[playerId]])) : {};
    const missingIds = includePlayers ? wantedIds.filter(playerId => !Object.hasOwn(playerMap, playerId)) : [];
    const rosterSet = new Set(rosters.map(r => r.id));
    if (matchups.some(m => m.teams.some(t => !rosterSet.has(t.rosterId)))) throw malformed('matchup roster references');
    return frozen({
      provider: 'sleeper', league, users, rosters, matchups, players: relevantPlayers, state,
      week: resolvedWeek, fetchedAt: new Date(now()).toISOString(),
      warnings: [
        ...(resolvedWeek === null ? ['No current matchup week was inferred for this league. Select a week to load matchups.'] : []),
        ...(missingIds.length ? [`${missingIds.length} roster player IDs have no metadata in the current Sleeper player map.`] : []),
      ],
      // This integration exposes observed league scores. It does not supply advice or projections.
      capabilities: { readLeague: true, readMatchups: true, submitLineup: false, submitTrade: false, projections: false },
    });
  }

  return Object.freeze({ getState, getUser, listUserLeagues, connectUser, getLeague, getUsers, getRosters, getMatchups, getLeagueDraft, getTradeActivity, getLeagueTransactions, getLeagueResults, getPlayerMap, getLeagueSnapshot });
}
