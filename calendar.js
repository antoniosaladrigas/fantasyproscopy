export const calendarPositions = ['QB','RB','WR','TE','K','DST'];
const pathFor = position => '/nfl/matchups/' + position.toLowerCase() + '.php';
export const getCalendarPosition = path => calendarPositions.find(position => pathFor(position) === path);

export function renderCalendar(position) {
  return `<section class="page market-page calendar-page">
    <header class="page-header"><div><h1 id="calendar-title">Matchup Calendar</h1><p>NFL opponents and weekly matchup ratings</p></div></header>
    <nav class="market-formats" aria-label="Calendar position">${calendarPositions.map(name =>
      `<a class="side-link${name === position ? ' active' : ''}" href="${pathFor(name)}">${name}</a>`).join('')}</nav>
    <section class="card market-card">
      <div class="rankings-filter"><label>Search players <input type="search" id="calendar-search" disabled></label>
        <p id="calendar-status" role="status">Loading live matchups…</p></div>
      <div class="rankings-table-wrap"><table aria-labelledby="calendar-title"><thead><tr>
        <th scope="col">ECR</th><th scope="col">Player</th>${Array.from({ length: 18 }, (_, index) =>
          `<th scope="col" aria-label="Week ${index + 1}">${index + 1}</th>`).join('')}
      </tr></thead><tbody id="calendar-rows"></tbody></table></div>
      <p><a href="https://www.fantasypros.com${pathFor(position)}">Source FantasyPros</a></p>
    </section>
  </section>`;
}

export async function bindCalendar(position) {
  const search = document.querySelector('#calendar-search');
  const status = document.querySelector('#calendar-status');
  const body = document.querySelector('#calendar-rows');
  try {
    const response = await fetch('/api/matchup-calendar?' + new URLSearchParams({ position }));
    if (!response.ok) throw new Error('Calendar unavailable');
    const { year, rows } = await response.json();
    document.querySelector('#calendar-title').textContent = year + ' Matchup Calendar';
    function render() {
      const selected = rows.filter(player => player.name.toLowerCase().includes(search.value.trim().toLowerCase()));
      body.replaceChildren(...selected.map(player => {
        const row = document.createElement('tr');
        row.insertCell().textContent = player.rank;
        row.insertCell().textContent = player.name + (player.team ? ' · ' + player.team : '');
        for (const game of player.games) {
          const cell = row.insertCell();
          cell.textContent = game.opponent ?? '—';
          if (game.stars) {
            const rating = document.createElement('small');
            rating.textContent = game.stars + '/5';
            rating.setAttribute('aria-label', game.stars + ' out of 5 stars');
            cell.append(rating);
            if (game.stars >= 4) cell.className = 'points-allowed-easy';
            if (game.stars <= 2) cell.className = 'points-allowed-tough';
          }
        }
        return row;
      }));
      status.textContent = `${selected.length} ${selected.length === 1 ? 'player' : 'players'}`;
    }
    search.disabled = false;
    search.addEventListener('input', render);
    render();
  } catch {
    status.textContent = 'Live matchup calendar is temporarily unavailable.';
  }
}
