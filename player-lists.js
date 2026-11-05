import { buildOwnership, playerKey } from './lineup-advice.js';
import { loadConnectedLeagueSnapshot, readConnectedLeague } from './league-sync.js';
import { getRankingPage, groupLinks, scoringLinks, positionLinks } from './ranking-routes.js';

const base='/nfl/myplaybook/';
export const getPlayerListType=path=>path===base+'available-players.php'?'available':path===base+'taken-players.php'?'taken':null;
const positions=['QB','RB','WR','TE','K','DST'];
const names={QB:'Quarterbacks',RB:'Running Backs',WR:'Wide Receivers',TE:'Tight Ends',K:'Kickers',DST:'Defense & Special Teams'};
const limits={QB:5,RB:10,WR:10,TE:5,K:5,DST:5};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=(value,decimals=1)=>value!=null&&String(value).trim()!==''&&Number.isFinite(Number(value))?Number(value).toLocaleString('en-US',{maximumFractionDigits:decimals,minimumFractionDigits:decimals}):'—';
export function selectPlayerList(players,{type,position='All',showMine=false,ownership}) {
  return players.filter(p=>(position==='All'||p.position===position)&&((showMine&&ownership(p)==='mine')||ownership(p)===(type==='taken'?'rostered':'available')))
    .toSorted((a,b)=>a.rank-b.rank);
}
export function rosterOwners(snapshot) {
  const owners=new Map();
  for(const roster of snapshot.rosters){
    const user=snapshot.users.find(user=>user.id===roster.ownerId);
    const name=user?.teamName||user?.displayName||'Team '+roster.id;
    for(const id of new Set([...roster.playerIds,...roster.reserveIds,...roster.taxiIds])){
      const key=playerKey(snapshot.players[id]??(/^[A-Z]{2,3}$/.test(id)?{id,position:'DST'}:{}));
      if(key)owners.set(key,{id,name,rosterId:roster.id});
    }
  }
  return owners;
}
export function hostPlayersLink(connection){
  if(!/^\d{1,25}$/.test(connection?.leagueId))return null;
  if(connection.provider==='espn')return 'https://fantasy.espn.com/football/players/add?'+new URLSearchParams({leagueId:connection.leagueId});
  if(connection.provider==='sleeper')return 'https://sleeper.com/leagues/'+connection.leagueId;
  return null;
}
export function renderPlayerList(type){
  return `<section class="page player-list-page" data-player-list="${type}"><h1 class="sr-only">Top ${type==='taken'?'Taken':'Available'} Players</h1>
    <nav class="player-list-positions" aria-label="Player position">${['All',...positions].map(p=>`<button data-list-position="${p}" aria-pressed="${p==='All'}">${p==='All'?'All Positions':p}</button>`).join('')}</nav>
    <div class="player-list-controls"><nav class="player-list-views" aria-label="Player list view">${['Overview','Projections','Statistics','Schedule'].map(v=>`<button data-list-view="${v.toLowerCase()}" aria-pressed="${v==='Overview'}">${v}</button>`).join('')}</nav><select id="player-list-period" aria-label="Change the overview range"><option value="weekly">This Week</option><option value="pre">Preseason</option><option value="ros" selected>Rest of Season</option></select><label><input id="player-list-mine" type="checkbox"> Show My Players</label></div>
    <p id="player-list-status" role="status">Loading your league…</p><div id="player-list-tables"></div><p id="player-list-note" class="player-list-note"></p>
    <p class="player-list-source"><a href="https://www.fantasypros.com${base+type}-players.php">Rankings and research from FantasyPros</a></p></section>`;
}
async function json(path,params){const response=await fetch(path+'?'+new URLSearchParams(params),{signal:AbortSignal.timeout(22000)});if(!response.ok)throw Error('Live research unavailable');return response.json();}
const periods={ros:'Rest of Season',pre:'Draft'};
function overallPath(period,scoring){const path=groupLinks().find(([,name])=>name===periods[period])?.[0];return scoringLinks(getRankingPage(path)).find(([,name])=>name===scoring)?.[0];}
const skillKeys=['rush_att','rush_yds','rush_tds','fumbles','rec_rec','rec_att','rec_yds','rec_tds','rost'];
const compactKeys={QB:['pass_yds','pass_tds','pass_ints','rush_att','rush_yds','rush_tds','fumbles','rost'],RB:skillKeys,WR:skillKeys,TE:skillKeys};
const statLabel=key=>({pass_yds:'Pass Yds',pass_tds:'Pass TD',pass_ints:'INT',rush_att:'Rush Att',rush_yds:'Rush Yds',rush_tds:'Rush TD',rec_att:'Rec',rec_rec:'Rec',rec_yds:'Rec Yds',rec_tds:'Rec TD',fumbles:'FUM',rost:'Rost %',fpts:'Fan Pts'}[key]);

export async function bindPlayerList(type){
  const root=document.querySelector('[data-player-list]'),status=root.querySelector('#player-list-status'),tables=root.querySelector('#player-list-tables'),note=root.querySelector('#player-list-note'),range=root.querySelector('#player-list-period');
  const connection=readConnectedLeague();
  if(!connection){status.innerHTML='<a href="/myleagues/league-sync/">Sync a league</a> to see which players are available and who owns each rostered player.';return;}
  const state={type,position:'All',showMine:false,view:'overview',period:'ros'},cache=new Map();let request=0;
  function get(path,params){const key=path+'?'+new URLSearchParams(params);if(!cache.has(key))cache.set(key,json(path,params).catch(e=>{cache.delete(key);throw e;}));return cache.get(key);}
  try{
    const snapshot=await loadConnectedLeagueSnapshot(connection),ownership=buildOwnership(snapshot,connection.userId),owners=rosterOwners(snapshot);
    const mine=snapshot.rosters.find(r=>r.ownerId===connection.userId||r.coOwnerIds.includes(connection.userId));
    if(!mine)throw Error('Your team was not found. Sync your league again.');
    const teamName=snapshot.users.find(u=>u.id===mine.ownerId)?.teamName||'My Team';
    const leagueTitle=document.querySelector('.league-select strong'),leagueSubtitle=document.querySelector('.league-select small'),teamOption=document.querySelector('.team-picker option');
    if(leagueTitle)leagueTitle.textContent=snapshot.league.name;if(leagueSubtitle)leagueSubtitle.textContent=teamName;if(teamOption)teamOption.textContent=teamName;
    const scoring=new Map([[0,'Standard'],[.5,'Half PPR'],[1,'PPR']]).get(snapshot.league.scoringSettings.rec??0);
    if(!scoring)throw Error('Player research is unavailable for this reception scoring format.');
    const format={'Standard':'STD','Half PPR':'HALF',PPR:'PPR'}[scoring];
    const currentWeek=Number(snapshot.week),season=String(snapshot.league.season);
    range.options[0].textContent='Week '+currentWeek;range.options[1].textContent=season+' Preseason';
    async function rankings(path,weekly=false){const data=await get('/api/rankings',{path});if(String(data.year)!==season||(weekly&&Number(data.week)!==currentWeek))throw Error('Current rankings do not match your league season and week.');return data.players;}
    let weekly=null;
    async function weeklyRanks(){if(!weekly)weekly=Promise.all(positionLinks({scoring}).filter(([,p])=>positions.includes(p)).map(([path])=>rankings(path,true))).then(lists=>lists.flat()).catch(e=>{weekly=null;throw e;});return weekly;}
    function bio(player){return `<div class="player-list-bio"><img src="https://images.fantasypros.com/images/players/nfl/${encodeURIComponent(player.id)}/headshot/250x250.png" alt="" loading="lazy"><span><a href="${player.filename?'https://www.fantasypros.com/nfl/players/'+player.filename:base+'are-they-playing.php'}">${esc(player.name)}</a><small>(${esc(player.team)}${state.view==='overview'?(player.bye?' - BYE: '+player.bye:''):' - '+esc(player.position)})</small></span></div>`;}
    function actionCells(player){
      const own=ownership(player)==='mine',owner=owners.get(playerKey(player));
      if(type==='taken')return `<td class="player-list-owner">${esc(owner?.name||'—')}</td><td>${!own&&owner?`<a class="player-list-action" href="${base}trade-analyzer.php?${new URLSearchParams({target:owner.id})}" aria-label="Trade for ${esc(player.name)}">⇄</a>`:'—'}</td>`;
      const host=hostPlayersLink(connection);
      return `<td><button class="player-list-action" data-list-analyze="${esc(player.id)}" aria-label="Analyze ${esc(player.name)}">▥</button></td><td>${!own&&host?`<a class="player-list-action" href="${esc(host)}" target="_blank" rel="noopener noreferrer" title="Open ${connection.provider==='espn'?'ESPN Add Players':'Sleeper league'} to add ${esc(player.name)}" aria-label="Add ${esc(player.name)} on ${connection.provider==='espn'?'ESPN':'Sleeper'}">＋</a>`:'—'}</td>`;
    }
    const opponent=player=>`${esc(player.opponent||(player.bye===currentWeek?'BYE':'—'))}${player.kickoff?`<small>${esc(new Date(player.kickoff*1000).toLocaleString('en-US',{timeZone:'America/New_York',weekday:'short',hour:'numeric',minute:'2-digit'}))} ET</small>`:''}`;
    const stars=value=>value?`<span class="player-list-stars" aria-label="${value} out of 5 stars">${'★'.repeat(value)}<span>${'★'.repeat(5-value)}</span></span>`:'—';
    let shown=new Map();
    async function draw(){
      const current=++request,view=state.view,period=['statistics','schedule'].includes(view)?'weekly':state.period;
      tables.replaceChildren();delete tables.dataset.view;delete status.dataset.ready;status.textContent='Loading live '+view+'…';note.textContent='';
      range.hidden=['statistics','schedule'].includes(view);range.querySelector('[value="ros"]').disabled=view==='projections';
      root.querySelectorAll('[data-list-position]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.listPosition===state.position)));
      root.querySelectorAll('[data-list-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.listView===view)));
      try{
        const weekPlayers=await weeklyRanks();
        const supplemental=new Map(weekPlayers.map(p=>[playerKey(p),p]));
        const ranked=period==='weekly'?weekPlayers:await rankings(overallPath(period,scoring));
        const players=ranked.map(p=>({...supplemental.get(playerKey(p)),...p,...(period==='weekly'?{}:{opponent:supplemental.get(playerKey(p))?.opponent,kickoff:supplemental.get(playerKey(p))?.kickoff,matchupStars:supplemental.get(playerKey(p))?.matchupStars})}));
        const selected=selectPlayerList(players,{...state,ownership}),active=state.position==='All'?positions:[state.position];
        const reports=new Map();
        if(['statistics','projections','schedule'].includes(view)){
          const results=await Promise.allSettled(active.map(async position=>{
            const data=view==='statistics'?await get('/api/stats',{position,year:season,scoring:format}):view==='schedule'?await get('/api/matchup-calendar',{position}):await get('/api/projections',{position,period:period==='pre'?'draft':'weekly',scoring:format});
            const reportYear=view==='projections'?data.subtitle?.match(/\b(20\d{2})\b/)?.[1]:data.year;
            if(String(reportYear)!==season)throw Error('Research season does not match');return [position,data];
          }));
          for(const result of results)if(result.status==='fulfilled')reports.set(...result.value);
        }
        if(current!==request)return;
        shown=new Map(selected.map(p=>[String(p.id),p]));let count=0;
        for(const position of active){
          const rows=selected.filter(p=>p.position===position).slice(0,state.position==='All'?limits[position]:Infinity);if(!rows.length)continue;count+=rows.length;
          const report=reports.get(position),reportRows=new Map((report?.rows??[]).map(row=>[row.id?String(row.id):playerKey({...row,position}),row]));
          const dataFields=(report?.fields??[]).filter(f=>!['player','fpts','fptsg','games'].includes(f.key));
          const fields=view==='statistics'||view==='projections'?(compactKeys[position]?compactKeys[position].map(key=>dataFields.find(f=>f.key===key)).filter(f=>f&&(f.key!=='rec_att'||!dataFields.some(candidate=>candidate.key==='rec_rec'))):dataFields):[];
          const groups=[];
          for(const field of fields){const label=field.key.startsWith('pass_')?'Passing':field.key.startsWith('rush_')||field.key==='fumbles'?'Rushing':field.key.startsWith('rec_')?'Receiving':'';if(groups.at(-1)?.label===label)groups.at(-1).span++;else groups.push({label,span:1});}
          const groupHeader=['statistics','projections'].includes(view)?`<tr class="player-list-stat-groups"><th colspan="6">Players</th>${groups.map(g=>`<th colspan="${g.span}">${g.label}</th>`).join('')}</tr>`:'';
          const weeks=Array.from({length:Math.max(0,19-currentWeek)},(_,i)=>currentWeek+i);
          const actionHeaders=type==='taken'?'<th>Team</th><th>Trade</th>':'<th>Analyze</th><th>Add</th>';
          const tailHeaders=view==='overview'?'<th>Opponent</th><th>Matchup</th><th class="player-list-notes">News / Notes</th>':view==='schedule'?weeks.map(w=>`<th>Week ${w}</th>`).join(''):`<th>Opp</th><th>Fan Pts</th>${fields.map(f=>`<th title="${esc(f.key)}">${esc(statLabel(f.key)||f.label)}</th>`).join('')}`;
          const body=rows.map(player=>{
            const row=reportRows.get(String(player.id))??reportRows.get(playerKey(player));
            const stats=row?.stats && !Array.isArray(row.stats)?row.stats:Object.fromEntries((report?.fields??[]).slice(1).map((f,i)=>[f.key,row?.stats?.[i]??null]));
            let tail='';
            if(view==='overview')tail=`<td>${opponent(player)}</td><td>${stars(player.matchupStars)}</td><td class="player-list-notes">${player.filename&&['QB','RB','WR','TE'].includes(position)?`<button data-list-news="${esc(player.filename.slice(0,-4))}" data-player-name="${esc(player.name)}">Latest News</button>`:'—'}</td>`;
            else if(view==='schedule')tail=weeks.map(w=>{const game=row?.games?.[w-1];return `<td class="player-list-game"><span>${esc(game?.opponent||'—')}</span>${game?.stars?`<small>${stars(game.stars)}</small>`:''}</td>`;}).join('');
            else tail=`<td>${opponent(player)}</td><td class="player-list-points">${number(stats?.fpts??(view==='projections'&&period==='weekly'?supplemental.get(playerKey(player))?.projectedPoints:null))}</td>${fields.map(f=>`<td>${number(stats?.[f.key],f.decimals)}</td>`).join('')}`;
            const rank=String(player.positionRank??'').replace(/^[A-Z]+/,'')||String(player.rank);
            return `<tr class="${ownership(player)==='mine'?'player-list-owned':''}" data-list-player="${esc(player.id)}"><td>${esc(rank)}</td><td>${bio(player)}</td>${actionCells(player)}${tail}</tr>`;
          }).join('');
          tables.insertAdjacentHTML('beforeend',`<section class="player-list-group"><h2>Top ${names[position]}</h2><div class="player-list-table-wrap"><table aria-label="Top ${names[position]}"><thead>${groupHeader}<tr><th>ECR</th><th>Player</th>${actionHeaders}${tailHeaders}</tr></thead><tbody>${body}</tbody></table></div>${view!=='overview'&&!report?'<p role="status">This position’s '+view+' report is temporarily unavailable.</p>':''}</section>`);
        }
        tables.dataset.view=view;
        status.dataset.ready='true';
        status.textContent=count?`${count} players · ${teamName} · ${scoring}`:'No ranked players match this view.';
        note.textContent=view==='projections'?'Detailed projections use the public report preview. Missing detail is shown as —. Weekly points also use published FantasyPros projections. League scoring bonuses are not included.':view==='statistics'?'Season statistics use the selected reception scoring format. League scoring bonuses are not included.':view==='schedule'?'Matchup stars are the FantasyPros schedule ratings.':'ECR is the FantasyPros position consensus rank. Add opens your league host; complete any roster change there.';
      }catch(error){if(current===request)status.textContent=error.message||'Live player research is temporarily unavailable.';}
    }
    root.addEventListener('click',async event=>{
      const pos=event.target.closest('[data-list-position]'),view=event.target.closest('[data-list-view]');
      if(pos){state.position=pos.dataset.listPosition;draw();return;}
      if(view){state.view=view.dataset.listView;if(state.view==='projections'&&state.period==='ros'){state.period='weekly';range.value='weekly';}draw();return;}
      const analyze=event.target.closest('[data-list-analyze]');
      if(analyze){const player=shown.get(analyze.dataset.listAnalyze);if(!player)return;const ranks=await get('/api/rankings',{path:overallPath('ros',scoring)}).catch(()=>null);if(String(ranks?.year)!==season)return openDialog('Player Comparison','Rest-of-season rankings are unavailable.');const ranked=new Map(ranks.players.map(p=>[playerKey(p),p]));const add=ranked.get(playerKey(player));const bench=mine.benchIds.map(id=>ranked.get(playerKey(snapshot.players[id]??{}))).filter(p=>p&&p.position===player.position).sort((a,b)=>a.rank-b.rank);openDialog('Analyze '+player.name,`<p>Rest-of-season consensus comparison · ${esc(scoring)}</p><p>${esc(player.name)}: ${add?'Overall '+add.rank:'Unranked'}</p><h3>Your bench at ${esc(player.position)}</h3>${bench.length?'<ul>'+bench.map(p=>`<li>${esc(p.name)} · Overall ${p.rank}</li>`).join('')+'</ul>':'<p>No ranked bench players at this position.</p>'}<p>This read-only rank comparison does not submit a waiver claim.</p>`);return;}
      const news=event.target.closest('[data-list-news]');if(news){openDialog(news.dataset.playerName+' News','<p role="status">Loading headlines…</p>');try{const data=await get('/api/playing',{slug:news.dataset.listNews});const body=document.querySelector('#player-list-dialog .player-list-dialog-body');if(body)body.innerHTML=(data.headlines.length?data.headlines.map(n=>`<h3>${esc(n.title)}</h3>`).join(''):'<p>No recent public headlines.</p>')+`<a href="https://www.fantasypros.com/nfl/news/${news.dataset.listNews}.php">Read news on FantasyPros</a>`;}catch{const body=document.querySelector('#player-list-dialog .player-list-dialog-body');if(body)body.textContent='Headlines are temporarily unavailable.';}}
    });
    root.querySelector('#player-list-mine').addEventListener('change',event=>{state.showMine=event.target.checked;draw();});
    range.addEventListener('change',()=>{state.period=range.value;draw();});
    await draw();
  }catch(error){status.textContent=error.message||'Your league is temporarily unavailable.';}
}
function openDialog(title,html){
  document.querySelector('#player-list-dialog')?.remove();const dialog=document.createElement('dialog');dialog.id='player-list-dialog';dialog.className='player-list-dialog';dialog.innerHTML=`<header><h2>${esc(title)}</h2><button aria-label="Close player details">×</button></header><div class="player-list-dialog-body">${html}</div>`;document.body.append(dialog);dialog.querySelector('button').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();
}
