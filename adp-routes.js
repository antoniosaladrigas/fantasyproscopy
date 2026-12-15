export const adpSports = ['NFL','MLB','NBA','NHL'];
const pages = new Map();
const positions = {
  NFL: ['Overall','QB','RB','WR','TE','K','DST'],
  MLB: ['Overall','Hitters','Pitchers','1B','2B','3B','SS','C','OF','SP','RP','DH'],
  NBA: ['Overall','PG','SG','SF','PF','G','F','C'],
  NHL: ['Overall','C','LW','RW','D','G'],
};
const formats = [['Standard',''],['PPR','ppr-'],['Half PPR','half-point-ppr-']];
for (const sport of adpSports) {
  for (const position of positions[sport]) {
    for (const [scoring, prefix] of sport === 'NFL' ? formats : [['Consensus','']]) {
      if (prefix && ['QB','K','DST'].includes(position)) continue;
      pages.set(`/${sport.toLowerCase()}/adp/${prefix}${position.toLowerCase()}.php`, { sport, position, scoring });
    }
  }
}
for (const [slug, position, scoring] of [['best-ball-overall','Best Ball','Best Ball'],['rookies','Rookies','Standard'],['half-point-ppr-superflex','Superflex','Half PPR']]) {
  pages.set('/nfl/adp/' + slug + '.php', { sport: 'NFL', position, scoring });
}
export const getAdpPage = path => pages.get(path);
export const adpHome = sport => `/${sport.toLowerCase()}/adp/overall.php`;
export const adpSportLinks = () => adpSports.map(sport => [adpHome(sport), sport]);
export function adpScoringLinks(page) {
  return [...pages].filter(([, candidate]) => candidate.sport === page.sport && candidate.position === page.position)
    .map(([url, candidate]) => [url, candidate.scoring]);
}
export function adpPositionLinks(page) {
  const options = positions[page.sport].map(position => {
    const candidates = [...pages].filter(([, candidate]) => candidate.sport === page.sport && candidate.position === position);
    const [url] = candidates.find(([, candidate]) => candidate.scoring === page.scoring) ?? candidates[0];
    return [url, position];
  });
  if (page.sport === 'NFL') {
    if (page.scoring === 'Half PPR') options.push(['/nfl/adp/half-point-ppr-superflex.php','Superflex']);
    options.push(['/nfl/adp/best-ball-overall.php','Best Ball'],['/nfl/adp/rookies.php','Rookies']);
  }
  return options;
}
