const root = '/nfl/rankings/';
const scoringFormats = [
  ['Standard', ''],
  ['Half PPR', 'half-point-ppr-'],
  ['PPR', 'ppr-'],
];
const weeklyPositions = ['QB', 'RB', 'WR', 'TE', 'FLEX', 'Superflex', 'K', 'DST', 'IDP', 'DL', 'LB', 'DB'];
const pprPositions = new Set(['RB', 'WR', 'TE', 'FLEX', 'Superflex']);

export const rankingGroups = [
  ['Weekly', 'qb'],
  ['Rest of Season', 'ros-overall'],
  ['Draft', 'consensus-cheatsheets'],
  ['Dynasty', 'dynasty-overall'],
  ['Waiver Wire', 'waiver-wire-half-point-ppr-overall'],
];

const pages = new Map();
function add(slug, group, scoring, position) {
  pages.set(root + slug + '.php', { group, scoring, position });
}
for (const [scoring, prefix] of scoringFormats) {
  add(prefix ? prefix + 'cheatsheets' : 'consensus-cheatsheets', 'Draft', scoring, 'Overall');
  add('ros-' + prefix + 'overall', 'Rest of Season', scoring, 'Overall');
  for (const position of weeklyPositions) {
    if (!prefix || pprPositions.has(position)) add(prefix + position.toLowerCase(), 'Weekly', scoring, position);
  }
}
add('dynasty-overall', 'Dynasty', 'Standard', 'Overall');
add('waiver-wire-half-point-ppr-overall', 'Waiver Wire', 'Half PPR', 'Overall');

export const rankingsHub = '/nfl/discover/rankings/';
export const getRankingPage = path => pages.get(path);
export const groupLinks = () => rankingGroups.map(([group, slug]) => [root + slug + '.php', group]);

export function scoringLinks(page) {
  return [...pages].filter(([, candidate]) => candidate.group === page.group && candidate.position === page.position)
    .map(([url, candidate]) => [url, candidate.scoring]);
}
export function positionLinks(page) {
  return weeklyPositions.map(position => {
    const prefix = pprPositions.has(position) ? scoringFormats.find(([name]) => name === page.scoring)[1] : '';
    return [root + prefix + position.toLowerCase() + '.php', position];
  });
}
