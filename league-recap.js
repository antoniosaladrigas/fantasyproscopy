import{readConnectedLeague}from'./league-sync.js';
import{derivePostGame,recentPlayerMoves}from'./post-game-analysis.js';
export const postGamePath='/nfl/myplaybook/post-game.php',transactionsPath='/nfl/myplaybook/league-transactions.php';
export const recapType=path=>path===postGamePath?'post-game':path===transactionsPath?'transactions':null;
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=value=>Number.isFinite(value)?value.toLocaleString('en-US',{maximumFractionDigits:2}):'—';
const percent=(value,decimals=1)=>Number.isFinite(value)?(value*100).toFixed(decimals)+'%':'—';
const record=value=>value?`${value.wins}-${value.losses}${value.ties?'-'+value.ties:''}`:'—';
const badge=(name,index=0)=>`<span class="recap-badge" style="--team-color:${['#35834f','#195c99','#7447a3','#a84161','#247c88','#d0841f'][index%6]}" aria-hidden="true">${esc(String(name).slice(0,1).toUpperCase())}</span>`;
export function renderLeagueRecap(kind){return `<link rel="stylesheet" href="/league-recap.css"><section class="league-recap ${kind==='transactions'?'recap-transactions':''}" data-recap-kind="${kind}">${kind==='post-game'?'<header><h1>The Post-Game</h1><p>Insights, analysis, and trash talk, just for your fantasy league</p></header>':'<h1 class="sr-only">Transactions</h1>'}<p id="recap-status" role="status">Loading your league…</p><div id="recap-body"></div></section>`;}

function awardText(a,season){
 const name=`<strong>${esc(a.team)}</strong>`,opponent=`<strong>${esc(a.opponent)}</strong>`,points=`<strong>${number(a.points??a.score)}pts</strong>`,week=season&&a.week?` in Week ${a.week}`:'';
 switch(a.type){
  case'high':return`${name} leads ${season?'the available season results':'this week'} with ${points}.`;
  case'low':return`${name} finished ${season?'the available weeks':'this week'} with ${points}, the lowest total in the league.`;
  case'big-win':return`${name} beat ${opponent} by <strong>${number(a.margin)}pts</strong>${week} (${number(a.winningScore)} to ${number(a.losingScore)}).`;
  case'close-loss':return`${name} missed a win against ${opponent} by just <strong>${number(a.margin)}pts</strong>.`;
  case'peak':return`${name} posted ${points}${week}, the highest weekly score in the available season results.`;
  case'trough':return`${name} scored ${points}${week}, the lowest weekly score in the available season results.`;
  case'streak':return`${name} has won their last <strong>${a.streak} completed matchups</strong>.`;
  case'lucky':return`${name} won their matchup despite a <strong>${record(a.record)}</strong> all-play record this week.`;
  case'unlucky':return`${name} scored ${points} and went <strong>${record(a.record)}</strong> in all-play, but lost their matchup.`;
  case'lucky-run':case'unlucky-run':return`${name} won <strong>${percent(a.actualRate)}</strong> of their matchups across the available weeks, compared with <strong>${percent(a.allPlayRate)}</strong> in all-play.`;
  default:return'';
 }
}

export async function bindLeagueRecap(kind){
 const root=document.querySelector('.league-recap'),body=root.querySelector('#recap-body'),status=root.querySelector('#recap-status'),connection=readConnectedLeague();
 if(!connection){status.innerHTML='<a href="/myleagues/league-sync/">Sync your league</a> to view '+(kind==='transactions'?'recent transactions.':'your post-game recap.');return;}
 const params={league_id:connection.leagueId,...(connection.provider==='espn'?{season:connection.season}:{})};
 async function get(resource,extra={}){const response=await fetch('/api/leagues/'+connection.provider+'/'+resource+'?'+new URLSearchParams({...params,...extra}),{signal:AbortSignal.timeout(60000)}),data=await response.json();if(!response.ok)throw Error(data.error||'Your league data is temporarily unavailable.');return data;}
 try{
  const data=await get('results'),own=data.teams.find(t=>connection.provider==='espn'?String(t.id)===connection.userId:t.userIds?.includes(connection.userId)),ownId=String(own?.id??'');
  const leagueTitle=document.querySelector('.league-select strong'),teamTitle=document.querySelector('.league-select small'),teamOption=document.querySelector('.team-picker option');if(leagueTitle)leagueTitle.textContent=data.league.name;if(teamTitle)teamTitle.textContent=own?.name??connection.name??'My Team';if(teamOption)teamOption.textContent=own?.name??'My Team';
  if(kind==='transactions'){
   const selectedWeek=data.currentWeek??data.completedThroughWeek;
   if(!Number.isInteger(selectedWeek)||selectedWeek<1){status.textContent='A current transaction week is unavailable for this league.';return;}
   const portal=connection.provider==='espn'?'https://fantasy.espn.com/football/recentactivity?'+new URLSearchParams({leagueId:connection.leagueId,seasonId:connection.season}):'https://sleeper.com/leagues/'+connection.leagueId;
   let moves;
   try{moves=recentPlayerMoves(await get('transactions',{week:selectedWeek}));}catch(error){body.innerHTML=`<div class="recap-transaction-box"><div class="recap-move-columns">${['Recently Added','Recently Dropped','Recently Traded'].map(title=>`<section><h2>${title}</h2><p class="recap-muted">Unavailable</p></section>`).join('')}</div><p>${esc(error.message)}</p><p><a href="${portal}" target="_blank" rel="noopener noreferrer">Go to your league page</a></p></div>`;status.textContent='';root.dataset.ready='true';root.dataset.restricted='true';return;}
   body.innerHTML=`<div class="recap-transaction-box"><div class="recap-move-columns">${[['added','Recently Added','＋'],['dropped','Recently Dropped','−'],['traded','Recently Traded','⇄']].map(([key,title,symbol])=>`<section><h2><span class="recap-move-${key}">${symbol}</span> ${title}</h2><ul>${moves[key].length?moves[key].map(p=>`<li><span class="recap-move-player" title="${esc(p.name)}${p.position?' · '+esc(p.position):''}${p.team?' · '+esc(p.team):''}">${esc(p.name)}</span>${p.position?`<small>, (${esc(p.position)}${p.team?', '+esc(p.team):''})</small>`:''}</li>`).join(''):'<li class="recap-muted">None</li>'}</ul></section>`).join('')}</div><p>Week ${selectedWeek} activity · <a href="${portal}" target="_blank" rel="noopener noreferrer">Go to your league page</a></p></div>`;
   status.textContent='';root.dataset.ready='true';return;
  }
  const weeks=data.weeks.map(w=>w.week).toSorted((a,b)=>b-a),state={season:false,week:weeks[0]??null,standings:'all-play'};
  function draw(){
   const result=derivePostGame(data,state),rows=state.standings==='actual'?result.actual:result.allPlay;
   const coverage=result.weeks.length?`Completed ${result.weeks.length===1?'week '+result.weeks[0]:'weeks '+result.weeks.join(', ')} · ${esc(data.league.name)}`:'No completed scoring weeks are available.';
   body.innerHTML=`<nav class="recap-period" aria-label="Post-game period"><button data-recap-period="weekly" aria-pressed="${!state.season}">Weekly</button><button data-recap-period="season" aria-pressed="${state.season}">Season-to-date</button></nav>${!state.season&&weeks.length?`<label class="recap-week"><span class="sr-only">Week</span><select id="recap-week" aria-label="Week">${weeks.map(w=>`<option value="${w}" ${w===state.week?'selected':''}>Week ${w}</option>`).join('')}</select></label>`:''}<p class="recap-coverage">${coverage}</p><div class="recap-grid"><section class="recap-awards"><h2>Awards</h2>${result.awards.map((a,i)=>`<article>${badge(a.team,i)}<div><h3>${esc(a.title)} <span>${a.emoji}</span></h3><p>${awardText(a,state.season)}</p></div></article>`).join('')||'<p>No completed scores are available for this selection.</p>'}<p class="recap-limits">Start/sit accuracy and waiver-add awards need verified historical lineups and transaction scoring. Those awards are unavailable.</p></section><aside><div class="recap-standings-heading"><h2>Standings <span title="All-play compares each scored team with every other scored team in the same week.">ⓘ</span></h2><nav aria-label="Standings type">${[['all-play','All Play'],['actual','Actual'],['power','Power Rankings']].map(([id,title])=>`<button data-recap-standings="${id}" aria-pressed="${state.standings===id}">${title}</button>`).join('')}</nav></div>${state.standings==='power'?'<div class="recap-unavailable">Source power scores are not available from the connected league. <a href="/nfl/discover/rankings/">View player rankings</a></div>':`<div class="recap-table-scroll"><table aria-label="${state.standings==='actual'?'Actual':'All-play'} standings"><thead><tr><th>RK</th><th>Team</th>${state.standings==='actual'&&!state.season?'<th>Week</th><th>Record</th>':'<th>Record</th><th>Win %</th>'}</tr></thead><tbody>${rows.map((team,i)=>`<tr${team.id===ownId?' class="recap-own-team"':''}><td>${i+1}</td><th scope="row">${badge(team.name,i)}${esc(team.name)}</th>${state.standings==='actual'&&!state.season?`<td>${team.actual.wins+team.actual.losses+team.actual.ties?record(team.actual):'—'}</td><td>${record(team.record)}</td>`:`<td>${record(state.standings==='actual'?team.record:team.allPlay)}</td><td>${percent(state.standings==='actual'?team.winRate:team.allPlayRate,state.standings==='actual'?2:1)}</td>`}</tr>`).join('')}</tbody></table></div><p class="recap-standing-note">${state.standings==='all-play'?'Every scored team plays every other scored team each week. Ties count as half a win.':state.season?'Actual records are the league host’s season standings when supplied.':'Week shows the selected completed matchup. Record shows the host season record for the latest week, or available results through an earlier selected week. Byes and unfinished multi-week matchups do not count.'}</p>`}<section class="recap-share"><h2>Share Your League</h2><p>Copy the post-game recap for <strong>${esc(data.league.name)}</strong> to share with your leaguemates.</p><button id="recap-copy">Copy recap</button><p id="recap-copy-status" role="status"></p></section></aside></div>`;
   root.dataset.period=state.season?'season':'weekly';root.dataset.week=state.week??'';root.dataset.standings=state.standings;
   const select=body.querySelector('#recap-week');if(select)select.onchange=()=>{state.week=Number(select.value);draw();};
   body.querySelectorAll('[data-recap-period]').forEach(button=>button.onclick=()=>{state.season=button.dataset.recapPeriod==='season';draw();});body.querySelectorAll('[data-recap-standings]').forEach(button=>button.onclick=()=>{state.standings=button.dataset.recapStandings;draw();});
   body.querySelector('#recap-copy').onclick=async()=>{const message=[data.league.name+' — '+(state.season?'Season-to-date':'Week '+state.week),...result.awards.map(a=>a.title+': '+a.team+(a.points!=null?' ('+number(a.points)+'pts)':'')),coverage.replace(/&[^;]+;/g,' ')].join('\n');try{await navigator.clipboard.writeText(message);body.querySelector('#recap-copy-status').textContent='Recap copied.';}catch{body.querySelector('#recap-copy-status').textContent='Clipboard access is unavailable.';}};
  }
  draw();status.textContent='';root.dataset.ready='true';
 }catch(error){status.textContent=error.message||'Your league data is temporarily unavailable.';}
}
