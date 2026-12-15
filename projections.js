export const projectionsHub = '/nfl/discover/research/';
export const projectionPositions = ['QB','RB','WR','TE','FLEX','K','DST'];
export const projectionFormats = { HALF: 'Half PPR', STD: 'Standard', PPR: 'PPR' };

export function getProjectionPosition(path) {
  return projectionPositions.find(position => path === projectionPath(position));
}
function projectionPath(position) {
  return '/nfl/projections/' + position.toLowerCase() + '.php';
}
function projectionQuery(scoring, period) {
  const query = new URLSearchParams();
  if (scoring !== 'HALF') query.set('scoring', scoring);
  if (period === 'draft') query.set('week', 'draft');
  return query.size ? '?' + query : '';
}

export function renderProjections(position, query) {
  const scoring = Object.hasOwn(projectionFormats, query.get('scoring')) ? query.get('scoring') : 'HALF';
  const period = query.get('week') === 'draft' ? 'draft' : 'weekly';
  const tabs = projectionPositions.map(pos => `<a class="side-link${pos === position ? ' active' : ''}"
    href="${projectionPath(pos) + projectionQuery(scoring, period)}">${pos}</a>`).join('');
  return `<section class="page market-page projections-page">
    <header class="page-header"><div><h1 id="projection-title">${position ? 'Fantasy Football Projections' : 'Fantasy Football Research'}</h1>
      <p id="projection-subtitle">${position ? 'Public consensus projections preview' : 'NFL projections by position'}</p></div></header>
    <nav class="market-formats" aria-label="Projection position">${tabs}</nav>
    ${position ? `<section class="card market-card">
      <div class="rankings-filter">
        <label>Period <select id="projection-period"><option value="weekly"${period === 'weekly' ? ' selected' : ''}>Weekly</option>
        <option value="draft"${period === 'draft' ? ' selected' : ''}>Draft</option></select></label>
        ${['RB','WR','TE','FLEX'].includes(position) ? `<label>Scoring <select id="projection-scoring">${Object.entries(projectionFormats).map(([id,label]) =>
          `<option value="${id}"${id === scoring ? ' selected' : ''}>${label}</option>`).join('')}</select></label>` : ''}
        <label>Search players <input id="projection-search" type="search" disabled></label>
      </div>
      <p id="projection-status" role="status">Loading live projections…</p>
      <div class="rankings-table-wrap"><table aria-labelledby="projection-title"><thead id="projection-columns"></thead><tbody id="projection-rows"></tbody></table></div>
      <p><a href="https://www.fantasypros.com${projectionPath(position) + projectionQuery(scoring, period)}">Source FantasyPros</a></p>
    </section>` : `<a class="side-link" href="${pointsAllowedPath}">Fantasy Points Allowed</a> <a class="side-link" href="/nfl/matchups/qb.php">Matchup Calendar</a> <a class="side-link" href="/nfl/players/injuries.php">NFL Injuries</a> <a class="side-link" href="/nfl/injury-news.php">Injury News</a>`}
  </section>`;
}

export async function bindProjections(position) {
  if (!position) return;
  const period = document.querySelector('#projection-period');
  const scoring = document.querySelector('#projection-scoring');
  const search = document.querySelector('#projection-search');
  const status = document.querySelector('#projection-status');
  const rows = document.querySelector('#projection-rows');
  const head = document.querySelector('#projection-columns');
  const navigate = () => location.assign(projectionPath(position) + projectionQuery(scoring?.value ?? 'HALF', period.value));
  period.addEventListener('change', navigate);
  scoring?.addEventListener('change', navigate);
  try {
    const query = new URLSearchParams({ position, period: period.value, scoring: scoring?.value ?? 'HALF' });
    const response = await fetch('/api/projections?' + query);
    if (!response.ok) throw new Error('Projections unavailable');
    const data = await response.json();
    document.querySelector('#projection-title').textContent = data.title;
    document.querySelector('#projection-subtitle').textContent = data.subtitle;
    if (data.groups.reduce((count, group) => count + group.span, 0) === data.fields.length) {
      const groupRow = head.insertRow();
      for (const group of data.groups) {
        const cell = document.createElement('th');
        cell.scope = 'colgroup';
        cell.colSpan = group.span;
        cell.textContent = group.label;
        groupRow.append(cell);
      }
    }
    const header = head.insertRow();
    for (const field of data.fields) {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = field.label;
      header.append(cell);
    }
    function render() {
      const query = search.value.trim().toLowerCase();
      const selected = data.rows.filter(row => row.name.toLowerCase().includes(query));
      rows.replaceChildren(...selected.map(player => {
        const row = document.createElement('tr');
        row.insertCell().textContent = player.name + (player.team ? ' · ' + player.team : '');
        player.stats.forEach((value, index) => {
          const decimals = data.fields[index + 1].decimals;
          row.insertCell().textContent = value == null ? '—' : typeof value === 'number' ? value.toFixed(decimals) : value;
        });
        return row;
      }));
      status.textContent = `${selected.length} of ${data.rows.length} players in the public preview`;
    }
    search.disabled = false;
    search.addEventListener('input', render);
    render();
  } catch {
    status.textContent = 'Live projections are temporarily unavailable.';
  }
}

export const pointsAllowedPath = '/nfl/points-allowed.php';
const allowedPositions = ['QB','RB','WR','TE','K','DST'];

export function renderPointsAllowed() {
  return `<section class="page market-page">
    <header class="page-header"><div><h1 id="allowed-title">Fantasy Points Allowed</h1><p id="allowed-subtitle"></p></div></header>
    <section class="card market-card">
      <div class="rankings-filter">
        <label>Season <select id="allowed-season" disabled><option value="">Current season</option></select></label>
        <label>Position <select id="allowed-position">${allowedPositions.map(position => `<option>${position}</option>`).join('')}</select></label>
        <p id="allowed-status" role="status">Loading live points allowed…</p>
      </div>
      <div class="rankings-table-wrap"><table aria-labelledby="allowed-title"><thead>
        <tr><th scope="col">Team</th><th scope="col">Rank</th><th scope="col">Points Allowed per Game</th></tr>
      </thead><tbody id="allowed-rows"></tbody></table></div>
      <p><a href="https://www.fantasypros.com${pointsAllowedPath}">Source FantasyPros</a></p>
    </section>
  </section>`;
}

export async function bindPointsAllowed(query) {
  const season = document.querySelector('#allowed-season');
  const position = document.querySelector('#allowed-position');
  const status = document.querySelector('#allowed-status');
  const rows = document.querySelector('#allowed-rows');
  try {
    const year = query.get('year') ?? '';
    const response = await fetch('/api/points-allowed?' + new URLSearchParams({ year }));
    if (!response.ok) throw new Error('Points allowed unavailable');
    const report = await response.json();
    document.querySelector('#allowed-title').textContent = report.title;
    document.querySelector('#allowed-subtitle').textContent = report.subtitle;
    for (const value of report.seasons) {
      const option = new Option(value, value);
      season.add(option);
    }
    season.value = year;
    season.disabled = false;
    season.addEventListener('change', () => location.assign(pointsAllowedPath +
      (season.value ? '?' + new URLSearchParams({ year: season.value }) : '')));
    function render() {
      const key = position.value.toLowerCase();
      const teams = report.teams.filter(team => team.stats[key]?.rank != null)
        .sort((a, b) => a.stats[key].rank - b.stats[key].rank);
      rows.replaceChildren(...teams.map(team => {
        const row = document.createElement('tr');
        const value = team.stats[key];
        row.insertCell().textContent = team.name;
        row.insertCell().textContent = value.rank;
        row.insertCell().textContent = value.points?.toFixed(1) ?? '—';
        if (value.matchup === 'easy') row.cells[2].className = 'points-allowed-easy';
        if (value.matchup === 'tough') row.cells[2].className = 'points-allowed-tough';
        return row;
      }));
      status.textContent = `${teams.length} teams in the public preview`;
    }
    position.addEventListener('change', render);
    render();
  } catch {
    status.textContent = 'Live points allowed are temporarily unavailable.';
  }
}
