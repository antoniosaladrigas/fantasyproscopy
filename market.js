export const marketBase = '/nfl/myplaybook/trade-market-values/';
export const marketFormats = {
  std: 'Standard',
  'half-ppr': 'Half PPR',
  ppr: 'PPR',
  dynasty: 'Dynasty',
};

export function getMarketFormat(path) {
  if (!path.startsWith(marketBase)) return null;
  const format = path.slice(marketBase.length).replace(/\/$/, '') || 'std';
  return Object.hasOwn(marketFormats, format) ? format : null;
}

export function renderMarketValues(path) {
  const format = getMarketFormat(path);
  return `<section class="page market-page">
    <header class="page-header"><div><h1>Trade Values</h1><p>Compare player market values from real trades.</p></div></header>
    <nav aria-label="Trade value format" class="market-formats">${Object.entries(marketFormats).map(([id, label]) =>
      `<a class="side-link${id === format ? ' active' : ''}" href="${marketBase + id}"${id === format ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
    <section class="card market-card">
      <div class="rankings-filter">
        <label>Search players <input type="search" id="market-search" disabled></label>
        <label>Position <select id="market-position" disabled>${['All','QB','RB','WR','TE','K','DST'].map(position => `<option>${position}</option>`).join('')}</select></label>
        <p id="market-status" role="status">Loading live trade values…</p>
      </div>
      <div class="rankings-table-wrap"><table aria-label="Trade market values"><thead>
      <tr><th scope="col">Player</th><th scope="col">Position</th><th scope="col">Market</th><th scope="col">Market History</th></tr>
      </thead><tbody id="market-rows"></tbody></table></div>
      <p><a href="https://www.fantasypros.com${marketBase + format}">Source FantasyPros</a></p>
    </section>
  </section>`;
}

export async function bindMarketValues(path) {
  const status = document.querySelector('#market-status');
  const search = document.querySelector('#market-search');
  const position = document.querySelector('#market-position');
  const rows = document.querySelector('#market-rows');
  try {
    const response = await fetch('/api/trade-market?' + new URLSearchParams({ format: getMarketFormat(path) }));
    if (!response.ok) throw new Error('Market values unavailable');
    const { players } = await response.json();
    function render() {
      const query = search.value.trim().toLowerCase();
      const selected = players.filter(player => (position.value === 'All' || position.value === player.position) &&
        player.name.toLowerCase().includes(query));
      rows.replaceChildren(...selected.map(player => {
        const row = document.createElement('tr');
        for (const text of [player.name, [player.position, player.team].filter(Boolean).join(' · '), player.value,
          player.previous == null ? '—' : `${player.previous} → ${player.value}`]) {
          row.insertCell().textContent = text;
        }
        return row;
      }));
      status.textContent = `${selected.length} ${selected.length === 1 ? 'player' : 'players'}`;
    }
    search.disabled = position.disabled = false;
    search.addEventListener('input', render);
    position.addEventListener('change', render);
    render();
  } catch {
    status.textContent = 'Live market values are temporarily unavailable.';
  }
}
