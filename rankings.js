import { getRankingPage, groupLinks, positionLinks, scoringLinks } from './ranking-routes.js';

const columns = {
  overview: [['rank','RK'], ['name','Player Name'], ['team','TEAM'], ['positionRank','POS'],
    ['opponent','OPP'], ['grade','START/SIT'], ['projectedPoints','PROJ. FPTS']],
  consensus: [['rank','RK'], ['name','Player Name'], ['team','TEAM'], ['positionRank','POS'],
    ['best','BEST'], ['worst','WORST'], ['average','AVG.'], ['deviation','STD DEV']],
};

function links(entries, active) {
  return entries.map(([url, label]) => `<a class="side-link${active === label ? ' active' : ''}" href="${url}"${active === label ? ' aria-current="page"' : ''}>${label}</a>`).join('');
}

export function renderRankings(route) {
  const page = getRankingPage(route);
  const weekly = page?.group === 'Weekly';
  return `<section class="page rankings-page">
    <nav aria-label="Ranking type">${links(groupLinks(), page?.group)}</nav>
    <h1 id="rankings-heading">Fantasy Football${page ? ' ' + page.group : ''} Rankings</h1>
    ${page ? `<section class="card rankings-card">
      <h2 id="rankings-title">Expert Consensus Rankings</h2>
      <div class="rankings-controls">
        <nav aria-label="Scoring">${links(scoringLinks(page), page.scoring)}</nav>
        ${weekly ? '<label>View <select id="rankings-view"><option value="overview">Overview</option><option value="consensus">Consensus</option></select></label>' : ''}
        <label>Search players <input type="search" id="rankings-search" disabled></label>
        ${weekly ? '' : `<label>Position <select id="rankings-position" disabled>${['All','QB','RB','WR','TE','K','DST'].map(position =>
          `<option>${position}</option>`).join('')}</select></label>`}
      </div>
      ${weekly ? `<nav aria-label="Weekly position">${links(positionLinks(page), page.position)}</nav>` : ''}
      <p id="rankings-status" role="status">Loading live rankings…</p>
      <div class="rankings-table-wrap"><table aria-labelledby="rankings-title">
        <thead><tr id="rankings-columns"></tr></thead><tbody id="rankings-rows"></tbody>
      </table></div>
      <p><a href="https://www.fantasypros.com${route}">Source FantasyPros</a></p>
    </section>` : '<p>Choose weekly, rest-of-season, draft, dynasty, or waiver wire consensus rankings.</p>'}
  </section>`;
}

export async function bindRankings(route) {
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
    document.querySelector('#rankings-title').textContent = `Consensus of ${data.experts} Experts - ${data.updated}`;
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
        for (const [key] of selected) row.insertCell().textContent = player[key] ?? '—';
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
