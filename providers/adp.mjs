import { getAdpPage } from '../adp-routes.js';

const entities = { amp: '&', apos: "'", quot: '"', nbsp: ' ', ndash: '–', mdash: '—' };
const plain = html => html.replace(/<[^>]*>/g, '').replace(/&(#x[0-9a-f]+|#\d+|amp|apos|quot|nbsp|ndash|mdash);/gi, (_, entity) => {
  if (!entity.startsWith('#')) return entities[entity.toLowerCase()] ?? '';
  const code = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
  return code <= 0x10ffff ? String.fromCodePoint(code) : '';
}).replace(/\s+/g, ' ').trim();
const numeric = value => typeof value === 'number' && Number.isFinite(value) ? value :
  typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value.trim()) ? Number(value) : null;
const playerPath = (path, sport) => typeof path === 'string' && new RegExp('^/' + sport.toLowerCase() + '/(?:players|adp)/[a-z0-9-]+\\.php$').test(path) ? path : null;

export function parseAdp(html, sport) {
  const json = html.match(/^\s*window\.FP\.reportConfig = (\{[^\r\n]+\});\s*$/m)?.[1];
  if (json) {
    const report = JSON.parse(json);
    if (sport !== 'NFL' || report.type !== 'nfl_adp' || !Array.isArray(report.table?.rows) || !Array.isArray(report.table.fields)) throw Error('Unexpected ADP report');
    const fields = report.table.fields.filter(field => /^(?:rank|overall|player|pos|avg|realtime|src_\d+)$/.test(field.key) && typeof field.label === 'string')
      .map(field => ({ key: field.key, label: field.label, decimals: field.key === 'avg' ? 1 : 0 }));
    const rows = report.table.rows.filter(row => typeof row.player?.name === 'string').map(row => ({
      name: row.player.name, meta: row.player.team ?? '', path: playerPath(row.player.url, sport),
      values: fields.map(field => field.key === 'player' ? null : field.key === 'pos' ? row.pos ?? '' : numeric(row[field.key])),
      realtimeDelta: numeric(row.realtime_delta),
    }));
    const year = report.filters?.find(filter => filter.id === 'year');
    return { title: report.title, subtitle: report.subtitle, fields, rows, preview: true,
      seasons: Object.keys(year?.options ?? {}).filter(key => /^_20\d{2}$/.test(key)).map(key => key.slice(1)),
      season: year?.selected?.replace(/^_/, '') ?? null };
  }
  const table = html.match(/<table\b[^>]*\bid="data"[^>]*>([\s\S]*?)<\/table>/i)?.[1];
  if (!table) throw Error('ADP table unavailable');
  const head = table.match(/<thead\b[^>]*>([\s\S]*?)<\/thead>/i)?.[1] ?? '';
  const labels = [...head.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi)].map(match => plain(match[1]));
  const playerIndex = labels.findIndex(label => label.startsWith('Player'));
  if (labels.length < 4 || !/^(?:Rank|Hitters|Pitchers|[A-Z0-9]{1,3})$/.test(labels[0]) || ![1,2].includes(playerIndex) || labels.at(-1) !== 'AVG') throw Error('Unexpected ADP columns');
  const fields = labels.map((label, index) => ({ key: index === 0 ? 'rank' : index === playerIndex ? 'player' : label === 'Overall' ? 'overall' : label === 'AVG' ? 'avg' : label === 'POS' ? 'pos' : 'source_' + index, label, decimals: label === 'AVG' ? 1 : 0 }));
  const body = table.match(/<tbody\b[^>]*>([\s\S]*?)(?:<\/tbody>|$)/i)?.[1] ?? '';
  // Legacy pages omit </tr>, so the next opening row is the boundary.
  const rows = body.split(/<tr\b[^>]*>/i).slice(1).flatMap(row => {
    const cells = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(match => match[1]);
    if (cells.length !== fields.length || !Number.isSafeInteger(numeric(plain(cells[0])))) return [];
    const link = cells[playerIndex].match(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    const path = playerPath(link?.[1], sport);
    if (!path || !plain(link[2])) return [];
    const meta = cells[playerIndex].match(/<small\b[^>]*>([\s\S]*?)<\/small>/i)?.[1] ?? '';
    const status = cells[playerIndex].match(/<small\b[^>]*class="player-status-abbrev"[^>]*>([^<]*)<\/small>/i)?.[1] ?? '';
    return [{ name: plain(link[2]), meta: plain(meta), status: plain(status), path,
      values: cells.map((cell, index) => index === playerIndex ? null : fields[index].key === 'pos' ? plain(cell) : numeric(plain(cell))) }];
  });
  if (!rows.length) throw Error('ADP rows unavailable');
  const seasonSelect = html.match(/<select\b[^>]*class="select-links"[^>]*>([\s\S]*?)<\/select>/i)?.[1] ?? '';
  const seasons = [...seasonSelect.matchAll(/<option\b[^>]*>\s*(20\d{2})\s*<\/option>/gi)].map(match => match[1]);
  const season = seasonSelect.match(/<option\b[^>]*selected[^>]*>\s*(20\d{2})\s*<\/option>/i)?.[1] ?? null;
  return { title: plain(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? 'Average Draft Position (ADP)'),
    subtitle: plain(html.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i)?.[1] ?? ''), fields, rows, seasons, season, preview: false };
}

export function createAdpProvider(fetcher = fetch) {
  const cache = new Map();
  return async function getAdp(path, year) {
    const page = getAdpPage(path);
    if (!page || (year && (!['NFL','MLB'].includes(page.sport) || !/^20\d{2}$/.test(year) || Number(year) < 2015 || Number(year) > new Date().getFullYear()))) return null;
    const url = new URL('https://www.fantasypros.com' + path);
    if (year) url.searchParams.set('year', year);
    const key = url.href;
    const previous = cache.get(key);
    if (previous?.until > Date.now()) return previous.pending;
    const pending = (async () => {
      const response = await fetcher(key, { headers: { accept: 'text/html' }, redirect: 'error', signal: AbortSignal.timeout(10000) });
      if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) throw Error('ADP unavailable');
      const chunks = []; let bytes = 0;
      for await (const chunk of response.body) { bytes += chunk.byteLength; if (bytes > 4 * 1024 * 1024) throw Error('ADP response too large'); chunks.push(chunk); }
      return parseAdp(Buffer.concat(chunks, bytes).toString('utf8'), page.sport);
    })();
    if (cache.size >= 64) cache.delete(cache.keys().next().value);
    cache.set(key, { until: Date.now() + 120000, pending });
    try { return await pending; } catch (error) { if (cache.get(key)?.pending === pending) cache.delete(key); throw error; }
  };
}
