import { draftRankings } from './ranking-routes.js';

export function renderRankings(route) {
  const scoring = draftRankings[route];
  return `<section class="page rankings-page">
    <h1>${scoring ? 'Fantasy Football Draft Rankings' : 'Fantasy Football Rankings'}</h1>
    <nav aria-label="Draft scoring">${Object.entries(draftRankings).map(([url, label]) =>
      `<a class="side-link${route === url ? ' active' : ''}" href="${url}"${route === url ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
    ${scoring ? `<section class="card rankings-card">
      <h2 id="rankings-title">Expert Consensus Rankings</h2>
      <p id="rankings-status" role="status">Loading live rankings…</p>
      <label>Search players <input type="search" id="rankings-search" disabled></label>
      <label>Position <select id="rankings-position" disabled>${['All','QB','RB','WR','TE','K','DST'].map(position =>
        `<option>${position}</option>`).join('')}</select></label>
      <div class="rankings-table-wrap"><table aria-labelledby="rankings-title">
        <thead><tr>${['Rank','Player','Team','Pos','Best','Worst','Avg','Std Dev'].map(label =>
          `<th scope="col">${label}</th>`).join('')}</tr></thead><tbody id="rankings-rows"></tbody>
      </table></div>
      <p><a href="${'https://www.fantasypros.com' + route}">Source FantasyPros</a></p>
    </section>` : '<p>Select a scoring format to view live draft consensus rankings.</p>'}
  </section>`;
}

export async function bindRankings(route) {
  const status = document.querySelector('#rankings-status');
  if (!status) return;
  const search = document.querySelector('#rankings-search');
  const position = document.querySelector('#rankings-position');
  const body = document.querySelector('#rankings-rows');
  try {
    const response = await fetch('/api/rankings?' + new URLSearchParams({ path: route }));
    if (!response.ok) throw new Error('Rankings unavailable');
    const data = await response.json();
    document.querySelector('#rankings-title').textContent = `${data.year} Expert Consensus Rankings`;
    const render = () => {
      const query = search.value.trim().toLowerCase();
      const players = data.players.filter(player =>
        (position.value === 'All' || player.position === position.value) && player.name.toLowerCase().includes(query));
      body.replaceChildren(...players.map(player => {
        const row = document.createElement('tr');
        for (const value of [player.rank, player.name, player.team, player.positionRank, player.best,
          player.worst, player.average, player.deviation]) {
          row.insertCell().textContent = value ?? '—';
        }
        return row;
      }));
      status.textContent = `${players.length} players · ${data.experts} experts · Updated ${data.updated}`;
    };
    search.disabled = position.disabled = false;
    search.addEventListener('input', render);
    position.addEventListener('change', render);
    render();
  } catch {
    status.textContent = 'Live rankings are temporarily unavailable. Reload to try again.';
  }
}
