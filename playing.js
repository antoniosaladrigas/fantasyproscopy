import { buildOwnership } from './lineup-advice.js';
import { loadConnectedLeagueSnapshot, readConnectedLeague } from './league-sync.js';

export const playingPath = '/nfl/myplaybook/are-they-playing.php';
const detailRoot = '/nfl/myplaybook/are-they-playing/';
export const playingSlug = path => path.match(/^\/nfl\/myplaybook\/are-they-playing\/([a-z0-9][a-z0-9-]{0,89})\/?$/)?.[1];
export const isPlayingRoute = path => [playingPath,detailRoot,detailRoot.slice(0,-1)].includes(path) || Boolean(playingSlug(path));
const esc = value => String(value ?? '').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const detailPath = slug => detailRoot + slug;
const practiceText = (practices, fallback = '—') => practices.filter(p=>p.submitted).map(p=>`${p.day} (${p.status ?? 'N/A'})`).join(', ') || fallback;
const matchup = player => player.opponent ? (player.location === 'at' ? '@' : 'vs. ') + player.opponent : player.team==='FA'?'Free Agent':'BYE';
const headshot = player => /^\d+$/.test(player.id) ? `<img src="https://images.fantasypros.com/images/players/nfl/${player.id}/headshot/250x250.png" alt="Headshot of ${esc(player.name)}" loading="lazy">` : '';
export function chanceGauge(player, large = false) {
  const blank = player.ir || player.probability == null;
  const value = player.ir ? 'IR' : player.percentage == null ? '—' : player.percentage + '%';
  const color = blank || player.nonInjury ? 'var(--border-subtle)' : player.probability >= .7 ? 'var(--status-good)' : player.probability <= .39 ? 'var(--status-bad)' : 'var(--status-warn)';
  return `<figure class="playing-gauge${large?' playing-gauge-large':''}" style="--chance:${blank?0:player.percentage}%;--chance-color:${color}" aria-label="${esc(value)}${large?' Chance to Play':''}"><span>${esc(value)}${large?'<small>Chance to Play</small>':''}</span></figure>`;
}
export function filterPlaying(players,{position='All',maximum=1,mine=false,isMine=()=>false,direction=0}={}) {
  const filtered=players.filter(player=>(position==='All'||player.position===position)&&player.probability<=maximum&&(!mine||isMine(player)));
  return direction ? [...filtered].sort((a,b)=>direction*(a.probability-b.probability)||a.rank-b.rank) : filtered;
}
export function renderPlaying(path) {
  const slug=playingSlug(path);
  if(slug)return `<section class="page playing-page playing-detail"><nav class="playing-breadcrumb"><a href="${playingPath}">Are They Playing?</a></nav><div id="playing-detail"><p role="status">Loading player injury report…</p></div></section>`;
  return `<section class="page playing-page"><header class="playing-heading"><h1>Are They Playing?</h1><p>See the probability of an injured player playing this week</p></header>
    <section><h2 class="sr-only">Injured Players</h2><div class="playing-filters">
      <nav aria-label="Player position">${['All','QB','RB','WR','TE'].map((position,index)=>`<button data-playing-position="${position}" aria-pressed="${index===0}">${position}</button>`).join('')}</nav>
      <details class="playing-chance"><summary>◉ <span>Chance to Play</span> ⌄</summary><div><h3>Chance to Play</h3><button data-playing-chance="1">Clear</button>${[.95,.75,.5,.25].map(value=>`<button data-playing-chance="${value}">&lt; ${value*100}%</button>`).join('')}</div></details>
      <div class="playing-search"><span aria-hidden="true">⌕</span><input id="playing-search" type="search" placeholder="Search Players" aria-label="Search Players" aria-controls="playing-search-results" aria-expanded="false" autocomplete="off" disabled><ul id="playing-search-results" hidden></ul></div>
      <label class="playing-mine">My Team<input type="checkbox" id="playing-mine" aria-label="Toggle highlighting of players on your team" disabled><span aria-hidden="true"></span></label>
    </div><p id="playing-status" role="status">Loading live injury probabilities…</p><p id="playing-league-status" role="status"></p>
    <div class="playing-table-wrap"><table class="playing-table" aria-label="Are They Playing?"><thead><tr><th>Player</th><th><button id="playing-sort">Chance to Play</button></th><th class="playing-injury">Injury</th><th class="playing-matchup">Matchup</th><th class="playing-practice">Practice Reports</th><th>Actions</th></tr></thead><tbody id="playing-rows"></tbody></table></div>
    <div id="playing-empty" hidden><h2>No injured players found</h2><button id="playing-reset">Clear Filters</button></div>
    <p class="playing-source"><a href="https://www.fantasypros.com${playingPath}">Probabilities and practice reports from FantasyPros</a></p></section></section>`;
}
async function json(slug) {
  const response=await fetch('/api/playing'+(slug?'?'+new URLSearchParams({slug}):''),{signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error('Player availability unavailable');return response.json();
}
export async function bindPlaying(path) {
  const slug=playingSlug(path);if(slug)return bindPlayingDetail(slug);
  const body=document.querySelector('#playing-rows'),status=document.querySelector('#playing-status');
  const search=document.querySelector('#playing-search'),mine=document.querySelector('#playing-mine'),empty=document.querySelector('#playing-empty');
  const state={position:'All',maximum:1,mine:false,isMine:()=>false,direction:0};
  try {
    const data=await json();
    function render(){
      const players=filterPlaying(data.players,state);
      body.innerHTML=players.map(player=>`<tr class="${state.isMine(player)?'playing-owned':''}"><td><div class="playing-player"><a href="${detailPath(player.slug)}">${headshot(player)}</a><div><a href="${detailPath(player.slug)}" title="${esc(player.name)}">${esc(player.shortName)}</a><span> ${esc(player.position)} - ${esc(player.team)} <b>${esc(player.status)}</b></span><a class="playing-card-link" href="https://www.fantasypros.com/nfl/players/${player.slug}.php" aria-label="Open player card for ${esc(player.name)}">▤</a></div></div></td>
        <td>${chanceGauge(player)}</td><td class="playing-injury">${esc(player.nonInjury?'Not Injury Related':player.injury||'—')}</td><td class="playing-matchup">${esc(matchup(player))}</td><td class="playing-practice">${esc(player.ir?'Injured Reserve':practiceText(player.practices))}</td><td><a href="${detailPath(player.slug)}" class="playing-details-link"><span>View Details</span><span>View</span></a></td></tr>`).join('');
      status.textContent=`${players.length} injured ${players.length===1?'player':'players'} · Week ${data.week} (${data.year})`;
      empty.hidden=players.length>0;
      document.querySelectorAll('[data-playing-position]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.playingPosition===state.position)));
      document.querySelector('.playing-chance summary span').textContent=state.maximum===1?'Chance to Play':`< ${state.maximum*100}%`;
      document.querySelector('#playing-sort').closest('th').setAttribute('aria-sort',state.direction===1?'ascending':state.direction===-1?'descending':'none');
    }
    const suggestions=document.querySelector('#playing-search-results');let searchTimer,searchRequest=0;
    const closeSearch=(clear=false)=>{clearTimeout(searchTimer);searchRequest++;suggestions.hidden=true;search.setAttribute('aria-expanded','false');if(clear)search.value='';};
    search.disabled=false;search.addEventListener('input',()=>{
      closeSearch();const query=search.value.trim(),current=searchRequest;if(query.length<2)return;
      searchTimer=setTimeout(async()=>{try{const response=await fetch('/api/playing/search?'+new URLSearchParams({q:query}),{signal:AbortSignal.timeout(12000)});if(!response.ok)throw Error('Search unavailable');const result=await response.json();if(current!==searchRequest)return;
        suggestions.innerHTML=result.players.length?result.players.map(player=>`<li><a href="${detailPath(player.slug)}" data-playing-result="${esc(player.slug)}">${headshot(player)}<span><strong>${esc(player.name)}</strong><small>${esc(player.team)} · ${esc(player.position)}</small></span></a></li>`).join(''):'<li class="playing-search-empty">No players found.</li>';
        suggestions.hidden=false;search.setAttribute('aria-expanded','true');
      }catch{if(current===searchRequest){suggestions.innerHTML='<li class="playing-search-empty">Player search is temporarily unavailable.</li>';suggestions.hidden=false;search.setAttribute('aria-expanded','true');}}},250);
    });
    search.addEventListener('keydown',event=>{if(event.key==='Escape')closeSearch(true);if(event.key==='ArrowDown'){event.preventDefault();suggestions.querySelector('a')?.focus();}if(event.key==='Enter'&&!suggestions.hidden){const link=suggestions.querySelector('a');if(link){event.preventDefault();location.assign(link.href);}}});
    document.addEventListener('pointerdown',event=>{if(!event.target.closest('.playing-search'))closeSearch(true);});
    document.querySelectorAll('[data-playing-position]').forEach(button=>button.addEventListener('click',()=>{state.position=button.dataset.playingPosition;render();}));
    document.querySelectorAll('[data-playing-chance]').forEach(button=>button.addEventListener('click',()=>{state.maximum=Number(button.dataset.playingChance);document.querySelector('.playing-chance').open=false;render();}));
    document.querySelector('#playing-sort').addEventListener('click',()=>{state.direction=state.direction===1?-1:1;render();});
    mine.addEventListener('change',()=>{state.mine=mine.checked;render();});
    document.querySelector('#playing-reset').addEventListener('click',()=>{Object.assign(state,{position:'All',maximum:1,mine:false});closeSearch(true);mine.checked=false;render();});
    render();
    const connection=readConnectedLeague(),leagueStatus=document.querySelector('#playing-league-status');
    if(!connection){
      leagueStatus.innerHTML=`<a href="/myleagues/league-sync/">Sync a league</a> to highlight and filter your players.`;
      const title=document.querySelector('.league-select strong'),subtitle=document.querySelector('.league-select small'),team=document.querySelector('.team-picker');
      if(title)title.textContent='Sync a League';if(subtitle)subtitle.textContent='1 Free Sync';if(team)team.hidden=true;return;
    }
    try{
      const snapshot=await loadConnectedLeagueSnapshot(connection);
      if(String(snapshot.league.season)!==String(data.year)){leagueStatus.textContent='Connect a league from this season to highlight your players.';return;}
      const roster=snapshot.rosters.find(team=>team.ownerId===connection.userId||team.coOwnerIds.includes(connection.userId));
      if(!roster){leagueStatus.textContent='Your team was not found in the connected league.';return;}
      const ownership=buildOwnership(snapshot,connection.userId);state.isMine=player=>ownership(player)==='mine';mine.disabled=false;
      leagueStatus.textContent='';const league=document.querySelector('.league-select strong');if(league)league.textContent=snapshot.league.name;
      const teamName=snapshot.users.find(user=>user.id===roster.ownerId)?.teamName||'My Team';const team=document.querySelector('.league-select small'),option=document.querySelector('.team-picker option');if(team)team.textContent=teamName;if(option)option.textContent=teamName;render();
    }catch{leagueStatus.textContent='Your league is temporarily unavailable. Live injury probabilities remain available.';}
  }catch{status.textContent='Live injury probabilities are temporarily unavailable. Reload to try again.';}
}
async function bindPlayingDetail(slug) {
  const root=document.querySelector('#playing-detail');
  try{
    const data=await json(slug),player=data.player;
    root.innerHTML=`<header class="playing-heading"><h1>Is ${esc(player.name)} Playing This Week?</h1><p>Find out if ${esc(player.name)} is playing in Week ${data.week}</p></header>
      <section class="playing-injury-report"><h2>Injury Report</h2><div class="playing-report-grid"><div><div class="playing-detail-bio">${headshot(player)}<div><h2>${esc(player.name)}</h2><p>${esc(player.position)} - ${esc(player.team)} · Week ${data.week} ${esc(matchup(player))}</p><span>${esc(player.statusLabel||'Active')}</span> · ${esc(player.injury||'—')}</div></div><div class="playing-practice-cards">${player.practices.map(practice=>`<article><small>${esc(practice.day)}</small><strong>${practice.submitted?esc(({FP:'Full',LP:'Limited',DNP:'Did Not Practice'})[practice.status]||practice.status||'Not Listed'):'Waiting for practice report'}</strong></article>`).join('')}</div></div>${chanceGauge(player,true)}</div>
      <p>FantasyPros ${player.ir?'lists this player on injured reserve.':player.probability==null?'has not published a playing probability for this player.':`estimates the chance that ${esc(player.name)} will play this week at ${player.percentage}%.`}</p>
      ${data.updated?`<p class="playing-updated">Last Updated: ${esc(data.updated)} UTC</p>`:''}
      <div class="playing-detail-metrics"><div><small>Wk ${data.week} Rank</small><strong>${player.positionRank?player.position+player.positionRank:'—'}</strong>${data.experts?`<small>From ${data.experts} experts</small>`:''}</div><div><small>Matchup</small><strong>${esc(matchup(player))}</strong>${data.stars?`<small aria-label="${data.stars} out of 5 stars">${'★'.repeat(data.stars)}${'☆'.repeat(5-data.stars)}</small>`:''}</div></div></section>
      <section class="playing-history"><h2>Practice History</h2><h3>Last 5 Weeks</h3><div class="rankings-table-wrap"><table aria-label="Practice history"><thead><tr><th>Week</th><th>Practice Reports</th><th>Injury</th><th>Game Status</th></tr></thead><tbody>${data.history.map(row=>`<tr><td>${row.week}</td><td>${esc(row.bye?'Bye Week':practiceText(row.practices,'Not on Injury Report'))}</td><td>${esc(row.injury||'—')}</td><td>${esc(row.status||'—')}</td></tr>`).join('')}</tbody></table></div></section>
      <section class="playing-key-info"><h2>Key Info</h2><ul><li>${player.percentage==null?'No playing probability is currently published.':`The FantasyPros playing probability for ${esc(player.name)} is ${player.percentage}%.`}</li><li>Injury: ${esc(player.injury||'Not listed')}</li><li>Practice: ${esc(practiceText(player.practices,'Waiting for practice report'))}</li></ul><a href="/nfl/myplaybook/waiver-central.php">Check Waiver Central for available players</a></section>
      ${data.headlines.length?`<section class="playing-news"><h2>Latest News</h2>${data.headlines.map(news=>`<h3>${esc(news.title)}</h3>`).join('')}<a href="https://www.fantasypros.com${detailPath(slug)}">Read the latest reports on FantasyPros</a></section>`:''}
      ${data.adjacent.length?`<section><h2>Similar Players</h2><ul>${data.adjacent.map(other=>`<li><a href="${detailPath(other.slug)}">Is ${esc(other.name)} playing this week?</a></li>`).join('')}</ul></section>`:''}
      <p class="playing-source"><a href="https://www.fantasypros.com${detailPath(slug)}">Probability and practice data from FantasyPros</a></p>`;
  }catch{root.innerHTML='<p role="status">This player’s injury report is unavailable. Return to Are They Playing? to see the current list.</p>';}
}
