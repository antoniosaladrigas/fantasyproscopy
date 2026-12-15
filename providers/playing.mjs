const origin = 'https://www.fantasypros.com';
const listPath = '/nfl/myplaybook/are-they-playing.php';
const outStatuses = new Set(['out','ir','ir-r','suspended','pup','covid','opt-out']);
const extendedStatuses = new Set([...outStatuses].filter(status => status !== 'out'));
const practiceNames = { Full:'FP', Limited:'LP', Limit:'LP', DNP:'DNP', '--':'Healthy' };
const practiceDays = { Wednesday:['Sun','Mon','Tue'], Thursday:['Mon','Tue','Wed'], Friday:['Tue','Wed','Thu'], Saturday:['Tue','Wed','Thu'], Sunday:['Wed','Thu','Fri'], Monday:['Thu','Fri','Sat'] };
const text = value => typeof value === 'string' ? value : '';
const number = value => value != null && value !== '' && Number.isFinite(Number(value)) ? Number(value) : null;
const safeSlug = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,89}$/.test(value);
const title = value => text(value).replace(/\b[a-z]/g, letter => letter.toUpperCase());
const epoch = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? Date.parse(value.replace(' ','T') + 'Z') : NaN;

function property(html, key, fallback) {
  const match = html.match(new RegExp('^\\s*' + key + ': ([^\\r\\n]+),?\\s*$','m'));
  if (!match) return fallback;
  return JSON.parse(match[1].replace(/,$/,''));
}
function period(html) {
  const year = Number(html.match(/^\s*year: (\d{4}),?\s*$/m)?.[1]);
  const week = Number(html.match(/^\s*week: (\d{1,2}),?\s*$/m)?.[1]);
  if (!Number.isInteger(year) || year < 2015 || !Number.isInteger(week) || week < 0 || week > 22) throw Error('Unexpected availability season');
  return { year, week, effectiveWeek: week || 1 };
}
export function practiceReports(practices, game) {
  const time = epoch(game?.kick_off);
  const day = Number.isFinite(time) ? new Intl.DateTimeFormat('en-US',{weekday:'long',timeZone:'America/New_York'}).format(time) : null;
  return Array.from({length:3},(_,index) => {
    const report = practices?.[index];
    return { day: practiceDays[day]?.[index] ?? 'Pr' + (index + 1), submitted: Boolean(report?.submitted),
      status: report?.status == null ? null : practiceNames[report.status] ?? text(report.status) };
  });
}
function normalizePlayer(raw, game) {
  const info = raw.info ?? {};
  const slug = text(raw.fileName ?? info.filename).replace(/\.php$/,'');
  const status = text(raw.status).toLowerCase();
  const declaredOut = outStatuses.has(status) || raw.inactive === true;
  let probability = declaredOut ? 0 : number(raw.playChance);
  if (probability != null && (probability < 0 || probability > 1)) probability = null;
  const nonInjury = text(raw.injuryStandardized).includes('NIR');
  if (probability != null && !declaredOut && (probability === 1 || nonInjury)) probability = 0.99;
  if (!safeSlug(slug) || !text(raw.name) || !['QB','RB','WR','TE'].includes(raw.position)) return null;
  const practices = practiceReports(raw.practices,game);
  return {
    id: String(raw.id), slug, name: raw.name, shortName: text(info.short_name) || raw.name,
    position: raw.position, team: text(raw.teamId ?? info.team_id), status: text(raw.statusShort), statusLabel: title(raw.status),
    injury: title(raw.injury), probability, percentage: probability == null ? null : Math.floor(100 * probability),
    ir: status === 'ir', extended: extendedStatuses.has(status), nonInjury, practices,
    hasPractice: practices.some(practice => practice.submitted && practice.status),
    rank: number(raw.rankEcr) || 999, positionRank: number(raw.posRank),
    opponent: text(game?.opponent), location: text(game?.location).trim(), kickoff: Number.isFinite(epoch(game?.kick_off)) ? epoch(game.kick_off) : null,
  };
}
export function parsePlayingList(html, now = Date.now()) {
  const meta = period(html), raw = property(html,'injuredPlayers',null), matchups = property(html,'allMatchups',{});
  if (!Array.isArray(raw)) throw Error('Availability data unavailable');
  const players = raw.flatMap(player => {
    const normalized = normalizePlayer(player,matchups[player.teamId ?? player.info?.team_id]?.[meta.effectiveWeek]);
    return normalized && normalized.probability != null && (!normalized.extended || normalized.hasPractice) && normalized.kickoff != null && normalized.kickoff >= now ? [normalized] : [];
  }).sort((a,b) => a.rank - b.rank);
  return { year:meta.year, week:meta.week, players, fetchedAt:new Date().toISOString() };
}
export function parsePlayingDetail(html) {
  const meta = period(html), raw = property(html,'requestedPlayer',null);
  if (!raw?.info?.player_name) return null;
  const current = raw.injury?.current_status ?? {}, report = raw.injury?.injuries?.[meta.effectiveWeek];
  const game = raw.matchups?.[meta.effectiveWeek], team = raw.team_id ?? raw.info.team_id;
  const reports = raw.team_practice_reports?.[team] ?? {};
  const practicesFor = week => [1,2,3].map(index => ({submitted: reports[week]?.['practice_' + index + '_submitted'] === true || reports[week]?.['practice_' + index + '_submitted'] === '1',status:raw.injury?.injuries?.[week]?.['practice_' + index]}));
  const player = normalizePlayer({id:raw.id, info:raw.info, name:raw.info.player_name, teamId:team, position:raw.info.position_id,
    status:team==='FA'?'Free Agent':current.player_status ?? 'Active', statusShort:({questionable:'Q',doubtful:'D',out:'O',ir:'IR'})[text(current.player_status).toLowerCase()] ?? '',
    injury:current.player_injury || report?.injury || '', injuryStandardized:report?.injury ?? '', playChance:report?.probability,
    fileName:raw.info.filename, rankEcr:number(raw.ecr?.index) == null ? null : Number(raw.ecr.index) + 1,
    posRank:number(raw.ecr?.index) == null ? null : Number(raw.ecr.index) + 1, practices:practicesFor(meta.effectiveWeek),inactive:current.game_inactive === true},game);
  if (!player) return null;
  const history = Array.from({length:Math.min(5,meta.effectiveWeek)},(_,index) => {
    const week = meta.effectiveWeek - index, injury = raw.injury?.injuries?.[week], matchup = raw.matchups?.[week];
    return {week,practices:injury?practiceReports(practicesFor(week),matchup):[],bye:!matchup,injury:title(injury?.injury),
      status:injury?.played === true ? 'ACTIVE' : injury?.played === false ? 'INACTIVE' : text(injury?.player_status).toUpperCase() || (week === meta.effectiveWeek ? text(current.player_status).toUpperCase() : matchup ? 'ACTIVE' : '')};
  });
  const stars = number(raw.matchup_rating);
  return {year:meta.year,week:meta.week,player,history:team==='FA'?[]:history,updated:report?.updated ?? null,
    experts:number(raw.ecr?.num_experts),stars:stars == null ? null : Math.max(1,Math.min(5,Math.round(stars))),
    headlines:property(html,'playerNews',[]).slice(0,3).flatMap(news => typeof news.title === 'string' ? [{title:news.title.slice(0,250),publishedAt:number(news.published_timestamp)}] : []),
    adjacent:property(html,'adjacentPlayers',[]).slice(0,3).flatMap(other => {const slug=text(other.info?.filename).replace(/\.php$/,'');return safeSlug(slug) && other.info?.player_name ? [{name:other.info.player_name,slug}] : [];})};
}
export function createPlayingProvider(fetcher = fetch) {
  const cache = new Map();
  async function request(path, { host = origin, json = false } = {}) {
    const key=host+path;
    const cached = cache.get(key); if (cached?.until > Date.now()) return cached.pending;
    const pending = (async () => {
      const response = await fetcher(key,{headers:{accept:json?'application/json':'text/html'},redirect:'error',signal:AbortSignal.timeout(12000)});
      if (response.status === 404) return null;
      if (!response.ok || !response.headers.get('content-type')?.includes(json?'application/json':'text/html')) throw Error('Availability data unavailable');
      const chunks=[];let size=0;for await(const chunk of response.body){size+=chunk.byteLength;if(size>4*1024*1024)throw Error('Availability response too large');chunks.push(chunk);}
      const body=Buffer.concat(chunks,size).toString('utf8');return json?JSON.parse(body):body;
    })();
    if(cache.size>=64)cache.delete(cache.keys().next().value);cache.set(key,{until:Date.now()+120000,pending});
    try{return await pending;}catch(error){if(cache.get(key)?.pending===pending)cache.delete(key);throw error;}
  }
  return {async list(){const html=await request(listPath);return html?parsePlayingList(html):null;},
    async detail(slug){if(!safeSlug(slug))return null;const html=await request('/nfl/myplaybook/are-they-playing/'+slug);return html?parsePlayingDetail(html):null;},
    async search(query){
      if(typeof query!=='string'||! /^[\p{L}\p{N} .'’\-]{2,60}$/u.test(query))return null;
      const data=await request('/v2/ajax/players.php?'+new URLSearchParams({index:'nfl_players',sport:'nfl',q:query}),{host:'https://api.fantasypros.com',json:true});
      if(!Array.isArray(data?.results))throw Error('Player search unavailable');
      return {players:data.results.slice(0,20).flatMap(player=>{const slug=text(player.link).match(/^\/nfl\/players\/([a-z0-9-]+)\.php$/)?.[1];const position=text(player.eligibility).split(',')[0];
        return player.sport==='NFL'&&safeSlug(slug)&&text(player.name)&&['QB','RB','WR','TE'].includes(position)?[{id:String(player.player_id),name:player.name,shortName:text(player.short_name),team:text(player.team),position,slug}]:[];})};
    }};
}
