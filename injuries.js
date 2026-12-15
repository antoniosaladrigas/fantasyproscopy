export const injuryReportPath = '/nfl/players/injuries.php';

export function renderInjuries() {
  return `<section class="page market-page injury-page">
    <header class="page-header"><div><h1>NFL Injuries</h1><p>Player Injury and Status Updates</p></div></header>
    <section class="card market-card">
      <div class="rankings-filter">
        <label>Position <select id="injury-position" disabled><option value="">All Positions</option></select></label>
        <label>Status <select id="injury-status" disabled><option value="">All Statuses</option></select></label>
        <label>Search players <input type="search" id="injury-search" disabled></label>
        <a href="/nfl/injury-news.php">Latest Injury News</a><p id="injury-message" role="status">Loading live injury report…</p>
      </div>
      <div id="injury-groups"></div>
      <p><a href="https://www.fantasypros.com${injuryReportPath}">Source FantasyPros</a></p>
    </section>
  </section>`;
}

export async function bindInjuries() {
  const position = document.querySelector('#injury-position');
  const status = document.querySelector('#injury-status');
  const search = document.querySelector('#injury-search');
  const message = document.querySelector('#injury-message');
  const container = document.querySelector('#injury-groups');
  try {
    const response = await fetch('/api/injuries');
    if (!response.ok) throw new Error('Injury report unavailable');
    const { groups } = await response.json();
    for (const group of groups) position.add(new Option(group.position, group.position));
    const statuses = new Set(groups.flatMap(group => group.players.map(player => player.status)).filter(Boolean));
    for (const label of [...statuses].sort()) status.add(new Option(label, label));

    function render() {
      const query = search.value.trim().toLowerCase();
      const sections = [];
      let count = 0;
      for (const group of groups) {
        if (position.value && group.position !== position.value) continue;
        const players = group.players.filter(player => (!status.value || player.status === status.value) &&
          (player.name + ' ' + player.team).toLowerCase().includes(query));
        if (!players.length) continue;
        count += players.length;
        const section = document.createElement('section');
        section.className = 'injury-group rankings-table-wrap';
        const heading = document.createElement('h2');
        heading.textContent = group.position;
        const table = document.createElement('table');
        table.setAttribute('aria-label', 'Injured ' + group.position);
        const header = table.createTHead().insertRow();
        for (const name of ['Player', 'Status', 'Injury', 'ECR']) {
          const cell = document.createElement('th');
          cell.scope = 'col';
          cell.textContent = name;
          header.append(cell);
        }
        const body = table.createTBody();
        for (const player of players) {
          const row = body.insertRow();
          const link = document.createElement('a');
          link.href = 'https://www.fantasypros.com' + player.path;
          link.textContent = player.name;
          row.insertCell().append(link, player.team ? ' · ' + player.team : '');
          for (const value of [player.status, player.injury, player.rank]) row.insertCell().textContent = value || '—';
        }
        section.append(heading, table);
        sections.push(section);
      }
      container.replaceChildren(...sections);
      message.textContent = count ? `${count} ${count === 1 ? 'player' : 'players'}` : 'No injuries match these filters.';
    }
    position.disabled = status.disabled = search.disabled = false;
    position.addEventListener('change', render);
    status.addEventListener('change', render);
    search.addEventListener('input', render);
    render();
  } catch {
    message.textContent = 'The live injury report is temporarily unavailable.';
  }
}
