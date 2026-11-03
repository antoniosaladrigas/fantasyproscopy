import { marketBase, marketFormats } from '../market.js';

export function parseMarketValues(html) {
  const json = html.match(/^\s*initialPlayers:\s*(\[[^\r\n]+\]),\s*$/m)?.[1];
  if (!json) throw new Error('Market values are unavailable');
  return JSON.parse(json).filter(player => typeof player?.name === 'string' && Number.isFinite(player.marketValue))
    .map(player => ({
      name: player.name,
      team: player.team,
      position: player.position,
      value: player.marketValue,
      previous: Number.isFinite(player.prevMarketValue) ? player.prevMarketValue : null,
    })).sort((a, b) => b.value - a.value);
}

export function createMarketProvider(fetcher = fetch) {
  const cache = new Map();
  return async function getMarket(format) {
    if (!Object.hasOwn(marketFormats, format)) return null;
    const cached = cache.get(format);
    if (cached && cached.until > Date.now()) return cached.request;
    const request = (async () => {
      const response = await fetcher('https://www.fantasypros.com' + marketBase + format, {
        headers: { accept: 'text/html' }, redirect: 'error', signal: AbortSignal.timeout(10000),
      });
      if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) throw new Error('Market values unavailable');
      return { players: parseMarketValues(await response.text()) };
    })();
    cache.set(format, { request, until: Date.now() + 120000 });
    try {
      return await request;
    } catch (error) {
      cache.delete(format);
      throw error;
    }
  };
}
