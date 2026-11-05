import { projectionFormats, projectionPositions } from '../projections.js';

function parseReport(html) {
  const json = html.match(/^\s*window\.FP\.reportConfig = (\{[^\r\n]+\});\s*$/m)?.[1];
  if (!json) throw new Error('Projection report unavailable');
  return JSON.parse(json);
}

export function parseProjections(html) {
  const report = parseReport(html);
  if (report.type !== 'nfl_projections' || !Array.isArray(report.table?.rows) || report.table.fields?.[0]?.key !== 'player') {
    throw new Error('Unexpected projection report format');
  }
  const fields = report.table.fields.filter(field => /^[a-z_][a-z0-9_]*$/i.test(field.key) && typeof field.label === 'string');
  return {
    title: report.title,
    subtitle: report.subtitle,
    groups: (report.table.headerGroups ?? []).filter(group => Number.isInteger(group.colspan) && group.colspan > 0)
      .map(group => ({ label: group.label, span: group.colspan })),
    fields: fields.map(field => ({ key: field.key, label: field.label, decimals: Number.isInteger(field.decimals) ? Math.min(4, Math.max(0, field.decimals)) : 0 })),
    rows: report.table.rows.filter(row => typeof row.player?.name === 'string').map(row => ({
      id: String(row.player.id ?? row.id ?? ''),
      name: row.player.name,
      team: row.player.team,
      stats: fields.slice(1).map(({ key }) => typeof row[key] === 'number' || typeof row[key] === 'string' ? row[key] : null),
    })),
  };
}

export function createProjectionsProvider(fetcher = fetch) {
  const cache = new Map();
  return async function getProjections(position, period, scoring) {
    if (!projectionPositions.includes(position) || !['weekly','draft'].includes(period) ||
      !Object.hasOwn(projectionFormats, scoring)) return null;
    const url = new URL('https://www.fantasypros.com/nfl/projections/' + position.toLowerCase() + '.php');
    if (period === 'draft') url.searchParams.set('week', 'draft');
    if (scoring !== 'HALF' && ['RB','WR','TE','FLEX'].includes(position)) url.searchParams.set('scoring', scoring);
    const key = url.href;
    const previous = cache.get(key);
    if (previous && previous.until > Date.now()) return previous.pending;
    const pending = (async () => {
      const response = await fetcher(key, { headers: { accept: 'text/html' }, redirect: 'error', signal: AbortSignal.timeout(10000) });
      if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) throw new Error('Projections unavailable');
      return parseProjections(await response.text());
    })();
    cache.set(key, { until: Date.now() + 120000, pending });
    try {
      return await pending;
    } catch (error) {
      cache.delete(key);
      throw error;
    }
  };
}

export function createPointsAllowedProvider(fetcher = fetch) {
  const cache = new Map();
  return async function getPointsAllowed(year) {
    if (year && !/^20(?:1[7-9]|[2-9]\d)$/.test(year)) return null;
    const key = year ?? '';
    const cached = cache.get(key);
    if (cached && cached.until > Date.now()) return cached.pending;
    const pending = (async () => {
      const url = new URL('https://www.fantasypros.com/nfl/points-allowed.php');
      if (key) url.searchParams.set('year', key);
      const response = await fetcher(url, { headers: { accept: 'text/html' }, redirect: 'error', signal: AbortSignal.timeout(10000) });
      if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) throw new Error('Points allowed unavailable');
      return parsePointsAllowed(await response.text());
    })();
    cache.set(key, { until: Date.now() + 120000, pending });
    try {
      return await pending;
    } catch (error) {
      cache.delete(key);
      throw error;
    }
  };
}

export function parsePointsAllowed(html) {
  const report = parseReport(html);
  if (report.type !== 'points-allowed' || !Array.isArray(report.table?.rows)) throw new Error('Unexpected points allowed report');
  const options = report.filters?.find(filter => filter.id === 'year')?.options;
  return {
    title: report.title,
    subtitle: report.subtitle,
    seasons: Object.keys(options ?? {}).filter(key => /^_20\d{2}$/.test(key)).map(key => key.slice(1)),
    teams: report.table.rows.filter(row => typeof row.team?.name === 'string').map(row => ({
      name: row.team.name,
      stats: Object.fromEntries(['qb','rb','wr','te','k','dst'].map(position => [position, {
        rank: Number.isInteger(row[position + '_rk']) ? row[position + '_rk'] : null,
        points: Number.isFinite(row[position]) ? row[position] : null,
        matchup: row[position + '_matchup'],
      }])),
    })),
  };
}
