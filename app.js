import { recapType, renderLeagueRecap, bindLeagueRecap } from './league-recap.js';
import { getPlayerListType, renderPlayerList, bindPlayerList } from './player-lists.js';
import { waiverAssistantPath, renderWaiverAssistant, bindWaiverAssistant } from './waiver-assistant.js';
import { isStartComparison, renderStartComparison, bindStartComparison } from './start.js';
import { isPlayingRoute, renderPlaying, bindPlaying } from './playing.js';
import { getAdpPage } from './adp-routes.js';
import { renderAdp, bindAdp } from './adp.js';
import { bindWaiverPlanner, renderWaiverPlanner, waiverPlannerPath } from './waiver-planner.js';
import { bindNews, getNewsCategory, renderNews } from './news.js';
import { bindInjuries, injuryReportPath, renderInjuries } from './injuries.js';
import { bindMockDraft, isDraftLanding, isMockDraft, renderDraftLanding, renderMockDraft } from './draft.js';
import { bindCalendar, getCalendarPosition, renderCalendar } from './calendar.js';
import { bindPointsAllowed, bindProjections, getProjectionPosition, pointsAllowedPath, projectionsHub, renderPointsAllowed, renderProjections } from './projections.js';
import { bindMarketValues, getMarketFormat, renderMarketValues } from './market.js';
import { getRankingsSport } from './ranking-routes.js';
import { renderRankings, bindRankings, renderRankingsSidebar } from './rankings.js';
import { renderLeagueConnect, bindLeagueConnect, renderLeagueView, bindLeagueView, readConnectedLeague } from './league-sync.js';
import { renderFeed, renderMemberHome, feedPromotion, featuredTools, bindCommunity } from './community.js';
import { renderStartSit, bindStartSit, openExpertPicker } from './lineup.js';
const $ = (selector, scope = document) => scope.querySelector(selector);
const base = '/nfl/myplaybook/';
const paths = { dashboard: base, start: base + 'start-sit-assistant.php', waiver: base + 'waiver-central.php' };
const roster = [
  ['QB','Caleb Williams','CHI','QB',9,90,'TB','Sun 8:20 PM',1],
  ['RB','Chase Brown','CIN','RB',12,100,'@ATL','Sun 9:30 AM',5],
  ['RB','Rhamondre Stevenson','NE','RB',14,80,'GB','Sun 4:25 PM',4],
  ['WR',"Ja’Marr Chase",'CIN','WR',4,100,'@ATL','Sun 9:30 AM',5],
  ['WR','Tee Higgins','CIN','WR',7,100,'@ATL','Sun 9:30 AM',5],
  ['TE','Brock Bowers','LV','TE',1,100,'@SF','Sun 4:25 PM',1],
  ['FLX','Christian Watson','GB','WR',9,100,'@NE','Sun 4:25 PM',5],
  ['K','Will Reichard','MIN','K',3,100,'BUF','Mon 8:15 PM',1],
  ['DST','Washington','WAS','DST',23,100,'LAR','Sun 1:00 PM',3],
  ['BN','Jordan Love','GB','QB',11,10,'@NE','Sun 4:25 PM',2],
  ['BN','Ashton Jeanty','LV','RB',17,20,'@SF','Sun 4:25 PM',1],
  ['BN','Breece Hall','NYJ','RB',26,null,'@KC','Sun 1:00 PM',2],
  ['BN','Braelon Allen','NYJ','RB',22,null,'@KC','Sun 1:00 PM',2],
  ['BN','David Montgomery','HOU','RB',46,null,'@LAC','Sun 4:05 PM',5],
  ['BN','Ollie Gordon II','MIA','RB',23,null,'DET','Sun 1:00 PM',4],
  ['BN','Luther Burden III','CHI','WR',16,null,'TB','Sun 8:20 PM',2],
  ['BN','Tucker Kraft','GB','TE',10,null,'@NE','Sun 4:25 PM',3]
];
const icons = {
 home:'<path d="m3 11 9-8 9 8M5 10v11h14V10M9 21v-7h6v7"/>',
 feed:'<rect x="3" y="5" width="17" height="14" rx="3"/><path d="M6 2h11M7 9h9M7 13h5"/>',
 playbook:'<path d="M5 3v13a5 5 0 0 0 10 0V7M11 7l4-4 4 4M2 6h6M5 3v6M17 14l5 5m0-5-5 5"/>',
 rankings:'<circle cx="9" cy="6" r="3"/><circle cx="18" cy="8" r="2"/><path d="M2 21v-4a7 7 0 0 1 14 0v4M17 14a5 5 0 0 1 5 5v2"/>',
 coach:'<path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/>',
 research:'<path d="M3 19V9h4v10M10 19V5h4v14M17 19V2h4v17"/>',
 draft:'<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
 more:'<circle cx="4" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="20" cy="12" r="1"/>',
 bookmark:'<path d="M5 3h14v19l-7-5-7 5z"/>'
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] || icons.more}</svg>`;
const groups = [
 ['Lineup', [['My Team','my-team.php'],['Start/Sit Assistant','start-sit-assistant.php'],['Matchup','matchup.php'],['Auto-Pilot','auto-pilot.php'],['Who Should I Start?','/nfl/start/'],['Are They Playing?','are-they-playing.php'],['My Primer','my-primer.php']]],
 ['Waiver', [['Waiver Planner','waiver-planner.php'],['Waiver Central','waiver-central.php'],['Waiver Assistant','waiver-wire-analyzer.php'],['Top Available','available-players.php'],['Waivers Cheat Sheets','cheat-sheets.php'],['Free Agent Finder','free-agent-finder.php']]],
 ['Trade', [['Trade Central','trade-central.php'],['Trade Analyzer','trade-analyzer.php'],['Trade Market Values','trade-market-values/'],['Cheat Sheets','cheat-sheets.php?taken=true'],['Trade Finder','trade-finder.php'],['Top Taken','taken-players.php']]],
 ['League', [['League Analyzer','league-analyzer.php'],['Rate My Team','rate-my-team.php'],['The Post-Game','post-game.php'],['Settings','/nfl/myleagues/settings/'],['Transactions','league-transactions.php']]],
 ['Other Tools', [['Multi-League Assistant','multi-league.php'],['Fantasy Rating Leaderboard','/fantasy-rating-leaderboard/'],['Fantasy Team Names','team-names/']]]
];
const route = location.pathname;
const adpPage = getAdpPage(route);
const fixtureMode = new URLSearchParams(location.search).get('fixture')==='1';
const projectionPosition = getProjectionPosition(route);
const calendarPosition = getCalendarPosition(route);
const newsCategory = getNewsCategory(route);
const playerListType = getPlayerListType(route);
const recapKind=recapType(route);
const current = recapKind || (isStartComparison(route) ? 'start-comparison' : route===waiverAssistantPath ? 'waiver-assistant' : playerListType ? 'player-list' : isPlayingRoute(route) ? 'playing' : route === waiverPlannerPath ? 'planner' : newsCategory ? 'news' : route === injuryReportPath ? 'injuries' : isDraftLanding(route) ? 'draft' : isMockDraft(route) ? 'mock' : calendarPosition ? 'calendar' : route === pointsAllowedPath ? 'points-allowed' : projectionPosition || route === projectionsHub ? 'projections' : getMarketFormat(route) ? 'market' : getRankingsSport(route) || adpPage ? 'rankings' : route === '/' ? (new URLSearchParams(location.search).get('view')==='member'?'memberhome':'home') : route === '/content-feed/' ? 'feed' : route === '/myleagues/league-sync/' ? 'sync' : route === base+'my-team.php' ? 'team' : route === base+'trade-analyzer.php' ? 'trade' : route === base+'matchup.php' ? 'matchup' : route === paths.dashboard ? 'dashboard' : route === paths.start ? 'start' : route === paths.waiver ? 'waiver' : 'missing');
function escapeHtml(text) { return String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
const unbuiltLinks = new Set(['auto-pilot.php','my-primer.php','cheat-sheets.php','free-agent-finder.php','trade-central.php','cheat-sheets.php?taken=true','trade-finder.php','league-analyzer.php','rate-my-team.php','/nfl/myleagues/settings/','multi-league.php','/fantasy-rating-leaderboard/','team-names/']);
function sideLink(label, href) { if (unbuiltLinks.has(href)) return `<span class="side-link unavailable" aria-disabled="true">${label} <small>Soon</small></span>`; const url = href.startsWith('/') ? href : base + href; const active=route===url||(current==='playing'&&href==='are-they-playing.php');return `<a class="side-link ${active?'active':''}" href="${url}" ${active?'aria-current="page"':''}>${label}</a>`; }
function shell(content, global = false) {
 const nav = [['home','Home','/?view=member'],['feed','Feed','/content-feed/'],['playbook','Playbook',base],['rankings','Rankings','/'+(getRankingsSport(route)||adpPage?.sport||'NFL').toLowerCase()+'/discover/rankings/'],['coach','Coach','/coach/'],['research','Research','/nfl/discover/research/'],['draft','Draft','/draft/'],['more','More','/nfl/discover/more/']];
 return `<div class="${global?'global-shell':'playbook-shell'}${current==='rankings'?' rankings-shell':current==='calendar'?' calendar-shell':current==='planner'?' planner-shell':''}"><aside class="rail" aria-label="Primary site-wide"><a href="/" aria-label="Fantasy Pulse homepage"><svg viewBox="0 0 48 48" class="pulse-mark" aria-hidden="true"><rect width="48" height="48" rx="14" fill="#c8f542"/><path d="M7 25h8l4-9 6 18 5-13 3 4h8" fill="none" stroke="#0b0e14" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg></a>${nav.map(([i,n,h])=>`<a href="${h}" class="${i===(current==='memberhome'?'home':current==='feed'?'feed':current==='rankings'?'rankings':['draft','mock'].includes(current)?'draft':['sync','start-comparison','projections','points-allowed','calendar','injuries','news'].includes(current)?'research':'playbook')?'active':''}">${icon(i)}<span>${n}</span></a>`).join('')}<a href="#" data-action="favorites" aria-label="Favorites">${icon('bookmark')}</a></aside>
 ${['rankings','calendar','planner'].includes(current) ? `<div id="consent" class="notice rankings-consent"${sessionStorage.getItem('rankingsConsent') ? ' hidden' : ''}>VIEW <a href="https://www.fantasypros.com/about/legal/">FANTASYPROS PRIVACY POLICY AND TERMS OF USE.</a> <button data-action="consent">ACCEPT</button></div>` : ''}<header class="topbar"><a class="mobile-brand" href="/" aria-label="Fantasy Pulse homepage"><svg viewBox="0 0 48 48" class="pulse-mark" aria-hidden="true"><rect width="48" height="48" rx="14" fill="#c8f542"/><path d="M7 25h8l4-9 6 18 5-13 3 4h8" fill="none" stroke="#0b0e14" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg></a><button class="menu-mobile" data-action="menu" aria-label="Toggle My Playbook navigation" aria-expanded="false">☰</button><a href="/coach/" class="coach-link"><span class="spark">✧</span>Coach</a><button class="search-button" data-action="search"><span>⌕ &nbsp; Search</span><kbd>ctrl + K</kbd></button><div class="account-area"><button data-action="notifications" aria-label="View your notifications">♧</button><button class="avatar" data-action="account" aria-label="Toggle account menu">✦</button></div></header>
 <nav class="mobile-playbook" aria-label="My Playbook Navigation"><button data-action="league" aria-label="League Selector"><span class="helmet">F</span><span>⌄</span></button><button data-action="menu"><span>${current==='waiver-assistant'?'Waiver':['start','playing'].includes(current)?'Lineup':'My Playbook'}<strong>${current==='waiver-assistant'?'Waiver Assistant':current==='player-list'?(playerListType==='taken'?'Top Taken':'Top Available'):current==='playing'?'Are They Playing?':current==='start'?'Start/Sit Assistant':current==='waiver'?'Waiver Central':current==='post-game'?'The Post-Game':current==='transactions'?'Transactions':'Dashboard'}</strong></span><span>⌄</span></button></nav>${current==='rankings' ? renderRankingsSidebar(route) : `<aside class="sidebar" aria-label="My Playbook"><button class="league-select" data-action="league"><span class="helmet">F</span><span><strong>Fantasy League</strong><small>My Team</small></span><span class="chevron">⌄</span></button><div class="section-title"><h2>My Playbook</h2><select aria-label="Sport"><option>NFL</option><option disabled title="Playbook currently supports NFL">MLB — Soon</option><option disabled title="Playbook currently supports NFL">NBA — Soon</option><option disabled title="Playbook currently supports NFL">NHL — Soon</option></select></div><nav class="side-scroll"><select class="team-picker" aria-label="Team"><option>My Team</option></select>${sideLink('Dashboard',base)}${groups.map(([name,links])=>`<details class="side-group" open><summary>${name}</summary>${links.map(([n,h])=>sideLink(n,h)).join('')}</details>`).join('')}</nav></aside>`}
 <main id="main" class="workspace">${content}</main></div>`;
}
function radar() {
 return `<svg class="radar" viewBox="0 0 300 290" role="img" aria-label="Power rankings: second overall"><g fill="var(--bg-surface)" stroke="var(--border-subtle)"><path d="M150 31 226 72 245 156 191 226 108 226 55 156 74 72Z"/><path d="M150 61 202 90 215 147 178 195 121 195 85 147 98 90Z"/><path d="M150 91 178 108 185 138 165 164 135 164 115 138 122 108Z"/></g><g stroke="var(--border-subtle)"><path d="M150 130V31M150 130l76-58m-76 58 95 26m-95-26 41 96m-41-96-42 96m42-96-95 26m95-26L74 72"/></g><path d="M150 82 160 124 207 145 184 226 108 226 67 153 141 124Z" fill="#e5f1fb99" stroke="#4699dc"/><g fill="#6f777d" font-size="11" text-anchor="middle"><text x="150" y="20">QB</text><text x="239" y="69">RB</text><text x="263" y="160">WR</text><text x="204" y="249">TE</text><text x="95" y="249">FLEX</text><text x="35" y="160">K</text><text x="59" y="65">DST</text></g><text x="150" y="138" font-size="25" font-weight="600" text-anchor="middle" fill="var(--text-primary)">2nd</text></svg>`;
}
function dashboard() { return `<div class="dashboard"><div class="dashboard-layout"><div><section class="metrics" aria-label="Team Metrics">${[['▥','Standings','5th','4–4'],['⊙','Avg. Points','131.9','↗ 4.9%'],['♜','Playoff Odds','92%','']].map(([i,l,v,s])=>`<div class="metric"><span class="metric-icon" aria-hidden="true">${i}</span><div><small>${l}</small><strong>${v}<span>${s}</span></strong></div></div>`).join('')}</section><section class="card"><div class="card-title"><h2>Matchup</h2><a href="${base}matchup.php">View Matchup</a></div><div class="matchup-week"><span>Week 9</span></div><div class="matchup-teams"><div class="team-summary"><span class="helmet">F</span><strong>My Team</strong><small>4–4</small></div><div class="projected"><strong>124.45</strong><small>Projected</small></div><span class="versus">vs</span><div class="projected"><strong>109.25</strong><small>Projected</small></div><div class="team-summary"><span class="helmet">F</span><strong>Opponent</strong><small>5–3</small></div></div><div class="odds"><span>66.4%</span><span class="odds-line" aria-hidden="true"><i></i><i></i></span><span>33.6%</span></div></section><div class="charts-bottom"><section class="card"><div class="card-title"><h2>Weekly Points</h2><span class="chart-legend"><span style="color:#2faf86">―</span> You &nbsp; ··· Median</span></div><svg class="linechart" viewBox="0 0 500 180" role="img" aria-label="Weekly points across weeks 4 through 8"><defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="#30b88c" stop-opacity=".15"/><stop offset="1" stop-color="#30b88c" stop-opacity=".02"/></linearGradient></defs><g stroke="var(--border-subtle)"><path d="M0 0H500M0 80H500M0 160H500"/></g><path d="M0 160C60 100 100 40 155 120S260 153 315 135 430 90 500 50V180H0Z" fill="url(#area)"/><path d="M0 160C60 100 100 40 155 120S260 153 315 135 430 90 500 50" fill="none" stroke="#30b88c" stroke-width="2"/><path d="M0 150C80 80 105 85 160 130S250 150 310 140 410 128 500 150" fill="none" stroke="#cad9d6" stroke-width="2" stroke-dasharray="6 6"/></svg><div class="chart-labels"><span>Wk 4</span><span>Wk 5</span><span>Wk 6</span><span>Wk 7</span><span>Wk 8</span></div></section><section class="card accuracy-card"><h2>Start/Sit Accuracy</h2><div class="accuracy-ring"><strong>93<span style="font-size:18px">%</span></strong><small>Accurate</small></div><p class="up">↗ 17.6% since last wk</p></section></div><section class="card"><div class="card-title"><h2>Expert Suggestions</h2><a href="${paths.start}">View Optimal Lineup</a></div><div class="toolbar" role="tablist" aria-label="Expert Suggestions"><button role="tab" aria-selected="true" data-tab="Lineup">Lineup</button><button role="tab" aria-selected="false" data-tab="Waiver">Waiver</button><button role="tab" aria-selected="false" data-tab="Trade">Trade</button></div><div id="suggestion-content" role="tabpanel"><h3>Lineup Suggestions</h3><p>Start Caleb Williams over Jordan Love.</p><a href="${paths.start}">View Start/Sit Assistant →</a></div></section></div><aside class="dashboard-right"><section class="card"><div class="card-title"><h2>Power Rankings</h2><a href="${base}league-analyzer.php">View Details</a></div>${radar()}</section></aside></div></div>`; }
function waiver() { return `<div class="page"><section class="card"><div class="card-title"><h2>WAIVER PLAN</h2><span>Week 9</span></div><h3>Upgrade to HOF</h3><p>Unlock with HOF</p><a class="primary" style="display:inline-block;padding:12px 20px;border-radius:6px" href="/premium/">Upgrade to Unlock</a></section><header class="page-header"><h1>Waiver Central</h1></header><section class="card"><div class="card-title"><h2>Position Ranks</h2><div class="toolbar"><button data-period="ROS" aria-pressed="true">ROS</button><button data-period="Week 9" aria-pressed="false">Week 9</button><button data-period="Dynasty" aria-pressed="false">Dynasty</button></div></div><div class="metrics" id="position-ranks">${['QB','RB','WR','TE','K','DST'].map((p,i)=>`<div><strong>${p} |</strong><p>${[2,3,1,1,2,10][i]} of 12</p></div>`).join('')}</div></section><section class="card"><h2>Top Waiver Targets for All Positions</h2><div class="toolbar" style="margin-top:20px" id="waiver-positions">${['Overall','QB','RB','WR','TE','K','DST'].map(p=>`<button data-position="${p}" aria-pressed="${p==='Overall'}">${p}</button>`).join('')}</div><div id="waiver-targets" class="tool-card"></div></section><section class="card"><h2>Waiver Suggestions</h2>${['Minnesota Vikings','Kansas City Chiefs','Houston Texans'].map((name,i)=>`<div class="side-group"><small>Suggestion #${i+1}</small><h3>Add ${name}</h3><p>Drop Washington Commanders</p></div>`).join('')}</section></div>`; }
function home() {
 const legal = 'https://www.fantasypros.com/about/legal/';
 return `<div class="notice home-consent" id="consent"${sessionStorage.getItem('rankingsConsent') ? ' hidden' : ''}>
  VIEW <a href="${legal}">FANTASYPROS PRIVACY POLICY AND TERMS OF USE</a>.
  <button data-action="consent">ACCEPT</button>
 </div><main id="main"><section class="home">
  <header class="home-nav">
    <button class="home-menu-toggle" type="button" data-action="home-menu" aria-controls="home-navigation" aria-expanded="false" aria-label="Menu">☰</button>
    <a href="/" class="home-brand" aria-label="Fantasy Pulse homepage">
      <svg viewBox="0 0 48 48" class="pulse-mark" aria-hidden="true"><rect width="48" height="48" rx="14" fill="#c8f542"/><path d="M7 25h8l4-9 6 18 5-13 3 4h8" fill="none" stroke="#0b0e14" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="pulse-wordmark">Fantasy <strong>Pulse</strong></span>
    </a>
    <nav id="home-navigation" aria-label="Main navigation">
      <a href="${base}">My Playbook⌄</a><a href="/draft/">Draft Wizard⌄</a>
      <a href="/nfl/discover/rankings/">Rankings⌄</a><a href="/nfl/discover/research/">Research⌄</a>
      <a href="/nfl/discover/more/" aria-label="More">···</a>
    </nav>
    <div class="home-nav-actions">
      <a class="home-coach" href="/coach/" aria-label="Coach">${icon('coach')}</a>
      <button class="home-search" type="button" data-action="search" aria-label="Search"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg></button>
      <span class="home-premium" title="Premium is not available yet" aria-label="Premium coming soon">P</span>
      <button class="home-sign-in" disabled title="Accounts are not available yet"><span>Log In</span><span>Sign In</span></button>
    </div>
  </header>
  <div class="hero">
    <span class="hero-tag"><span aria-hidden="true"></span>Waiver Wire Planner</span>
    <h1>Your Waiver<br>Wire Plan</h1>
    <p>A complete, customized waiver plan tailored to each of your leagues.</p>
    <a class="primary" href="${waiverPlannerPath}">Get Your Waiver Plan <span aria-hidden="true">→</span></a>
    <small>Your fantasy season, in focus.</small>
  </div>
  <div class="home-phone" aria-hidden="true"><div class="home-phone-top"><b>9:41</b><i></i><span>▴ ◔ ▰</span></div>
    <div class="home-phone-bar">Fantasy Pulse</div><div class="home-phone-preview"><strong>Waiver Plan</strong></div>
  </div>
 </section><section class="home-below"><div class="public-feed-layout"><div>${renderFeed('public-feed')}</div>${featuredTools()}</div></section></main>
 <aside class="home-cookie" aria-label="Privacy"${localStorage.getItem('fpHomeCookieDismissed') ? ' hidden' : ''}>
   <p>This site stores your preferences in this browser. Visit FantasyPros for its <a href="${legal}">privacy policy and terms of use</a>.</p>
   <a href="${legal}">Do Not Sell My Personal Information</a>
   <button type="button" data-action="home-cookie" class="primary">Accept Cookies</button>
   <button type="button" data-action="home-cookie" class="home-cookie-close" aria-label="Close Cookie Acceptance Banner">×</button>
 </aside>`;
}

const app=$('#app');
const mainContent = recapKind?renderLeagueRecap(recapKind):current==='start-comparison'?renderStartComparison():current==='waiver-assistant'?renderWaiverAssistant():current==='player-list'?renderPlayerList(playerListType):current==='playing'?renderPlaying(route):current==='planner'?renderWaiverPlanner():current==='news'?renderNews(newsCategory):current==='injuries'?renderInjuries():current==='draft'?renderDraftLanding():current==='mock'?renderMockDraft():current==='calendar'?renderCalendar(calendarPosition,new URLSearchParams(location.search).get('show')):current==='points-allowed'?renderPointsAllowed():current==='projections'?renderProjections(projectionPosition,new URLSearchParams(location.search)):current==='market'?renderMarketValues(route):current==='rankings'?(adpPage?renderAdp(route):renderRankings(route)):current==='memberhome'?renderMemberHome():current==='feed'?`<div class="standalone-feed">${feedPromotion()}<div class="public-feed-layout"><div>${renderFeed()}</div>${featuredTools()}</div></div>`:current==='sync'?renderLeagueConnect():
 current==='dashboard'&&fixtureMode?dashboard():current==='start'&&fixtureMode?renderStartSit(roster):current==='waiver'&&fixtureMode?waiver():
 ['dashboard','start','waiver','team','matchup','trade'].includes(current)?renderLeagueView(current):`<div class="page"><section class="card"><h1>Coming soon</h1><p>This tool is not available yet. Explore the tools available today.</p><p><a href="${base}">My Playbook</a> · <a href="/nfl/discover/rankings/">Rankings</a> · <a href="/draft/">Draft Simulator</a></p></section></div>`;
app.innerHTML=current==='home'?home():shell(mainContent,['memberhome','feed','sync','start-comparison','rankings','projections','points-allowed','calendar','injuries','news','draft','mock'].includes(current));
document.title=current==='home'?'Fantasy Pulse':({'post-game':'The Post-Game',transactions:'Transactions',playing:'Are They Playing?',home:'Fantasy Pulse',memberhome:'Fantasy Pulse Home',feed:'Content Feed',sync:'League Sync',team:'My Team',matchup:'Matchup',start:'Start Sit Assistant',waiver:'Waiver Central',dashboard:'My Playbook - Dashboard'}[current]||'Fantasy Pulse')+' | Fantasy Pulse';
if(current==='rankings'){if(adpPage)bindAdp(route,new URLSearchParams(location.search));else bindRankings(route);}
if(current==='player-list'){document.title='Top '+(playerListType==='taken'?'Taken':'Available')+' Players | Fantasy Pulse';bindPlayerList(playerListType);}
if(current==='waiver-assistant'){document.title='Waiver Assistant | Fantasy Pulse';bindWaiverAssistant();}
if(current==='start-comparison')bindStartComparison();
if(recapKind)bindLeagueRecap(recapKind);
if(current==='playing')bindPlaying(route);
if(current==='market')bindMarketValues(route);
if(current==='calendar')bindCalendar(calendarPosition);
if(current==='injuries')bindInjuries();
if(current==='planner')bindWaiverPlanner();
if(current==='news')bindNews(newsCategory,new URLSearchParams(location.search));
if(current==='mock')bindMockDraft();
if(current==='projections')bindProjections(projectionPosition);
if(current==='points-allowed')bindPointsAllowed(new URLSearchParams(location.search));
let previousFocus;
function showDialog(title, content) {
 previousFocus=document.activeElement;
 const backdrop=document.createElement('div');backdrop.className='dialog-backdrop';
 backdrop.innerHTML=`<section class="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><header><h2 id="dialog-title">${escapeHtml(title)}</h2><button data-action="close-dialog" aria-label="Close dialog">×</button></header>${content}</section>`;
 document.body.append(backdrop);$('button',backdrop).focus();
 backdrop.addEventListener('click',e=>{if(e.target===backdrop)closeDialog();});
}
function closeDialog(){ $('.dialog-backdrop')?.remove();previousFocus?.focus(); }
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')closeDialog();
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();searchDialog();}
 const dialog=$('.dialog');if(dialog&&e.key==='Tab'){
  const controls=[...dialog.querySelectorAll('a,button,input,select,[tabindex="0"]')].filter(e=>!e.disabled&&e.getClientRects().length);const first=controls[0],last=controls.at(-1);
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
 }
});
function searchDialog(){showDialog('Search',`<input type="search" id="tool-search" placeholder="Search tools" aria-label="Search tools"><div id="search-results"></div>`);renderSearch('');$('#tool-search').focus();$('#tool-search').addEventListener('input',e=>renderSearch(e.target.value));}
function renderSearch(query){const tools=[['Dashboard',base],...groups.flatMap(([,links])=>links.map(([n,h])=>[n,h.startsWith('/')?h:base+h]))];$('#search-results').innerHTML=tools.filter(([n])=>n.toLowerCase().includes(query.toLowerCase())).map(([n,h])=>`<a class="side-link" href="${h}">${n}</a>`).join('')||'<p class="empty">No tools found.</p>';}
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-action]');if(!button)return;
 const action=button.dataset.action;
 if(action==='close-dialog')closeDialog();
 if(action==='search')searchDialog();
 if(action==='home-menu'){const open=$('.home-nav')?.classList.toggle('home-menu-open') ?? false;button.setAttribute('aria-expanded',String(open));}
 if(action==='home-cookie'){if ($('.home-cookie')) $('.home-cookie').hidden=true;localStorage.setItem('fpHomeCookieDismissed','1');}
 if(action==='consent'){if ($('#consent')) $('#consent').hidden=true;if(['home','rankings','calendar','planner'].includes(current))sessionStorage.setItem('rankingsConsent','1');}
 if(action==='menu'){const target=$('.global-shell')||$('.sidebar');const open=target.classList.toggle(target.classList.contains('global-shell')?'menu-open':'open');button.setAttribute('aria-expanded',open);}
 if(action==='league'){const saved=readConnectedLeague();showDialog('League Selector',saved?`<h3>Fantasy Leagues</h3><a class="side-link" href="${base}my-team.php">${escapeHtml(saved.name||'Sleeper League')}</a><a class="side-link" href="/myleagues/league-sync/">Sync another league →</a>`:'<a class="side-link" href="/myleagues/league-sync/">Sync Your League →</a>');}
 if(action==='notifications')showDialog('Notifications','<p class="empty">No new notifications.</p>');
 if(action==='account')showDialog('My Account',`<p>Accounts and premium features are coming soon.</p><a class="side-link" href="/myleagues/league-sync/">Connect a league</a>`);
 if(action==='favorites')showDialog('Favorites','<p class="empty">Your favorite tools will appear here.</p>');
 if(action==='experts')openExpertPicker(showDialog);
});
document.querySelectorAll('[data-tab]').forEach(button=>button.addEventListener('click',()=>{
 document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-selected',b===button));
 const tab=button.dataset.tab;
 $('#suggestion-content').innerHTML=tab==='Lineup'?`<h3>Lineup Suggestions</h3><p>Start Caleb Williams over Jordan Love.</p><a href="${paths.start}">View Start/Sit Assistant →</a>`:tab==='Waiver'?`<h3>Waiver Suggestions</h3><p>Add Minnesota Vikings. Drop Washington Commanders.</p><a href="${paths.waiver}">View Waiver Central →</a>`:`<h3>Trade Suggestions</h3><a href="${base}trade-central.php">View Trade Central →</a>`;
}));
if(current==='start'&&fixtureMode)bindStartSit(showDialog);
bindLeagueConnect();
bindLeagueView();
const targets=[['T. Shough','NO','QB14','QB'],['M. Penix Jr.','ATL','QB16','QB'],['M. Willis','MIA','QB17','QB'],['A. Rodgers','PIT','QB18','QB']];
function renderTargets(position){$('#waiver-targets').innerHTML=targets.filter(p=>position==='Overall'||p[3]===position).map(([name,team,rank])=>`<div class="side-group"><h3>${name} <small style="font-weight:400">${team} : ${rank}</small></h3></div>`).join('')||'<p class="empty">No available targets in this position.</p>';}
if(current==='waiver' && fixtureMode && $('#waiver-targets'))renderTargets('Overall');
document.querySelectorAll('[data-position]').forEach(button=>button.addEventListener('click',()=>{document.querySelectorAll('[data-position]').forEach(b=>b.setAttribute('aria-pressed',b===button));renderTargets(button.dataset.position);}));
document.querySelectorAll('[data-period]').forEach(button=>button.addEventListener('click',()=>{document.querySelectorAll('[data-period]').forEach(b=>b.setAttribute('aria-pressed',b===button));}));

bindCommunity(showDialog);
