import { buildOwnership } from './lineup-advice.js';
import { adpHome, getAdpPage } from './adp-routes.js';
import { loadConnectedLeagueSnapshot, readConnectedLeague } from './league-sync.js';
import { getRankingPage, getRankingsSport, rankingsHome, sportLinks, groupLinks, positionLinks, scoringLinks } from './ranking-routes.js';

const sportNames = { NFL: 'Football', MLB: 'Baseball', NBA: 'Basketball', NHL: 'Hockey' };

const columns = {
  overview: [['rank','RK'], ['player','Player Name'],
    ['opponent','OPP'], ['matchupStars','MATCHUP'], ['grade','START/SIT'], ['projectedPoints','PROJ. FPTS']],
  consensus: [['rank','RK'], ['name','Player Name'], ['team','TEAM'], ['positionRank','POS'],
    ['best','BEST'], ['worst','WORST'], ['average','AVG.'], ['deviation','STD DEV']],
};

function links(entries, active) {
  return entries.map(([url, label]) => `<a class="side-link${active === label ? ' active' : ''}" href="${url}"${active === label ? ' aria-current="page"' : ''}>${label}</a>`).join('');
}

export function renderRankingsSidebar(route) {
  const adp = getAdpPage(route);
  const current = getRankingPage(route);
  const sport = adp?.sport ?? getRankingsSport(route) ?? 'NFL';
  const labels = {
    Weekly: 'Weekly Rankings',
    'Rest of Season': 'Rest of Season Rankings',
    Draft: 'Draft Rankings',
    Dynasty: 'Dynasty Rankings',
    'Waiver Wire': 'Waiver Wire Rankings',
  };
  const list = groupLinks(sport);
  const group = (title, names) => `<details class="side-group" ${names.includes(current?.group) || title === 'In-Season' || (adp && title === 'Draft') ? 'open' : ''}>
    <summary>${title}</summary>${list.filter(([,name]) => names.includes(name)).map(([url,name]) =>
      `<a class="side-link${name === current?.group ? ' active' : ''}" href="${url}">${labels[name]}</a>`).join('')}
      ${title === 'Draft' ? `<a class="side-link${adp ? ' active' : ''}" href="${adpHome(sport)}">Average Draft Position (ADP)</a>` : ''}
  </details>`;
  return `<aside class="sidebar rankings-sidebar" aria-label="Rankings navigation">
    <div class="section-title"><h2>Rankings</h2>${routePicker('Sport', sportLinks(), sport)}</div>
    <nav class="side-scroll">
      <a class="side-link" href="${rankingsHome(sport)}">${sport} Rankings Home</a>
      ${group('In-Season', ['Weekly','Rest of Season','Waiver Wire'])}
      ${group('Dynasty', ['Dynasty'])}
      ${group('Draft', ['Draft'])}
    </nav>
  </aside>`;
}

function routePicker(label, entries, selected) {
  return `<label>${label}<select data-rankings-route aria-label="${label}">${entries.map(([url, name]) =>
    `<option value="${url}"${name === selected ? ' selected' : ''}>${name}</option>`).join('')}</select></label>`;
}

export function renderRankings(route) {
  const page = getRankingPage(route);
  const sport = getRankingsSport(route) ?? 'NFL';
  const football = sport === 'NFL';
  const weekly = page?.group === 'Weekly';
  return `<section class="page rankings-page">
    <header class="rankings-heading">
      <div class="rankings-mobile-sport">${routePicker('Sport', sportLinks(), sport)}</div>
      <h1 id="rankings-heading">Fantasy ${sportNames[sport]}${page ? ' ' + page.group : ''} Rankings</h1>
      ${page ? '<h2 id="rankings-title">Expert Consensus Rankings</h2>' : ''}
      ${weekly ? '<button id="pick-ranking-experts" class="primary" disabled>Pick Experts</button>' : ''}
    </header>
    ${sport === 'NBA' && page?.scoring === 'Roto/Categories' ? '<aside class="rankings-scoring-note"><strong>What is Roto/Categories scoring?</strong><p>Teams compete across individual statistical categories rather than one combined points total.</p></aside>' : ''}
    ${page ? `<section class="rankings-card">
      <div class="rankings-controls">
        ${routePicker('Rankings', groupLinks(sport, page), page.group)}
        ${sport === 'NHL' ? '' : routePicker('Scoring', scoringLinks(page), page.scoring)}
        ${weekly ? '<label>View<select id="rankings-view"><option value="overview">Overview</option><option value="consensus">Consensus</option></select></label>' : ''}
        <label>My Leagues<button class="rankings-league" data-action="league" ${football ? '' : 'disabled'}>⟳ &nbsp; Select League ⌄</button></label>
        <label>Availability<select id="rankings-availability" disabled>
          <option value="all">All Players</option><option value="available">Available</option>
          <option value="rostered">Rostered</option><option value="mine">My Team</option>
        </select></label>
        <p id="rankings-league-status" role="status"></p>
      </div>
      ${weekly || !football ? `<nav class="rankings-position-links" aria-label="${weekly ? 'Weekly position' : 'Position'}">${links(positionLinks(page), page.position)}</nav>` : ''}
      <div class="rankings-filter">
        <label>Search players <input type="search" id="rankings-search" disabled></label>
        ${weekly || !football ? '' : `<label>Position <select id="rankings-position" disabled>${['All','QB','RB','WR','TE','K','DST'].map(position =>
          `<option>${position}</option>`).join('')}</select></label>`}
        <p id="rankings-status" role="status">Loading live rankings…</p>
      </div>
      <div class="rankings-table-wrap"><table aria-labelledby="rankings-title">
        <thead><tr id="rankings-columns"></tr></thead><tbody id="rankings-rows"></tbody>
      </table></div>
      <p><a href="https://www.fantasypros.com${route}">Source FantasyPros</a></p>
    </section>` : `<nav aria-label="Ranking type">${links(groupLinks(sport))}</nav>`}
  </section>`;
}

export async function bindRankings(route) {
  for (const control of document.querySelectorAll('[data-rankings-route]')) {
    control.addEventListener('change', () => location.assign(control.value));
  }
  const status = document.querySelector('#rankings-status');
  if (!status) return;
  const search = document.querySelector('#rankings-search');
  const position = document.querySelector('#rankings-position');
  const view = document.querySelector('#rankings-view');
  const head = document.querySelector('#rankings-columns');
  const body = document.querySelector('#rankings-rows');
  try {
    const response = await fetch('/api/rankings?' + new URLSearchParams({ path: route }));
    if (!response.ok) throw new Error('Rankings unavailable');
    const data = await response.json();
    const page = getRankingPage(route);
    if (page.sport !== 'NFL') {
      const season = ['NBA','NHL'].includes(page.sport) ? `${data.year}-${String(Number(data.year) + 1).slice(-2)}` : data.year;
      document.querySelector('#rankings-heading').textContent = `Fantasy ${sportNames[page.sport]} ${page.group} Rankings (${season})`;
    }
    if (data.week && getRankingPage(route).group === 'Weekly') {
      document.querySelector('#rankings-heading').textContent = `Fantasy Football Rankings - Week ${data.week} (${data.year})`;
    }
    const date = data.updatedAt ? new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium', timeZone: 'America/New_York',
    }).format(data.updatedAt * 1000) : data.updated;
    document.querySelector('#rankings-title').textContent = `Consensus of ${data.experts} Experts${data.availableExperts ? ` (${data.availableExperts} available)` : ''} - ${date}`;
    const availability = document.querySelector('#rankings-availability');
    let getOwnership = () => null;
    const render = () => {
      const selected = page.sport === 'NFL' ? columns[view?.value ?? 'consensus'] : [
        ['rank','RK'], ['player','Player Name'], ...(page.sport === 'NBA' ? [] : [['positionRank','POS']]),
        ['best','BEST'], ['worst','WORST'], ['average','AVG.'], ['deviation','STD.DEV'], ['adpDifference','ECR VS ADP'],
      ];
      const query = search.value.trim().toLowerCase();
      const players = data.players.filter(player =>
        (!position || position.value === 'All' || player.position === position.value) && player.name.toLowerCase().includes(query) &&
        (availability.value === 'all' || matchesAvailability(getOwnership(player), availability.value)));
      head.replaceChildren(...selected.map(([, label]) => {
        const cell = document.createElement('th');
        cell.scope = 'col';
        cell.textContent = label;
        return cell;
      }));
      body.replaceChildren(...players.map(player => {
        const row = document.createElement('tr');
        for (const [key] of selected) {
          const cell = row.insertCell();
          if (key === 'matchupStars' && Number.isInteger(player.matchupStars)) {
            const stars = document.createElement('span');
            stars.className = 'matchup-stars';
            stars.setAttribute('role', 'img');
            stars.setAttribute('aria-label', `${player.matchupStars} out of 5 stars`);
            const filled = document.createElement('span');
            filled.textContent = '★'.repeat(player.matchupStars);
            stars.append(filled, '★'.repeat(5 - player.matchupStars));
            cell.append(stars);
            continue;
          }
          if (key !== 'player') {
            const value = player[key];
            cell.textContent = key === 'adpDifference' && Number.isFinite(value) ? (value > 0 ? '+' : '') + value :
              page.sport !== 'NFL' && ['average','deviation'].includes(key) && value != null && Number.isFinite(Number(value)) ? Number(value).toFixed(1) : value ?? '—';
            continue;
          }
          const full = document.createElement('span');
          full.className = 'rankings-player-full';
          full.textContent = player.name;
          const short = document.createElement('span');
          short.className = 'rankings-player-short';
          short.textContent = player.shortName || player.name;
          const team = document.createElement('span');
          team.className = 'rankings-player-team';
          team.textContent = player.team ? ` (${player.team}${page.sport === 'NBA' && player.positions.length ? ' - ' + player.positions.join(',') : ''})` : '';
          cell.append(full, short, team);
        }
        return row;
      }));
      status.textContent = `${players.length} ${players.length === 1 ? 'player' : 'players'}`;
    };
    const picker = document.querySelector('#pick-ranking-experts');
    if (picker && data.expertList.length) {
      const defaultTitle = document.querySelector('#rankings-title').textContent;
      const defaultPlayers = data.players;
      let selection = data.expertList.filter(expert => expert.included).map(expert => expert.id).slice(0, 32);
      picker.disabled = false;
      picker.addEventListener('click', () => openRankingExperts(data.expertList, selection, async ids => {
        const title = document.querySelector('#rankings-title');
        if (ids) {
          const result = await fetch('/api/rankings?' + new URLSearchParams({ path: route, experts: ids.join(',') }));
          if (!result.ok) throw new Error('Selected expert rankings are unavailable.');
          const custom = await result.json();
          data.players = custom.players;
          title.textContent = `Rankings calculated from ${custom.experts} selected experts`;
          selection = ids;
        } else {
          data.players = defaultPlayers;
          title.textContent = defaultTitle;
          selection = data.expertList.filter(expert => expert.included).map(expert => expert.id).slice(0, 32);
        }
        render();
      }));
    }
    search.disabled = false;
    search.addEventListener('input', render);
    if (position) {
      position.disabled = false;
      position.addEventListener('change', render);
    }
    view?.addEventListener('change', render);
    availability.addEventListener('change', render);
    render();
    if (page.sport === 'NFL') bindAvailability(data.year, ownership => { getOwnership = ownership; render(); });
    else document.querySelector('#rankings-league-status').textContent = `${page.sport} league sync is not available yet.`;
  } catch {
    status.textContent = 'Live rankings are temporarily unavailable. Reload to try again.';
  }
}

function openRankingExperts(experts, selection, apply) {
  const dialog = document.createElement('dialog');
  dialog.className = 'ranking-experts-dialog';
  dialog.setAttribute('aria-labelledby', 'ranking-experts-heading');
  dialog.innerHTML = `<form method="dialog">
    <header><h2 id="ranking-experts-heading">Pick Experts</h2><button value="cancel" aria-label="Close">×</button></header>
    <p>Ranks are averaged across available public expert lists for players in the published consensus.</p>
    <label>Search experts <input type="search" id="ranking-experts-search"></label>
    <button type="button" data-clear>Clear selection</button><div class="ranking-experts-list"></div>
    <p class="ranking-experts-status" role="status"></p>
    <footer><button type="button" data-reset>Latest ECR</button><button value="cancel">Cancel</button>
      <button class="primary" type="button" data-apply>Apply</button></footer>
  </form>`;
  const chosen = new Set(selection);
  const list = dialog.querySelector('.ranking-experts-list');
  const search = dialog.querySelector('input[type="search"]');
  const status = dialog.querySelector('[role="status"]');
  const applyButton = dialog.querySelector('[data-apply]');
  const resetButton = dialog.querySelector('[data-reset]');
  function updateCount() {
    applyButton.disabled = chosen.size === 0 || chosen.size > 32;
    status.textContent = `${chosen.size} selected · Choose up to 32 experts`;
  }
  function renderList() {
    const query = search.value.trim().toLowerCase();
    list.replaceChildren(...experts.filter(expert =>
      `${expert.name} ${expert.site ?? ''}`.toLowerCase().includes(query)).map(expert => {
      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = chosen.has(expert.id);
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) chosen.add(expert.id);
        else chosen.delete(expert.id);
        updateCount();
      });
      const name = document.createElement('strong');
      name.textContent = expert.name;
      const site = document.createElement('span');
      site.textContent = expert.site ?? '';
      const updated = document.createElement('span');
      updated.textContent = expert.updated ?? '';
      label.append(checkbox, name, site, updated);
      return label;
    }));
  }
  async function update(ids) {
    const form = dialog.querySelector('form');
    const controls = [...form.elements].filter(control => !control.disabled);
    controls.forEach(control => { control.disabled = true; });
    status.textContent = 'Loading rankings…';
    try {
      await apply(ids);
      dialog.close();
    } catch (error) {
      controls.forEach(control => { control.disabled = false; });
      status.textContent = error.message || 'Selected expert rankings are unavailable.';
    }
  }
  dialog.addEventListener('cancel', event => {
    if (resetButton.disabled) event.preventDefault();
  });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  search.addEventListener('input', renderList);
  dialog.querySelector('[data-clear]').addEventListener('click', () => {
    chosen.clear();
    renderList();
    updateCount();
  });
  applyButton.addEventListener('click', () => update([...chosen]));
  resetButton.addEventListener('click', () => update(null));
  renderList();
  updateCount();
  document.body.append(dialog);
  dialog.showModal();
  search.focus();
}

function matchesAvailability(ownership, filter) {
  return ownership === filter || (filter === 'rostered' && ownership === 'mine');
}

async function bindAvailability(year, onReady) {
  const status = document.querySelector('#rankings-league-status');
  const select = document.querySelector('#rankings-availability');
  const button = document.querySelector('.rankings-league');
  const connection = readConnectedLeague();
  if (!connection) {
    status.textContent = 'Sync a league to view player availability.';
    return;
  }
  status.textContent = 'Loading league availability…';
  try {
    const snapshot = await loadConnectedLeagueSnapshot(connection);
    if (String(snapshot.league.season) !== String(year)) {
      status.textContent = 'Sync a league from this rankings season to view availability.';
      return;
    }
    if (!snapshot.rosters.some(roster => roster.ownerId === connection.userId || roster.coOwnerIds.includes(connection.userId))) {
      throw new Error('Your team was not found in this league.');
    }
    button.textContent = snapshot.league.name + ' ⌄';
    select.disabled = false;
    status.textContent = '';
    onReady(buildOwnership(snapshot, connection.userId));
  } catch {
    status.textContent = 'League availability is temporarily unavailable.';
  }
}
