import { safeParseUrl } from './url-utils.js';
import { bindTradeAnalyzer, renderTradeAnalyzer } from './trade.js';
import { bindWaiverCentral, renderWaiverCentral } from './waiver.js';
import { loadLineupAdvice } from './lineup-advice.js';

const connectionKey='fp-connected-league-v1';
const syncPath='/myleagues/league-sync/';
const playbook='/nfl/myplaybook/';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const format=value=>Number.isFinite(value)?value.toLocaleString('en-US',{maximumFractionDigits:2}):'—';
export function readConnectedLeague(){
 try{const saved=JSON.parse(localStorage.getItem(connectionKey));return ['sleeper','espn'].includes(saved?.provider)&&/^\d{1,25}$/.test(saved.leagueId)&&/^\d{1,25}$/.test(saved.userId)&&(saved.provider!=='espn'||/^20\d{2}$/.test(saved.season))?saved:null;}catch{return null;}
}
// ESPN private leagues: the member's espn_s2 and SWID cookies, kept only in this browser.
const espnAuthKey='fp-espn-auth-v1';
function readEspnAuth(){try{const a=JSON.parse(localStorage.getItem(espnAuthKey));return a?.espnS2&&a?.swid?a:null;}catch{return null;}}
export function leagueHeaders(connection){const auth=connection?.provider==='espn'&&readEspnAuth();return auth?{'X-Espn-S2':auth.espnS2,'X-Espn-Swid':auth.swid}:{};}
async function getJson(path,params={},headers={}){
 const query=new URLSearchParams(params),r=await fetch(path+(query.size?'?'+query:''),{headers,signal:AbortSignal.timeout(25000)});
 const data=await r.json();if(!r.ok)throw Error(data.error||'Unable to load your league.');return data;
}
export function loadConnectedLeagueSnapshot(connection, week) {
 const params={league_id:connection.leagueId,...(connection.provider==='espn'?{season:connection.season}:{}),...(week?{week}:{})};
 return getJson('/api/leagues/'+connection.provider+'/snapshot',params,leagueHeaders(connection));
}
const states=['Sport','Site','Sync'];
function steps(active){return `<nav class="sync-progress" aria-label="League sync steps">${states.map((name,i)=>`<button data-sync-step="${i}" aria-label="${name} step${i===active?', current step':i<active?', completed':''}" ${i>=active?'disabled':''} class="${i===active?'current':i<active?'completed':''}"></button>`).join('')}</nav>`;}
function screen(state){
 const s=state.step;
 if(s===0)return `${steps(0)}<h1>Choose a sport to begin</h1><p>Once you select a sport, you can select your league host to sync</p><div class="sync-sports">${[['Football','🏈'],['Baseball','⚾'],['Basketball','🏀']].map(([name,emoji],i)=>`<button data-sync-sport="${name}" aria-label="Select ${name} to begin sync" ${i===0?'':'disabled title="League sync is not available for this sport yet"'}><strong>${name}</strong><span aria-hidden="true">${emoji}</span></button>`).join('')}</div>`;
 if(s===1)return `${steps(1)}<h1>Select a Site</h1><p>Takes less than a minute to sync</p><div class="sync-hosts">${['Yahoo','ESPN','Sleeper','CBS','Other'].map(name=>`<button data-sync-provider="${name}" aria-label="${name} to sync your leagues" ${['Sleeper','ESPN'].includes(name)?'':'disabled title="League sync is not available for this host yet"'}>${name}</button>`).join('')}</div>`;
 if(state.provider==='ESPN'&&!state.connected)return espnScreen(state);
 if(state.connected)return `${steps(2)}<h1>Your league is ready</h1><p>${esc(state.connected.name)}</p><div class="sleeper-badge">${state.connected.provider==='espn'?'ESPN':'Sleeper'}</div><div class="sync-finish"><a class="primary" href="${playbook}my-team.php">View My Team</a><a href="${playbook}">Go to Team Hub</a></div>`;
 if(state.account)return `${steps(2)}<h1>Select a league</h1><p>${esc(state.account.user.displayName||state.account.user.username)} · ${esc(state.account.season)}</p><div class="sync-leagues">${state.account.leagues.length?state.account.leagues.map(l=>`<button data-sync-league="${esc(l.id)}" ${state.busy?'disabled':''}><strong>${esc(l.name)}</strong><small>${esc(l.season)} · ${l.teamCount??'—'} teams</small></button>`).join(''):'<p>No leagues were found for this season.</p>'}<button data-sync-different ${state.busy?'disabled':''}>Use a different username or season</button></div><p class="sync-feedback" role="status">${state.busy?'Syncing your league…':esc(state.error)}</p>`;
 return `${steps(2)}<h1>Connect with Sleeper</h1><p>Please enter your Sleeper username</p><div class="sleeper-badge">Sleeper</div><form class="sleeper-form"><label class="sr-only" for="sleeper-username">Username</label><input id="sleeper-username" name="username" placeholder="Username" maxlength="30" autocomplete="off" required value="${esc(state.username)}" ${state.busy?'disabled':''}>${state.chooseSeason?`<label for="sleeper-season">Season</label><input id="sleeper-season" name="season" inputmode="numeric" placeholder="Season" pattern="20[0-9]{2}" maxlength="4" value="${esc(state.season)}" ${state.busy?'disabled':''}>`:''}<button class="primary" type="submit" ${state.busy||!state.username.trim()?'disabled':''}>${state.busy?'Connecting…':'Continue'}</button><p>(The email address associated with your Sleeper account will not work)</p><p class="sync-feedback" role="status">${esc(state.error)}</p></form>`;
}
export function renderLeagueConnect(){return `<section id="league-sync" class="league-sync">${screen({step:0,username:''})}</section>`;}
export function parseEspnLeagueInput(value) {
 const input=value.trim();
 if(/^\d{1,15}$/.test(input)&&Number(input)>0)return String(Number(input));
 const url=safeParseUrl(input);
 const leagueId=url?.searchParams.get('leagueId');
 if(url?.protocol==='https:'&&['fantasy.espn.com','www.espn.com'].includes(url.hostname)&&/^\d{1,15}$/.test(leagueId)&&Number(leagueId)>0)return String(Number(leagueId));
 throw new Error('Enter a numeric ESPN league ID or its shared league URL.');
}
function espnScreen(state) {
 if(state.espnSnapshot){
  const snapshot=state.espnSnapshot;
  return `${steps(2)}<h1>Select your team</h1><p>${esc(snapshot.league.name)} · ${esc(snapshot.league.season)}</p>
   <div class="sync-leagues">${snapshot.rosters.map(roster=>`<button data-espn-team="${roster.id}"><strong>${esc(rosterName(snapshot,roster))}</strong></button>`).join('')}</div>
   <button data-espn-back>Use another league</button>`;
 }
 const field=(id,name,label,value,extra='')=>`<label for="${id}">${label}</label><input id="${id}" name="${name}" value="${esc(value)}" ${state.busy?'disabled':''} ${extra}>`;
 return `${steps(2)}<h1>Connect with ESPN</h1><p>Enter your league, then select your team. Works with public and private leagues.</p>
  <div class="sleeper-badge">ESPN</div><form class="sleeper-form espn-form">
   ${field('espn-league','espnLeague','League URL or ID',state.espnLeague,'required maxlength="300" autocomplete="off" placeholder="fantasy.espn.com/football/league?leagueId=…"')}
   ${field('espn-season','espnSeason','Season',state.espnSeason,'inputmode="numeric" pattern="20[0-9]{2}" maxlength="4" required')}
   <details class="espn-private" ${state.espnPrivate?'open':''}>
    <summary>Private league? Add your ESPN sign-in</summary>
    <p>ESPN doesn't offer sign-in for other apps, so private leagues use the two sign-in values ESPN saves in your browser.</p>
    <ol>
     <li>On a computer, sign in at <a href="https://fantasy.espn.com/" target="_blank" rel="noopener">fantasy.espn.com</a>.</li>
     <li>Open developer tools (F12, or ⌥⌘I on Mac) → <strong>Application</strong> (Chrome/Edge) or <strong>Storage</strong> (Safari/Firefox) → <strong>Cookies</strong> → fantasy.espn.com.</li>
     <li>Copy the values of <code>espn_s2</code> and <code>SWID</code> below.</li>
    </ol>
    ${field('espn-s2','espnS2','espn_s2',state.espnS2,'type="password" autocomplete="off" spellcheck="false" maxlength="2000"')}
    ${field('espn-swid','espnSwid','SWID',state.espnSwid,'type="password" autocomplete="off" spellcheck="false" maxlength="40" placeholder="{XXXXXXXX-XXXX-…}"')}
    <small>Saved only in this browser and sent to ESPN solely to read your league. Treat them like a password.${readEspnAuth()?' <button type="button" class="link-button" data-espn-forget>Forget saved sign-in</button>':''}</small>
   </details>
   <button class="primary" type="submit" ${state.busy?'disabled':''}>${state.busy?'Connecting…':'Continue'}</button>
   <p class="sync-feedback" role="status">${esc(state.error)}</p>
  </form>`;
}
export function bindLeagueConnect(){
 const root=document.querySelector('#league-sync');if(!root)return;
 const savedEspn=readEspnAuth();
 const state={step:0,username:'',provider:'Sleeper',espnLeague:'',espnSeason:String(new Date().getFullYear()),espnS2:savedEspn?.espnS2||'',espnSwid:savedEspn?.swid||'',espnPrivate:!!savedEspn,espnSnapshot:null,season:'',account:null,busy:false,error:'',connected:null,chooseSeason:false};
 const draw=()=>{root.innerHTML=screen(state);};
 root.addEventListener('input',e=>{
  if(e.target.name==='espnLeague')state.espnLeague=e.target.value;
  if(e.target.name==='espnSeason')state.espnSeason=e.target.value;
  if(e.target.name==='espnS2')state.espnS2=e.target.value.trim();
  if(e.target.name==='espnSwid')state.espnSwid=e.target.value.trim();if(e.target.name==='username'){state.username=e.target.value;root.querySelector('button[type=submit]').disabled=!state.username.trim()||state.busy;}if(e.target.name==='season')state.season=e.target.value;});
 root.addEventListener('submit',async e=>{
  e.preventDefault();
  if(state.provider==='ESPN'){
   if(state.busy)return;
   state.busy=true;state.error='';draw();
   try{
    const leagueId=parseEspnLeagueInput(state.espnLeague);
    const auth=state.espnS2||state.espnSwid?{'X-Espn-S2':state.espnS2,'X-Espn-Swid':state.espnSwid}:{};
    state.espnSnapshot=await getJson('/api/leagues/espn/snapshot',{league_id:leagueId,season:state.espnSeason},auth);
   }catch(err){state.error=err.message||'Unable to load this ESPN league.';if(/private|sign-in/i.test(state.error))state.espnPrivate=true;}
   finally{state.busy=false;draw();}
   return;
  }
  if(state.busy||!state.username.trim())return;state.busy=true;state.error='';draw();
  try{state.account=await getJson('/api/leagues/sleeper/connect',{username:state.username.trim(),...(state.season?{season:state.season}:{})});}catch(err){state.error=err.message||'Unable to connect with Sleeper.';}finally{state.busy=false;draw();}
 });
 root.addEventListener('click',async e=>{
  const step=e.target.closest('[data-sync-step]');if(step&&!state.busy){state.step=Number(step.dataset.syncStep);state.error='';draw();return;}
  if(e.target.closest('[data-sync-sport="Football"]')){state.step=1;draw();return;}
  if(e.target.closest('[data-sync-provider="Sleeper"]')){state.step=2;state.provider='Sleeper';draw();return;}
  if(e.target.closest('[data-sync-provider="ESPN"]')){state.step=2;state.provider='ESPN';draw();return;}
  const espnTeam=e.target.closest('[data-espn-team]');
  if(espnTeam&&!state.busy&&state.espnSnapshot){
   const snapshot=state.espnSnapshot,roster=snapshot.rosters.find(team=>team.id===Number(espnTeam.dataset.espnTeam));
   if(!roster)return;
   const connection={provider:'espn',leagueId:snapshot.league.id,userId:roster.ownerId,season:snapshot.league.season,name:snapshot.league.name};
   localStorage.setItem(connectionKey,JSON.stringify(connection));
   if(state.espnS2&&state.espnSwid)localStorage.setItem(espnAuthKey,JSON.stringify({espnS2:state.espnS2,swid:state.espnSwid}));else localStorage.removeItem(espnAuthKey);
   state.connected=connection;draw();return;
  }
  if(e.target.closest('[data-espn-forget]')){localStorage.removeItem(espnAuthKey);state.espnS2='';state.espnSwid='';draw();return;}
  if(e.target.closest('[data-espn-back]')&&!state.busy){state.espnSnapshot=null;draw();return;}
  if(e.target.closest('[data-sync-different]')&&!state.busy){state.account=null;state.chooseSeason=true;state.error='';draw();return;}
  const button=e.target.closest('[data-sync-league]');if(!button||state.busy)return;
  const league=state.account?.leagues.find(l=>l.id===button.dataset.syncLeague);if(!league)return;
  state.busy=true;state.error='';draw();
  try{
   const snapshot=await getJson('/api/leagues/sleeper/snapshot',{league_id:league.id});
   if(!snapshot.rosters.some(r=>r.ownerId===state.account.user.id||r.coOwnerIds.includes(state.account.user.id)))throw Error('No roster was found for this username in the selected league.');
   const connection={provider:'sleeper',leagueId:league.id,userId:state.account.user.id,season:league.season,name:league.name};
   localStorage.setItem(connectionKey,JSON.stringify(connection));state.connected=connection;
  }catch(err){state.error=err.message||'Unable to sync this league.';}finally{state.busy=false;draw();}
 });
}
export function renderLeagueView(kind){
 const title=({team:'My Team',dashboard:'Team Hub',start:'Start/Sit Assistant',waiver:'Waiver Central',matchup:'Matchup',trade:'Trade Analyzer'})[kind]||'Team Hub';
 return `<div class="page live-league" data-league-view="${kind}"><header class="page-header"><h1>${title}</h1></header><div class="league-view-body">${readConnectedLeague()?'<p role="status">Loading your league…</p>':`<section class="card league-empty"><h2>Sync Your League</h2><p>Connect your league to see your team, matchup, and league tools.</p><a class="primary" href="${syncPath}">Sync Your League</a></section>`}</div></div>`;
}
function record(r){return r&&Number.isFinite(r.record.wins)&&Number.isFinite(r.record.losses)?`${r.record.wins}–${r.record.losses}${r.record.ties?'–'+r.record.ties:''}`:'—';}
function rosterName(snapshot,r){const owner=snapshot.users.find(u=>u.id===r?.ownerId);return owner?.teamName||owner?.displayName||`Team ${r?.id??''}`.trim();}
function teamTable(snapshot,title,ids,slots,points){return `<section class="table-panel league-roster"><h2>${title}</h2><table aria-label="${title}"><thead><tr><th>POS</th><th>PLAYER</th><th>TEAM</th><th>STATUS</th><th>WEEK ${snapshot.week??'—'} PTS</th></tr></thead><tbody>${ids.map((id,i)=>{const p=id?snapshot.players[id]:null;return `<tr><td>${esc(slots[i]||'BN')}</td><td>${esc(p?.name||id||'Empty')}</td><td>${esc(p?.team||'—')}</td><td>${esc(p?.injuryStatus||p?.status||'—')}</td><td>${format(points?.[id])}</td></tr>`;}).join('')||'<tr><td colspan="5">No players</td></tr>'}</tbody></table></section>`;}
function renderSnapshot(snapshot,connection,kind){
 const r=snapshot.rosters.find(r=>r.ownerId===connection.userId||r.coOwnerIds.includes(connection.userId));
 if(!r)return '<p role="status">No roster was found for this username.</p>';
 const matchup=snapshot.matchups.find(m=>m.teams.some(t=>t.rosterId===r.id));
 const own=matchup?.teams.find(t=>t.rosterId===r.id),other=matchup?.teams.find(t=>t.rosterId!==r.id),opponent=snapshot.rosters.find(t=>t.id===other?.rosterId);
 const header=`<header class="live-league-heading"><div><small>${snapshot.provider==='espn'?'ESPN':'Sleeper'} · ${esc(snapshot.league.season)}${snapshot.week?' · Week '+snapshot.week:''}</small><h2>${esc(snapshot.league.name)}</h2><p>${esc(rosterName(snapshot,r))}</p></div><button data-refresh-league>Refresh</button></header>`;
 const stats=`<div class="metrics live-metrics">${[['Record',record(r)],['Points For',format(r.pointsFor)],['Points Against',format(r.pointsAgainst)]].map(([name,val])=>`<section class="metric"><div><small>${name}</small><strong>${val}</strong></div></section>`).join('')}</div>`;
 const matchupCard=`<section class="card live-matchup"><div class="card-title"><h2>${snapshot.week?'Week '+snapshot.week+' Matchup':'Matchup'}</h2>${kind==='dashboard'?`<a href="${playbook}matchup.php">View Matchup</a>`:''}</div>${own?`<div class="live-scores"><div><strong>${esc(rosterName(snapshot,r))}</strong><b>${format(own.score)}</b><small>Actual points</small></div><span>VS</span><div><strong>${esc(opponent?rosterName(snapshot,opponent):'Bye')}</strong><b>${format(other?.score)}</b><small>Actual points</small></div></div>`:'<p>No matchup is available for this week.</p>'}</section>`;
 const starters=teamTable(snapshot,'Starters',r.starterIds,snapshot.league.rosterPositions.filter(p=>!['BN','IR','TAXI'].includes(p)),own?.playerPoints);
 const bench=teamTable(snapshot,'Bench',r.benchIds,[],own?.playerPoints);
 const weekPicker=`<label class="live-week">Week <select data-league-week aria-label="Matchup week">${!snapshot.week?'<option value="" selected>Choose a week</option>':''}${Array.from({length:18},(_,i)=>`<option value="${i+1}" ${snapshot.week===i+1?'selected':''}>${i+1}</option>`).join('')}</select></label>`;
 if(kind==='dashboard')return `${header}${stats}${matchupCard}<a class="primary live-team-link" href="${playbook}my-team.php">View My Team</a>`;
 if(kind==='trade')return header+renderTradeAnalyzer();
 if(kind==='waiver')return `${header}${renderWaiverCentral(snapshot.week)}`;
 return `${header}${kind==='matchup'?weekPicker+matchupCard:''}${kind==='start'?'<section class="card live-lineup-advice" data-lineup-advice><h2>Start/Sit Recommendations</h2><p role="status">Loading weekly projections…</p></section>':''}${starters}${bench}${r.reserveIds.length?teamTable(snapshot,'Reserve',r.reserveIds,[],own?.playerPoints):''}${r.taxiIds.length?teamTable(snapshot,'Taxi Squad',r.taxiIds,[],own?.playerPoints):''}`;
}
export function bindLeagueView(){
 const root=document.querySelector('[data-league-view]'),connection=readConnectedLeague();if(!root||!connection)return;
 const body=root.querySelector('.league-view-body'),kind=root.dataset.leagueView;let selectedWeek,request=0;
 async function load(){const current=++request;body.innerHTML='<p role="status">Loading your league…</p>';try{
  const snapshot=await loadConnectedLeagueSnapshot(connection,selectedWeek);if(current!==request)return;
  body.innerHTML=renderSnapshot(snapshot,connection,kind);
  const title=document.querySelector('.league-select strong'),team=document.querySelector('.league-select small'),option=document.querySelector('.team-picker option');
  const roster=snapshot.rosters.find(r=>r.ownerId===connection.userId||r.coOwnerIds.includes(connection.userId));
  if(title)title.textContent=snapshot.league.name;if(team)team.textContent=rosterName(snapshot,roster);if(option)option.textContent=rosterName(snapshot,roster);
  const trade=body.querySelector('[data-trade-analyzer]');
  if(trade&&roster)bindTradeAnalyzer(trade,snapshot,roster,team=>rosterName(snapshot,team));
  const waiver=body.querySelector('[data-live-waiver]');
  if(waiver&&roster)bindWaiverCentral(waiver,snapshot,connection.userId,roster);
  const advice=body.querySelector('[data-lineup-advice]');
  if(advice&&roster){
   try{
    const data=await loadLineupAdvice(snapshot,roster);
    if(current===request)advice.innerHTML=renderLineupAdvice(data);
   }catch{
    if(current===request)advice.querySelector('[role="status"]').textContent='Weekly projections are temporarily unavailable.';
   }
  }
 }catch(err){if(current===request)body.innerHTML=`<section class="card"><p role="status">${esc(err.message||'Unable to load your league.')}</p><button data-refresh-league>Try again</button></section>`;}}
 body.addEventListener('click',e=>{if(e.target.closest('[data-refresh-league]'))load();});
 body.addEventListener('change',e=>{if(e.target.matches('[data-league-week]')){selectedWeek=e.target.value;load();}});
 load();
}

function renderLineupAdvice({ scoring, pivots, partial, unavailable }) {
 const heading='<h2>Start/Sit Recommendations</h2>';
 if(unavailable)return heading+`<p role="status">${esc(unavailable)}</p>`;
 const note=`<p>published ${esc(scoring)} projections. Each suggestion compares one eligible bench player with your current starter. League scoring bonuses may differ.</p>`;
 const table=pivots.length?`<div class="rankings-table-wrap"><table aria-label="Projected lineup changes">
  <thead><tr><th scope="col">Slot</th><th scope="col">Start</th><th scope="col">Sit</th><th scope="col">Projected Gain</th></tr></thead>
  <tbody>${pivots.map(({slot,starter,alternative,current,projection})=>`<tr><td>${esc(slot)}</td><td><strong>${esc(alternative.name)}</strong> · ${format(projection.points)}</td><td>${esc(starter.name)} · ${format(current.points)}</td><td>+${format(projection.points-current.points)}</td></tr>`).join('')}</tbody></table></div>`:
 '<p role="status">No higher-projected eligible bench players found among the available projections.</p>';
 return heading+note+(partial?'<p>Some position projections are unavailable.</p>':'')+table;
}
