import { playerAvatar } from './avatar.js';
import { uiIcon } from './icons.js';
import { feedPosts as fixturePosts } from './feed-data.js';
import { loadConnectedLeagueSnapshot, readConnectedLeague } from './league-sync.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const playerShort=name=>{const [first,...rest]=String(name).split(' ');return rest.length?first[0]+'. '+rest.join(' '):first;};
const playerKey=name=>String(name??'').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
const base='/nfl/myplaybook/';
const feeds=new Map();
const pageParams=new URLSearchParams(typeof location==='undefined'?'':location.search);
const fixtureMode=pageParams.get('fixture')==='1';
let feedPosts=fixtureMode?fixturePosts:[],feedStatus=fixtureMode?'ready':'loading',feedRequest,latestTab='News';
const readStore=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
let reactions=readStore('fp-feed-reactions',{});
function persist(){try{localStorage.setItem('fp-feed-reactions',JSON.stringify(reactions));}catch{}}
export function filterFeed(posts,state){return posts.filter(p=>(!state.sports.length||state.sports.includes(p.sport))&&(!state.types.length||state.types.includes(p.type))&&(!state.playerKeys||p.players?.some(x=>state.playerKeys.has(playerKey(x.name))))).sort((a,b)=>state.sort==='Recent'?a.minutes-b.minutes:Number.isInteger(a.order)&&Number.isInteger(b.order)?a.order-b.order:Number(b.featured)-Number(a.featured)||a.minutes-b.minutes);}
function stateFor(id){
 if(!feeds.has(id)){
  const sport=pageParams.get('sport')?.toUpperCase();const type=({news:'Player News',article:'Articles',video:'Videos',podcast:'Podcasts',note:'Expert Notes',poll:'Polls'})[pageParams.get('item_type')];
  const initialDensity=typeof matchMedia==='function'&&matchMedia('(max-width:760px)').matches?'Compact':'Comfortable';
  feeds.set(id,{sports:id==='member-feed'?['NFL']:id==='standalone-feed'&&['NFL','MLB','NBA','NHL'].includes(sport)?[sport]:[],types:id==='standalone-feed'&&type?[type]:[],sort:'Featured',density:readStore('fp-feed-density',initialDensity)==='Compact'?'Compact':'Comfortable'});
 }
 return feeds.get(id);
}
function footer(post){const selected=reactions[post.id];const list=post.reactions.some(r=>r.emoji===selected)||!selected?post.reactions:[...post.reactions,{emoji:selected,label:'Your reaction',count:0}];return `<footer class="feed-reactions" aria-label="Reactions">${list.map(r=>{const active=selected===r.emoji;return `<button data-react="${esc(r.emoji)}" data-post="${post.id}" aria-label="${esc(r.label)}" aria-pressed="${active}">${esc(r.emoji)} <strong>${r.count+Number(active)}</strong></button>`;}).join('')}<button data-reaction-menu="${post.id}" aria-label="Add a reaction">☺⁺ <strong>${post.reactions.reduce((n,r)=>n+r.count,0)+Number(Boolean(selected))}</strong></button>${post.players?.length?`<button class="post-players" data-post-players="${post.id}">✦ Players <span>${post.players.length}</span></button>`:''}</footer>`;}
function postHeader(post){const author=post.author;return `<header class="feed-card-header">${playerAvatar(author)}<span class="feed-author">${esc(author)}</span><span class="sport-tag">${post.sport}</span><small>${post.age}</small><span class="post-options">${post.featured?`<span class="pinned" aria-label="Featured">${uiIcon('pin')}</span>`:''}<button data-post-menu="${post.id}" aria-label="More options for ${esc(post.title)}">···</button></span></header>`;}
function card(post){
 if(post.type==='Polls')return `<article class="feed-card feed-poll" data-post-id="${post.id}">${postHeader(post)}<section class="poll-question"><h2>${esc(post.title)}</h2>${post.scoring||fixtureMode?`<span class="poll-scoring">${esc(post.scoring||'Half-PPR')}</span>`:''}<div class="poll-options">${(post.options||[]).map(p=>`<label><input type="radio" name="${post.id}" aria-label="${esc(p.name+' '+p.position)}" disabled>${playerAvatar(p.name,p.position)}<strong>${esc(playerShort(p.name))}</strong><small>${esc(p.position)}</small></label>`).join('')}</div><p>${Date.parse(post.closesAt)<=Date.now()?'Poll closed':'Vote to see results'}</p></section><div class="poll-card-footer">${footer(post)}${Number.isFinite(post.votes)?`<small>${post.votes} votes</small>`:''}</div></article>`;
 return `<article class="feed-card feed-article" data-post-id="${esc(post.id)}"><div class="feed-article-body">${postHeader(post)}<h2 class="feed-title">${esc(post.title)}</h2><p class="feed-summary">${esc(post.summary)}</p>${footer(post)}</div></article>`;
}
export function renderFeed(id='standalone-feed'){
 const state=stateFor(id);
 const items=filterFeed(feedPosts,state);const posts=feedStatus==='loading'?'<div class="feed-empty" role="status">Loading feed…</div>':feedStatus==='error'?'<div class="feed-empty" role="status">Live feed is temporarily unavailable.<button data-retry-feed>Try again</button></div>':items.map(card).join('')||'<div class="feed-empty">No posts match your filters.<button data-reset-feed>Reset filters</button></div>';
 return `<section class="feed-app density-${state.density.toLowerCase()}" data-feed="${id}" aria-label="Content feed"><div class="feed-filters"><button class="all-filters-trigger" data-all-filters aria-haspopup="dialog">All Filters</button><div class="filter-left"><button data-filter="sports" aria-haspopup="dialog" aria-expanded="false">${state.sports.length?state.sports.join(', '):'Sport'} <span>⌄</span></button><button data-filter="types" aria-haspopup="dialog" aria-expanded="false">${state.types.length===1?state.types[0]:'Content Type'}${state.types.length>1?' ('+state.types.length+')':''} <span>⌄</span></button><button data-filter="leagues" aria-haspopup="dialog" aria-expanded="false">${esc(state.leagueLabel||'My Leagues')} <span>⌄</span></button>${state.sports.length||state.types.length||state.playerKeys?'<button class="filter-reset" data-reset-feed>Reset</button>':''}</div><div class="filter-right"><button data-filter="sort" aria-haspopup="dialog" aria-expanded="false">${state.sort} <span>⌄</span></button><button class="density-trigger" data-filter="density" aria-label="Change ${state.density} Feed Density" aria-haspopup="dialog" aria-expanded="false">▱ <span>⌄</span></button></div></div><div class="feed-menu-slot"></div><p class="sr-only feed-result-count" role="status">${feedStatus==='ready'?items.length+' posts shown.':''}</p><div class="feed-posts">${posts}</div></section>`;
}
function latestCard(){return `<section class="latest-card"><header><h2>▤ Latest <small>NFL</small></h2><a href="/nfl/player-news.php">View All News</a></header><div class="latest-tabs" role="tablist" aria-label="Latest NFL content type">${['News','Articles','Podcast','Videos','Notes'].map((n,i)=>`<button role="tab" data-latest="${n}" aria-selected="${i===0}">${n}</button>`).join('')}</div><div id="latest-content">${latestContent('News')}</div></section>`;}
function latestContent(tab){
 if(feedStatus==='loading')return '<p class="empty" role="status">Loading latest NFL…</p>';
 if(feedStatus==='error')return '<p class="empty">Latest NFL is temporarily unavailable.</p>';
 const type=({News:'Player News',Podcast:'Podcasts',Notes:'Expert Notes'})[tab]||tab;
 return feedPosts.filter(p=>p.sport==='NFL'&&p.type===type).sort((a,b)=>a.minutes-b.minutes).slice(0,10).map(p=>`<div class="latest-news">${playerAvatar(p.author)}<span>${esc(p.title)}</span><small>${esc(p.age)}</small></div>`).join('')||'<p class="empty">No items available.</p>';
}
function overview(){if(!fixtureMode){const connection=readConnectedLeague();return `<section class="game-plan"><h2 class="sr-only">Game Plan</h2><div class="plan-ghost" aria-hidden="true"><div><span>●</span><p>⇄ TRADE<br>━━━━━━━━━━━━<br>━━━━━━━━━━━━━━</p></div><small>${uiIcon('playbook')} ${esc(connection?.name||'Fantasy League')}</small></div><div class="plan-content"><span class="helmet">F</span><h2>Your Game Plan</h2><p>Your best moves for your league to help you win your week.</p><div class="plan-chips"><span>${uiIcon('playbook')} Lineup</span><span>⊕ Waiver</span><span>⇄ Trade</span></div>${connection?`<a class="primary" href="${base}">Open Team Hub</a>`:'<a class="primary sync-home-link" href="/myleagues/league-sync/">Sync Your League</a>'}</div></section>`;}return `<section class="game-plan"><h2 class="sr-only">Game Plan</h2><div class="plan-ghost" aria-hidden="true"><div><span>●</span><p>⇄ TRADE<br>━━━━━━━━━━━━<br>━━━━━━━━━━━━━━</p></div><small>${uiIcon('playbook')} Fantasy League</small></div><div class="plan-ghost second" aria-hidden="true"><div><span>●</span><p>${uiIcon('playbook')} LINEUP<br>━━━━━━━━━━━━</p></div></div><div class="plan-content"><span class="helmet">F</span><h2>Your Week 9 Game Plan</h2><p>Your best moves for your league to help you win your week.</p><div class="plan-chips"><span>${uiIcon('playbook')} Lineup</span><span>⊕ Waiver</span><span>⇄ Trade</span></div><button class="primary" disabled title="Connect your league to load its game plan">Load My Plan</button></div></section><section class="card home-matchup"><div class="card-title"><h2>Week 9 Matchup</h2><a href="${base}matchup.php">Full Matchup</a></div><div class="home-matchup-body"><div><span class="helmet">F</span><strong>My Team</strong><small>4–4</small><b>124.45</b><small>Projected</small></div><span>VS</span><div><span class="helmet">F</span><strong>Opponent</strong><small>5–3</small><b>109.25</b><small>Projected</small></div></div><div class="odds"><span>66.4%</span><span class="odds-line" aria-hidden="true"><i></i><i></i></span><span>33.6%</span></div></section>`;}
export function renderMemberHome(){return `<div class="member-layout"><section class="member-main"><h1 class="sr-only">Fantasy Pulse Home</h1>${overview()}</section><aside class="member-sidebar">${latestCard()}</aside></div>`;}
function updateFeed(root,focus){const id=root.dataset.feed;root.outerHTML=renderFeed(id);if(focus)document.querySelector(`[data-feed="${id}"] ${focus}`)?.focus();}
function refreshCommunity(){document.querySelectorAll('[data-feed]').forEach(root=>updateFeed(root));const latest=document.querySelector('#latest-content');if(latest)latest.innerHTML=latestContent(latestTab);}
async function loadLiveFeed(){
 if(fixtureMode||feedRequest)return feedRequest;
 feedStatus='loading';refreshCommunity();
 feedRequest=(async()=>{try{const res=await fetch('/api/feed',{signal:AbortSignal.timeout(12000)});if(!res.ok)throw Error('Feed unavailable');const data=await res.json();if(!Array.isArray(data.posts))throw Error('Invalid feed');feedPosts=data.posts.map(post=>({...post,href:'',image:'',avatar:'',author:'External contributor'}));feedStatus='ready';}catch{feedPosts=[];feedStatus='error';}finally{feedRequest=null;refreshCommunity();}})();
 return feedRequest;
}
function feedMenu(root,kind){const state=stateFor(root.dataset.feed),slot=root.querySelector('.feed-menu-slot');if(slot.dataset.open===kind){slot.innerHTML='';slot.dataset.open='';root.querySelector(`[data-filter="${kind}"]`).setAttribute('aria-expanded','false');return;}
 root.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-expanded',String(b.dataset.filter===kind)));slot.dataset.open=kind;
 const labels=kind==='sports'?['NFL','MLB','NBA','NHL']:kind==='types'?['Articles','Player News','Videos','Expert Notes','Podcasts','Polls']:kind==='sort'?['Featured','Recent']:kind==='density'?['Comfortable','Compact']:['Fantasy League'];
 const values=state[kind]||[];const single=kind==='sort'||kind==='density';slot.innerHTML=`<div class="feed-filter-menu menu-${kind}" role="dialog" aria-label="${{sports:'Sport',types:'Content Type',leagues:'My Leagues',sort:'Sort feed',density:'Feed density'}[kind]}"><fieldset><legend class="sr-only">${kind}</legend>${labels.map(n=>`<label><input type="${single?'radio':'checkbox'}" name="feed-${kind}" value="${n}" ${single?state[kind]===n?'checked':'':kind==='leagues'?state.league?'checked':'':values.includes(n)?'checked':''}>${n}</label>`).join('')}</fieldset>${single?'':'<footer><button data-clear-filter>Reset</button><button class="primary" data-apply-filter>Apply</button></footer>'}</div>`;
 slot.querySelector('input')?.focus();
 slot.querySelector('[data-clear-filter]')?.addEventListener('click',()=>slot.querySelectorAll('input').forEach(i=>i.checked=false));
 const apply=()=>{const chosen=[...slot.querySelectorAll('input:checked')].map(i=>i.value);if(single)state[kind]=chosen[0]||state[kind];else state[kind]=chosen;if(kind==='density')try{localStorage.setItem('fp-feed-density',JSON.stringify(state.density));}catch{}updateFeed(root,`[data-filter="${kind}"]`);};
 slot.querySelector('[data-apply-filter]')?.addEventListener('click',apply);if(single)slot.addEventListener('change',apply,{once:true});
}
async function rosterFilter(connection){
 const snapshot=await loadConnectedLeagueSnapshot(connection);
 const roster=snapshot.rosters.find(r=>r.ownerId===connection.userId||r.coOwnerIds.includes(connection.userId));if(!roster)throw Error('No roster was found for your username.');
 return {playerKeys:new Set(roster.playerIds.map(id=>playerKey(snapshot.players[id]?.name)).filter(Boolean)),leagueLabel:snapshot.league.name};
}
function openLeagueFilter(root,showDialog){
 const connection=readConnectedLeague(),state=stateFor(root.dataset.feed);
 if(!connection)return showDialog('My Leagues','<p>Sync a league to filter the feed by players on your team.</p><a class="side-link" href="/myleagues/league-sync/">Sync your league →</a>');
 showDialog('My Leagues',`<label class="expert-choice"><input type="checkbox" id="filter-connected-league" ${state.playerKeys?'checked':''}> ${esc(connection.name||'Sleeper League')}</label><p role="status" id="league-filter-status"></p><footer><button class="primary" id="apply-league-filter">Apply</button></footer>`);
 const button=document.querySelector('#apply-league-filter');button.addEventListener('click',async()=>{
  button.disabled=true;const status=document.querySelector('#league-filter-status');
  try{
   if(document.querySelector('#filter-connected-league').checked){
    status.textContent='Loading your team…';Object.assign(state,await rosterFilter(connection));
   }else{delete state.playerKeys;delete state.leagueLabel;}
   if(button.isConnected)document.querySelector('.dialog [data-action="close-dialog"]')?.click();if(root.isConnected)updateFeed(root,'[data-filter="leagues"]');
  }catch(err){if(status.isConnected)status.textContent=err.message||'Unable to load your team.';}finally{button.disabled=false;}
 });
}
function openAllFilters(root,showDialog){
 const state=stateFor(root.dataset.feed),connection=readConnectedLeague(),draft={sports:new Set(state.sports),types:new Set(state.types),league:!!state.playerKeys};
 const chips=(items,kind)=>items.map(value=>`<button data-filter-chip="${kind}" data-chip-value="${value}" aria-pressed="${draft[kind].has(value)}">${value}</button>`).join('');
 showDialog('Filters',`<div class="all-filter-fields"><section><h3>Sport</h3><div class="mobile-filter-chips">${chips(['NFL','MLB','NBA','NHL'],'sports')}</div></section><section><h3>Leagues</h3><select id="mobile-league-filter" aria-label="Select a league" ${connection?'':'disabled'}><option value="">Select a league</option>${connection?`<option value="connected" ${draft.league?'selected':''}>${esc(connection.name||'Sleeper League')}</option>`:''}</select>${connection?'':'<a class="mobile-sync-link" href="/myleagues/league-sync/">Sync a league</a>'}</section><section><h3>Type</h3><div class="mobile-filter-chips types">${chips(['Articles','Player News','Videos','Expert Notes','Podcasts','Polls'],'types')}</div></section><p role="status" class="mobile-filter-status"></p></div><footer class="all-filter-footer"><button data-reset-all-filters>Reset Filters</button><button class="primary" data-apply-all-filters>Apply ${draft.sports.size+draft.types.size+Number(draft.league)} Filters</button></footer>`);
 const dialog=document.querySelector('.dialog');dialog.classList.add('all-filters-dialog');const select=dialog.querySelector('#mobile-league-filter'),apply=dialog.querySelector('[data-apply-all-filters]');
 const refresh=()=>{apply.textContent=`Apply ${draft.sports.size+draft.types.size+Number(draft.league)} Filters`;dialog.querySelectorAll('[data-filter-chip]').forEach(b=>b.setAttribute('aria-pressed',String(draft[b.dataset.filterChip].has(b.dataset.chipValue))));};
 select.addEventListener('change',()=>{draft.league=select.value==='connected';refresh();});
 dialog.addEventListener('click',async e=>{
  const chip=e.target.closest('[data-filter-chip]');if(chip){const set=draft[chip.dataset.filterChip],value=chip.dataset.chipValue;set.has(value)?set.delete(value):set.add(value);refresh();}
  if(e.target.closest('[data-reset-all-filters]')){draft.sports.clear();draft.types.clear();draft.league=false;select.value='';refresh();}
  if(e.target.closest('[data-apply-all-filters]')){
   apply.disabled=true;const status=dialog.querySelector('.mobile-filter-status');
   try{const filtered=draft.league&&connection?await rosterFilter(connection):null;if(!dialog.isConnected)return;state.sports=[...draft.sports];state.types=[...draft.types];if(filtered)Object.assign(state,filtered);else{delete state.playerKeys;delete state.leagueLabel;}dialog.querySelector('[data-action="close-dialog"]').click();if(root.isConnected)updateFeed(root,'[data-all-filters]');}catch(err){status.textContent=err.message||'Unable to load your team.';}finally{apply.disabled=false;}
  }
 });
}
export function bindCommunity(showDialog){
 document.addEventListener('click',e=>{
  const root=e.target.closest('[data-feed]');
  const latest=e.target.closest('[data-latest]');if(latest){latestTab=latest.dataset.latest;document.querySelectorAll('[data-latest]').forEach(b=>b.setAttribute('aria-selected',b===latest));document.querySelector('#latest-content').innerHTML=latestContent(latestTab);}
  if(!root)return;
  if(e.target.closest('[data-all-filters]'))openAllFilters(root,showDialog);
  const filter=e.target.closest('[data-filter]');if(filter){if(filter.dataset.filter==='leagues')openLeagueFilter(root,showDialog);else feedMenu(root,filter.dataset.filter);}
  if(e.target.closest('[data-reset-feed]')){const state=stateFor(root.dataset.feed);state.sports=[];state.types=[];delete state.playerKeys;delete state.leagueLabel;updateFeed(root,'[data-filter="sports"]');}
  if(e.target.closest('[data-retry-feed]'))loadLiveFeed();
  const react=e.target.closest('[data-react]');if(react){const id=react.dataset.post;reactions[id]=reactions[id]===react.dataset.react?null:react.dataset.react;persist();updateFeed(root);}
  const menu=e.target.closest('[data-post-menu]');if(menu){const id=menu.dataset.postMenu,post=feedPosts.find(p=>p.id===id),parent=menu.closest('.post-options'),existing=parent.querySelector('.post-action-menu');document.querySelectorAll('.post-action-menu').forEach(m=>m.remove());if(!existing){const actionMenu=document.createElement('div');actionMenu.className='post-action-menu';actionMenu.setAttribute('role','listbox');actionMenu.innerHTML='<button role="option" data-copy-link="'+id+'" '+(post.href?'':'disabled')+'>Copy Link</button>';parent.append(actionMenu);actionMenu.querySelector('button').focus();}}
  const players=e.target.closest('[data-post-players]');if(players){const post=feedPosts.find(p=>p.id===players.dataset.postPlayers);if(post?.players?.length)showDialog('Players',`<p>${esc(post.title)}</p><ul class="player-mentions">${post.players.map(p=>`<li>${esc(p.name)}</li>`).join('')}</ul>`);}

  const reactionMenu=e.target.closest('[data-reaction-menu]');if(reactionMenu){const id=reactionMenu.dataset.reactionMenu;showDialog('Add a reaction',`<div class="reaction-picker">${['👍','🔥','❤️','😂','😮','💩','🍿'].map(emoji=>`<button data-extra-reaction="${emoji}" data-extra-post="${id}">${emoji}</button>`).join('')}</div>`);}
 });
 document.addEventListener('click',e=>{

  const copy=e.target.closest('[data-copy-link]');if(copy){const post=feedPosts.find(p=>p.id===copy.dataset.copyLink);if(post?.href)navigator.clipboard.writeText(post.href).then(()=>{copy.textContent='Copied';const count=copy.closest('[data-feed]')?.querySelector('.feed-result-count');if(count)count.textContent='Link copied.';}).catch(()=>{copy.textContent='Unable to copy';});}
  const react=e.target.closest('[data-extra-reaction]');if(react){reactions[react.dataset.extraPost]=react.dataset.extraReaction;persist();document.querySelector('.dialog [data-action="close-dialog"]')?.click();document.querySelectorAll('[data-feed]').forEach(updateFeed);}
 });
 document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.feed-menu-slot').forEach(slot=>{slot.innerHTML='';slot.dataset.open='';});});
 if(document.querySelector('[data-feed],.member-layout'))loadLiveFeed();
}
