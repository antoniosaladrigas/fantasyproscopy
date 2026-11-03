import { positionLinks } from './ranking-routes.js';

const positionAliases = { DE: 'DL', DT: 'DL', NT: 'DL', CB: 'DB', S: 'DB', FS: 'DB', SS: 'DB', OLB: 'LB', ILB: 'LB', MLB: 'LB' };
const teamAliases = { JAC: 'JAX', WSH: 'WAS', LA: 'LAR' };
export function playerKey(player) {
  const position = player.position;
  if (position === 'DST' || position === 'DEF') {
    const team = player.team ?? player.id;
    return typeof team === 'string' && /^[A-Z]{2,3}$/.test(team) ? 'DST:' + (teamAliases[team] ?? team) : null;
  }
  const name = player.name?.normalize('NFKD').toLowerCase()
    .replace(/\p{Mark}/gu, '').replace(/[.'’]/g, '').replace(/[^a-z0-9]+/g, ' ')
    .trim().replace(/ (jr|sr|ii|iii|iv)$/, '');
  return name && position ? (positionAliases[position] ?? position) + ':' + name : null;
}

const flexPositions = {
  FLEX: ['RB', 'WR', 'TE'],
  SUPER_FLEX: ['QB', 'RB', 'WR', 'TE'],
  REC_FLEX: ['WR', 'TE'],
  WRRB_FLEX: ['WR', 'RB'],
};

const supported = new Set(['QB', 'RB', 'WR', 'TE', 'K', 'DST']);
const positionOf = player => player?.position === 'DEF' ? 'DST' : player?.position;

export function suggestBenchPivots(snapshot, roster, projections, now = Date.now()) {
  const upcoming = player => player?.gameStatus === 'scheduled' && (!player.kickoff || player.kickoff * 1000 > now);
  const slots = snapshot.league.rosterPositions.filter(slot => !['BN','IR','TAXI'].includes(slot));
  const bench = roster.benchIds.map(id => snapshot.players[id]).filter(Boolean);
  return slots.flatMap((slot, index) => {
    const starter = snapshot.players[roster.starterIds[index]];
    const current = starter && projections.get(playerKey(starter));
    const positions = flexPositions[slot] ?? [slot];
    if (!upcoming(current) || !positions.includes(positionOf(starter))) return [];
    const alternatives = bench.flatMap(player => {
      if (!positions.includes(positionOf(player))) return [];
      const projection = projections.get(playerKey(player));
      if (!upcoming(projection) || projection.points <= current.points) return [];
      if (['out', 'ir', 'sus', 'pup', 'doubtful', 'inactive'].includes((player.injuryStatus ?? '').toLowerCase())) return [];
      return [{ player, projection }];
    }).sort((a, b) => b.projection.points - a.projection.points);
    if (!alternatives.length) return [];
    const { player, projection } = alternatives[0];
    return [{ slot, starter, current, alternative: player, projection }];
  });
}

export async function loadLineupAdvice(snapshot, roster, fetcher = fetch) {
  const reception = snapshot.league.scoringSettings.rec ?? 0;
  const scoring = new Map([[0, 'Standard'], [0.5, 'Half PPR'], [1, 'PPR']]).get(reception);
  if (!scoring || !snapshot.week) return { unavailable: 'Weekly projections are unavailable for this scoring format or week.' };
  const positions = new Set([...roster.starterIds, ...roster.benchIds].map(id => positionOf(snapshot.players[id])).filter(p => supported.has(p)));
  const routes = positionLinks({ scoring }).filter(([, position]) => positions.has(position));
  const lists = await Promise.allSettled(routes.map(async ([path]) => {
    const response = await fetcher('/api/rankings?' + new URLSearchParams({ path }), { signal: AbortSignal.timeout(14000) });
    if (!response.ok) throw new Error('Projections unavailable');
    return response.json();
  }));
  const matching = lists.filter(result => result.status === 'fulfilled' &&
    Number(result.value.week) === Number(snapshot.week) && String(result.value.year) === String(snapshot.league.season));
  if (!matching.length) return { unavailable: 'Current projections are unavailable for this league week.' };
  const projections = new Map();
  for (const { value } of matching) {
    for (const player of value.players) {
      const key = playerKey(player);
      if (key && player.projectedPoints != null && String(player.projectedPoints).trim() !== '') {
        const points = Number(player.projectedPoints);
        if (Number.isFinite(points)) projections.set(key, { ...player, points });
      }
    }
  }
  if (!projections.size) return { unavailable: 'Current player projections are unavailable.' };
  return { scoring, partial: matching.length !== routes.length, pivots: suggestBenchPivots(snapshot, roster, projections) };
}
export function buildOwnership(snapshot, userId) {
  const ownership = new Map();
  let incomplete = false;
  for (const roster of snapshot.rosters) {
    const mine = roster.ownerId === userId || roster.coOwnerIds.includes(userId);
    for (const id of new Set([...roster.playerIds, ...roster.reserveIds, ...roster.taxiIds])) {
      const player = snapshot.players[id] ?? (/^[A-Z]{2,3}$/.test(id) ? { id, position: 'DST' } : {});
      const key = playerKey(player);
      if (!key) { incomplete = true; continue; }
      if (mine || !ownership.has(key)) ownership.set(key, mine ? 'mine' : 'rostered');
    }
  }
  return player => {
    const key = playerKey(player);
    return key ? ownership.get(key) ?? (incomplete ? null : 'available') : null;
  };
}


