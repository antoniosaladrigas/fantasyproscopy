import { safeParseUrl } from '../url-utils.js';
import { getRankingPage } from '../ranking-routes.js';

const origin = 'https://www.fantasypros.com';

export function parseRankings(html, expectedSport) {
  const json = html.match(/^\s*var ecrData = (\{[^\r\n]+\});\s*$/m)?.[1];
  if (!json) throw new Error('Consensus rankings are unavailable');
  const data = JSON.parse(json);
  if (!['NFL','MLB','NBA','NHL'].includes(data.sport) || (expectedSport && data.sport !== expectedSport) || !Array.isArray(data.players)) {
    throw new Error('Unexpected consensus rankings format');
  }
  const sosJson = html.match(/^\s*var sosData = (\{[^\r\n]+\});\s*$/m)?.[1];
  const sos = sosJson ? JSON.parse(sosJson) : {};
  const adpJson = html.match(/^\s*var adpData = (\[[^\r\n]+\]);\s*$/m)?.[1];
  const adp = new Map((adpJson ? JSON.parse(adpJson) : []).map(player => [String(player.player_id), Number(player.rank_ecr)]));
  const expertJson = html.match(/^\s*var expertGroupsData = (\{[^\r\n]+\});\s*$/m)?.[1];
  const expertData = expertJson ? JSON.parse(expertJson).expert_data : [];
  const included = new Set(data.experts_available?.included ?? []);
  const expertList = (expertData ?? []).flatMap(expert => {
    if (!Number.isSafeInteger(expert.id) || typeof expert.name !== 'string') return [];
    const url = typeof expert.rankings_link === 'string' ? safeParseUrl(expert.rankings_link) : null;
    if (url?.origin !== origin || !/^\/nfl\/rankings\/[a-z0-9-]+\.php$/.test(url.pathname)) return [];
    return [{ id: expert.id, name: expert.name, site: expert.site, updated: expert.updated_display,
      path: url.pathname + url.search, included: included.has(expert.id) }];
  });
  return {
    sport: data.sport,
    year: data.year,
    week: Number(data.week) || null,
    experts: data.total_experts,
    availableExperts: Number.isSafeInteger(data.experts_available?.total) ? data.experts_available.total : null,
    expertList,
    updated: data.last_updated,
    updatedAt: Number(data.last_updated_ts) || null,
    players: data.players.filter(player => Number.isSafeInteger(Number(player?.rank_ecr)) && Number(player.rank_ecr) > 0 && typeof player.player_name === 'string')
      .map(player => {
        const position = player.player_position_id ?? player.primary_position ?? player.position_id?.split(',')[0];
        const value = sos?.[player.player_team_id]?.[position?.toLowerCase() + '_stars'];
        const matchupStars = Number.isFinite(value) ? Math.min(5, Math.max(1, Math.round(value))) : null;
        return {
          id: player.player_id,
          rank: Number(player.rank_ecr),
          tier: Number.isSafeInteger(player.tier) && player.tier > 0 ? player.tier : null,
          name: player.player_name,
          shortName: player.player_short_name,
          filename: /^[a-z0-9-]+\.php$/.test(player.player_filename) ? player.player_filename : null,
          bye: Number(player.player_bye_week) >= 1 && Number(player.player_bye_week) <= 18 ? Number(player.player_bye_week) : null,
          rostered: Number.isFinite(player.player_owned_avg) ? player.player_owned_avg : null,
          team: player.player_team_id,
          position,
          positions: (player.player_positions ?? player.position_id ?? position ?? '').split(','),
          positionRank: player.pos_rank,
          adpDifference: Number.isFinite(adp.get(String(player.player_id))) ? adp.get(String(player.player_id)) - Number(player.rank_ecr) : null,
          best: player.rank_min,
          worst: player.rank_max,
          average: player.rank_ave,
          deviation: player.rank_std,
          opponent: player.player_opponent,
          matchupStars,
          grade: player.start_sit_grade,
          projectedPoints: player.r2p_pts,
          gameStatus: player.player_game_status,
          kickoff: Number(player.player_game_kickoff_ts) || null,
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
      return parseRankings(await response.text(), getRankingPage(path).sport);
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

export function parseExpertRanks(html) {
  const ranks = new Map();
  const rows = html.matchAll(/<tr\b[^>]*>\s*<td[^>]*>\s*(\d+)\s*<\/td>\s*<td[^>]*>\s*<a\b[^>]*\bfp-id-(\d+)\b/gi);
  for (const [, rank, id] of rows) ranks.set(Number(id), Number(rank));
  if (!ranks.size) throw new Error('Expert rankings are unavailable');
  return ranks;
}

export function calculateSelectedRankings(players, rankings) {
  const rows = players.flatMap(player => {
    const values = rankings.map(ranks => ranks.get(Number(player.id))).filter(Number.isFinite);
    if (!values.length) return [];
    const mean = values.reduce((sum, rank) => sum + rank, 0) / values.length;
    const variance = values.reduce((sum, rank) => sum + (rank - mean) ** 2, 0) / values.length;
    return [{ ...player, mean, best: Math.min(...values), worst: Math.max(...values),
      average: mean.toFixed(2), deviation: Math.sqrt(variance).toFixed(2) }];
  });
  rows.sort((a, b) => a.mean - b.mean || a.rank - b.rank);
  const positions = new Map();
  return rows.map(({ mean, ...player }, index) => {
    const positionIndex = (positions.get(player.position) ?? 0) + 1;
    positions.set(player.position, positionIndex);
    return { ...player, rank: index + 1, positionRank: player.position + positionIndex };
  });
}

export function createExpertRankingsProvider(getRankings, fetcher = fetch) {
  return async function getExpertRankings(path, ids) {
    if (getRankingPage(path)?.group !== 'Weekly') return null;
    const baseline = await getRankings(path);
    const experts = new Map(baseline.expertList.map(expert => [expert.id, expert.path]));
    if (ids.some(id => !experts.has(id))) return null;
    const signal = AbortSignal.timeout(12000);
    const rankings = [];
    for (let i = 0; i < ids.length; i += 6) {
      rankings.push(...await Promise.all(ids.slice(i, i + 6).map(async id => {
        const response = await fetcher(origin + experts.get(id), { redirect: 'error', signal });
        if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) {
          throw new Error('Expert rankings are unavailable');
        }
        return parseExpertRanks(await response.text());
      })));
    }
    return { players: calculateSelectedRankings(baseline.players, rankings), experts: ids.length };
  };
}
