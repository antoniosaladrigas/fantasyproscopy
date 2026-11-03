import { projectionFormats, projectionPositions } from '../projections.js';

export function parseProjections(html) {
  const json = html.match(/^\s*window\.FP\.reportConfig = (\{[^\r\n]+\});\s*$/m)?.[1];
  if (!json) throw new Error('Projection report unavailable');
  const report = JSON.parse(json);
  if (report.type !== 'nfl_projections' || !Array.isArray(report.table?.rows) || report.table.fields?.[0]?.key !== 'player') {
    throw new Error('Unexpected projection report format');
  }
  const fields = report.table.fields.filter(field => /^[a-z_][a-z0-9_]*$/i.test(field.key) && typeof field.label === 'string');
  return {
    title: report.title,
    subtitle: report.subtitle,
    groups: (report.table.headerGroups ?? []).filter(group => Number.isInteger(group.colspan) && group.colspan > 0)
      .map(group => ({ label: group.label, span: group.colspan })),
    fields: fields.map(field => ({ label: field.label, decimals: Number.isInteger(field.decimals) ? Math.min(4, Math.max(0, field.decimals)) : 0 })),
    rows: report.table.rows.filter(row => typeof row.player?.name === 'string').map(row => ({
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
