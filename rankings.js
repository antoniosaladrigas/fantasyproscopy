import { getRankingPage, groupLinks, positionLinks, scoringLinks } from './ranking-routes.js';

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
  const current = getRankingPage(route);
  const labels = {
    Weekly: 'Weekly Rankings',
    'Rest of Season': 'Rest of Season Rankings',
    Draft: 'Draft Rankings',
    Dynasty: 'Dynasty Rankings',
    'Waiver Wire': 'Waiver Wire Rankings',
  };
  const list = groupLinks();
  const group = (title, names) => `<details class="side-group" ${names.includes(current?.group) || title === 'In-Season' ? 'open' : ''}>
    <summary>${title}</summary>${list.filter(([,name]) => names.includes(name)).map(([url,name]) =>
      `<a class="side-link${name === current?.group ? ' active' : ''}" href="${url}">${labels[name]}</a>`).join('')}
  </details>`;
  return `<aside class="sidebar rankings-sidebar" aria-label="Rankings navigation">
    <div class="section-title"><h2>Rankings</h2><span>NFL</span></div>
    <nav class="side-scroll">
      <a class="side-link" href="/nfl/discover/rankings/">NFL Rankings Home</a>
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
  const weekly = page?.group === 'Weekly';
  return `<section class="page rankings-page">
    <header class="rankings-heading">
      <h1 id="rankings-heading">Fantasy Football${page ? ' ' + page.group : ''} Rankings</h1>
      ${page ? '<h2 id="rankings-title">Expert Consensus Rankings</h2>' : ''}
    </header>
    ${page ? `<section class="rankings-card">
      <div class="rankings-controls">
        ${routePicker('Rankings', groupLinks(), page.group)}
        ${routePicker('Scoring', scoringLinks(page), page.scoring)}
        ${weekly ? '<label>View<select id="rankings-view"><option value="overview">Overview</option><option value="consensus">Consensus</option></select></label>' : ''}
        <label>My Leagues<button class="rankings-league" data-action="league">⟳ &nbsp; Select League ⌄</button></label>
      </div>
      ${weekly ? `<nav class="rankings-position-links" aria-label="Weekly position">${links(positionLinks(page), page.position)}</nav>` : ''}
      <div class="rankings-filter">
        <label>Search players <input type="search" id="rankings-search" disabled></label>
        ${weekly ? '' : `<label>Position <select id="rankings-position" disabled>${['All','QB','RB','WR','TE','K','DST'].map(position =>
          `<option>${position}</option>`).join('')}</select></label>`}
        <p id="rankings-status" role="status">Loading live rankings…</p>
      </div>
      <div class="rankings-table-wrap"><table aria-labelledby="rankings-title">
        <thead><tr id="rankings-columns"></tr></thead><tbody id="rankings-rows"></tbody>
      </table></div>
      <p><a href="https://www.fantasypros.com${route}">Source FantasyPros</a></p>
    </section>` : `<nav aria-label="Ranking type">${links(groupLinks())}</nav>`}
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
    if (data.week && getRankingPage(route).group === 'Weekly') {
      document.querySelector('#rankings-heading').textContent = `Fantasy Football Rankings - Week ${data.week} (${data.year})`;
    }
    const date = data.updatedAt ? new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium', timeZone: 'America/New_York',
    }).format(data.updatedAt * 1000) : data.updated;
    document.querySelector('#rankings-title').textContent = `Consensus of ${data.experts} Experts - ${date}`;
    const render = () => {
      const selected = columns[view?.value ?? 'consensus'];
      const query = search.value.trim().toLowerCase();
      const players = data.players.filter(player =>
        (!position || position.value === 'All' || player.position === position.value) && player.name.toLowerCase().includes(query));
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
            cell.textContent = player[key] ?? '—';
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
          team.textContent = player.team ? ` (${player.team})` : '';
          cell.append(full, short, team);
        }
        return row;
      }));
      status.textContent = `${players.length} players`;
    };
    search.disabled = false;
    search.addEventListener('input', render);
    if (position) {
      position.disabled = false;
      position.addEventListener('change', render);
    }
    view?.addEventListener('change', render);
    render();
  } catch {
    status.textContent = 'Live rankings are temporarily unavailable. Reload to try again.';
  }
}
