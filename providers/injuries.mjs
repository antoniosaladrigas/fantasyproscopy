import { injuryReportPath } from '../injuries.js';

const entities = { amp: '&', apos: "'", quot: '"', nbsp: ' ' };
function plain(value) {
  return value.replace(/<[^>]+>/g, '').replace(/&(#\d{1,7}|amp|apos|quot|nbsp);/g, (_, entity) => {
    if (!entity.startsWith('#')) return entities[entity];
    const code = Number(entity.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : '';
  }).replace(/\s+/g, ' ').trim();
}

export function parseInjuries(html) {
  const groups = [];
  for (const [, table] of html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)) {
    const caption = table.match(/<caption\b[^>]*>\s*Injured ([^<]+)<\/caption>/i)?.[1];
    if (!caption) continue;
    const players = [];
    for (const [, row] of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const cells = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(match => match[1]);
      if (cells.length !== 4) continue;
      const player = cells[0].match(/<a\b[^>]*\bhref="(\/nfl\/players\/[a-z0-9-]+\.php)"[^>]*>([\s\S]*?)<\/a>/i);
      if (!player || !plain(player[2])) continue;
      players.push({
        path: player[1], name: plain(player[2]), team: plain(cells[0].match(/<small\b[^>]*>([\s\S]*?)<\/small>/i)?.[1] ?? ''),
        status: plain(cells[1]), injury: plain(cells[2]), rank: plain(cells[3]),
      });
    }
    groups.push({ position: plain(caption), players });
  }
  if (!groups.length) throw new Error('Injury report unavailable');
  return { groups };
}

export function createInjuryProvider(fetcher = fetch) {
  let cache;
  return async function getInjuries() {
    if (cache && cache.until > Date.now()) return cache.pending;
    const pending = (async () => {
      const response = await fetcher('https://www.fantasypros.com' + injuryReportPath, {
        headers: { accept: 'text/html' }, redirect: 'error', signal: AbortSignal.timeout(10000),
      });
      if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) throw new Error('Injury report unavailable');
      return parseInjuries(await response.text());
    })();
    cache = { until: Date.now() + 120000, pending };
    try {
      return await pending;
    } catch (error) {
      if (cache.pending === pending) cache = null;
      throw error;
    }
  };
}
