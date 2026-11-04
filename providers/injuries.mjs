import { newsCategories } from '../news.js';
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

export function parseNews(html) {
  const teamMenu = html.match(/<select\b[^>]*aria-label="select team"[^>]*>([\s\S]*?)<\/select>/i)?.[1];
  if (!teamMenu) throw new Error('Unexpected news response');
  const teams = [...teamMenu.matchAll(/<option\b[^>]*value="[^"]*\?team=([A-Z]{2,3})"[^>]*>([^<]+)<\/option>/g)]
    .map(([, code, label]) => ({ code, label: plain(label) }));
  const stories = [...html.matchAll(/<div class="player-news-item">([\s\S]*?)<\/div><!-- \.player-news-item -->/g)]
    .flatMap(([, item]) => {
      const article = item.match(/<a\b[^>]*href="(\/nfl\/news\/\d+\/[a-z0-9-]+\.php)"[^>]*>([\s\S]*?)<\/a>/i);
      if (!article) return [];
      const image = item.match(/\bsrc="(https:\/\/images\.fantasypros\.com\/images\/players\/nfl\/\d+\/headshot\/\d+x\d+\.png)"/)?.[1];
      const published = item.match(/<\/span><br\s*\/?><p>([^<]+)<br/i)?.[1];
      const author = item.match(/\bBy <a\b[^>]*>([^<]+)<\/a>/i)?.[1];
      const playerTeam = item.match(/<p\b[^>]*>\s*([A-Z]{1,3} - [A-Z]{2,3})\s*<\/p>/)?.[1];
      return [{ path: article[1], title: plain(article[2]), image, playerTeam, published: plain(published ?? ''), author: plain(author ?? '') }];
    });
  return { teams, stories, next: />\s*Next\s+(?:&raquo;|»)<\/a>/i.test(html) };
}

export function createNewsProvider(fetcher = fetch) {
  const cache = new Map();
  return async function getNews(category, team, page) {
    if (!Object.hasOwn(newsCategories, category) || !/^(?:[A-Z]{2,3})?$/.test(team) ||
        !Number.isInteger(page) || page < 1 || page > 500) return null;
    const url = new URL('https://www.fantasypros.com/nfl/' + category + '.php');
    if (team) url.searchParams.set('team', team);
    if (page > 1) url.searchParams.set('page', page);
    const key = url.href;
    const cached = cache.get(key);
    if (cached && cached.until > Date.now()) return cached.pending;
    const pending = (async () => {
      const response = await fetcher(key, { headers: { accept: 'text/html' }, redirect: 'error', signal: AbortSignal.timeout(10000) });
      if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) throw new Error('News unavailable');
      return parseNews(await response.text());
    })();
    if (cache.size >= 48) cache.delete(cache.keys().next().value);
    cache.set(key, { until: Date.now() + 120000, pending });
    try {
      return await pending;
    } catch (error) {
      if (cache.get(key)?.pending === pending) cache.delete(key);
      throw error;
    }
  };
}
