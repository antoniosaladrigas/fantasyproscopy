import { getRankingPage } from '../ranking-routes.js';

const origin = 'https://www.fantasypros.com';

export function parseRankings(html) {
  const json = html.match(/^\s*var ecrData = (\{[^\r\n]+\});\s*$/m)?.[1];
  if (!json) throw new Error('Consensus rankings are unavailable');
  const data = JSON.parse(json);
  if (data.sport !== 'NFL' || !Array.isArray(data.players)) {
    throw new Error('Unexpected consensus rankings format');
  }
  const sosJson = html.match(/^\s*var sosData = (\{[^\r\n]+\});\s*$/m)?.[1];
  const sos = sosJson ? JSON.parse(sosJson) : {};
  return {
    year: data.year,
    week: Number(data.week) || null,
    experts: data.total_experts,
    updated: data.last_updated,
    updatedAt: Number(data.last_updated_ts) || null,
    players: data.players.filter(player => Number.isSafeInteger(player?.rank_ecr) && typeof player.player_name === 'string')
      .map(player => {
        const position = player.player_position_id?.toLowerCase();
        const value = sos?.[player.player_team_id]?.[position + '_stars'];
        const matchupStars = Number.isFinite(value) ? Math.min(5, Math.max(1, Math.round(value))) : null;
        return {
          rank: player.rank_ecr,
          name: player.player_name,
          shortName: player.player_short_name,
          team: player.player_team_id,
          position: player.player_position_id,
          positionRank: player.pos_rank,
          best: player.rank_min,
          worst: player.rank_max,
          average: player.rank_ave,
          deviation: player.rank_std,
          opponent: player.player_opponent,
          matchupStars,
          grade: player.start_sit_grade,
          projectedPoints: player.r2p_pts,
        };
      }),
  };
}

export function createRankingsProvider(fetcher = fetch) {
  const cache = new Map();
  return async function getRankings(path) {
    if (!getRankingPage(path)) return null;
    const cached = cache.get(path);
    if (cached && cached.expires > Date.now()) return cached.request;
    const request = (async () => {
      const response = await fetcher(origin + path, {
        headers: { accept: 'text/html' },
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) {
        throw new Error('Consensus rankings are unavailable');
      }
      return parseRankings(await response.text());
    })();
    cache.set(path, { request, expires: Date.now() + 120000 });
    try {
      return await request;
    } catch (error) {
      cache.delete(path);
      throw error;
    }
  };
}
