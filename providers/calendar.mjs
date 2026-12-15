import { calendarPositions } from '../calendar.js';

export function parseMatchupCalendar(html) {
  const year = html.match(/\b(20\d{2}) Matchup Calendar\b/)?.[1];
  const table = html.match(/<table\b[^>]*\bid="data"[^>]*>([\s\S]*?)<\/table>/i)?.[1];
  if (!year || !table) throw new Error('Matchup calendar unavailable');
  const rows = [];
  for (const [, row] of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const name = row.match(/\bfp-player-name="([^"]+)"/)?.[1];
    const rank = row.match(/<td\b[^>]*>\s*(\d+)\s*<\/td>/i)?.[1];
    if (!name || !rank) continue;
    const games = [...row.matchAll(/<td\b[^>]*class="matchup-cell[^"]*"[^>]*>([\s\S]*?)<\/td>/gi)]
      .slice(0, 18).map(([, cell]) => {
        const opponent = cell.match(/<div class="wk[^"]*"[^>]*>\s*((?:(?:at|vs\.)\s+)?[A-Z]{2,3}|BYE)\s*<\/div>/i)?.[1]
          ?.replace(/\s+/g, ' ');
        const stars = cell.match(/This is a ([1-5]) star matchup/i)?.[1];
        const defenseRank = cell.match(/\bdata-rank="(\d{1,2})"/)?.[1];
        return { defenseRank: defenseRank ? Number(defenseRank) : null, opponent: opponent ?? (cell.trim() === 'BYE' ? 'BYE' : null), stars: stars ? Number(stars) : null };
      });
    if (games.length !== 18) continue;
    const team = row.match(/<small class="grey">([A-Z]{2,3})<\/small>/)?.[1] ?? null;
    rows.push({ name: name.replace(/&(?:#39|apos);/g, "'").replace(/&amp;/g, '&'), rank: Number(rank), team, games });
  }
  if (!rows.length) throw new Error('No matchup rows available');
  return { year, rows };
}

export function createCalendarProvider(fetcher = fetch) {
  const cache = new Map();
  return async function getCalendar(position) {
    if (!calendarPositions.includes(position)) return null;
    const cached = cache.get(position);
    if (cached && cached.until > Date.now()) return cached.pending;
    const pending = (async () => {
      const response = await fetcher('https://www.fantasypros.com/nfl/matchups/' + position.toLowerCase() + '.php', {
        headers: { accept: 'text/html' }, redirect: 'error', signal: AbortSignal.timeout(10000),
      });
      if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) throw new Error('Calendar unavailable');
      return parseMatchupCalendar(await response.text());
    })();
    cache.set(position, { until: Date.now() + 120000, pending });
    try {
      return await pending;
    } catch (error) {
      cache.delete(position);
      throw error;
    }
  };
}
