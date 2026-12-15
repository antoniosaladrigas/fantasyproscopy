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
  pages.set(root + slug + '.php', { sport: 'NFL', group, scoring, position });
}
for (const [scoring, prefix] of scoringFormats) {
  add(prefix ? prefix + 'cheatsheets' : 'consensus-cheatsheets', 'Draft', scoring, 'Overall');
  add('ros-' + prefix + 'overall', 'Rest of Season', scoring, 'Overall');
  add('waiver-wire-' + prefix + 'overall', 'Waiver Wire', scoring, 'Overall');
  for (const position of weeklyPositions) {
    if (!prefix || pprPositions.has(position)) add(prefix + position.toLowerCase(), 'Weekly', scoring, position);
  }
}
add('dynasty-overall', 'Dynasty', 'Standard', 'Overall');

// Position and scoring URLs observed in each sport's public positionUrls map.
const otherSports = {
  NBA: [['Overall','PG','SG','SF','PF','G','F','C'], [['Roto/Categories',''],['Points (Yahoo)','-points-yahoo'],['Points (ESPN)','-points-espn'],['Points (CBS)','-points-cbs']]],
  MLB: [['Overall','Hitters','Pitchers','1B','2B','3B','SS','C','OF','SP','RP','DH'], [['Roto/Categories','']]],
  NHL: [['Overall','C','LW','RW','D','G'], [['Roto/Categories','']]],
};
for (const [sport, [positions, formats]] of Object.entries(otherSports)) {
  for (const [group, prefix] of [['Draft',''], ['Rest of Season','ros-'], ...(sport === 'NHL' ? [] : [['Dynasty','dynasty-']])]) {
    for (const position of positions) {
      if (sport === 'MLB' && group === 'Dynasty' && position === 'DH') continue;
      for (const [scoring, suffix] of formats) {
        pages.set(`/${sport.toLowerCase()}/rankings/${prefix}${position.toLowerCase()}${suffix}.php`, { sport, group, scoring, position });
      }
    }
  }
}

export const rankingsHub = '/nfl/discover/rankings/';
export const getRankingPage = path => pages.get(path);
export const rankingSports = ['NFL','MLB','NBA','NHL'];
export const rankingsHome = sport => `/${sport.toLowerCase()}/discover/rankings/`;
export const getRankingsSport = path => pages.get(path)?.sport ?? rankingSports.find(sport => rankingsHome(sport) === path);
export const sportLinks = () => rankingSports.map(sport => [rankingsHome(sport), sport]);
export function groupLinks(sport = 'NFL', current) {
  if (sport === 'NFL') return rankingGroups.map(([group, slug]) => [root + slug + '.php', group]);
  return [...pages].filter(([, page]) => page.sport === sport && page.position === 'Overall' && page.scoring === 'Roto/Categories')
    .map(([url, page]) => {
      const match = current && [...pages].find(([, candidate]) => candidate.sport === sport && candidate.group === page.group && candidate.position === current.position && candidate.scoring === current.scoring);
      return [match?.[0] ?? url, page.group];
    });
}

export function scoringLinks(page) {
  return [...pages].filter(([, candidate]) => candidate.sport === page.sport && candidate.group === page.group && candidate.position === page.position)
    .map(([url, candidate]) => [url, candidate.scoring]);
}
export function positionLinks(page) {
  if (page.sport && page.sport !== 'NFL') return [...pages].filter(([, candidate]) => candidate.sport === page.sport && candidate.group === page.group && candidate.scoring === page.scoring)
    .map(([url, candidate]) => [url, candidate.position]);
  return weeklyPositions.map(position => {
    const prefix = pprPositions.has(position) ? scoringFormats.find(([name]) => name === page.scoring)[1] : '';
    return [root + prefix + position.toLowerCase() + '.php', position];
  });
}
