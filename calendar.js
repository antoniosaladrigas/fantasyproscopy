export const calendarPositions = ['QB','RB','WR','TE','K','DST'];
const pathFor = position => '/nfl/matchups/' + position.toLowerCase() + '.php';
export const getCalendarPosition = path => calendarPositions.find(position => pathFor(position) === path);

export function renderCalendar(position, mode) {
  return `<section class="page market-page calendar-page">
    <header class="calendar-heading">
      <div><h1 id="calendar-title">Matchup Calendar</h1><p>${position} ratings based on schedule-adjusted points allowed and rest-of-season rankings</p></div>
      <div class="calendar-actions"><button type="button" id="calendar-print" disabled>Print</button>
        <button type="button" id="calendar-export" disabled>Download data</button></div>
    </header>
    <section class="calendar-method"><h2>What is a fantasy football matchup calendar?</h2>
      <p>Compare weekly opponents by position. The ratings adjust for strength of schedule, with favorable matchups highlighted in green. <a href="https://www.fantasypros.com/nfl-matchup-ratings/">How matchup ratings work</a></p>
    </section>
    <nav class="market-formats" aria-label="Calendar position">${calendarPositions.map(name =>
      `<a class="side-link${name === position ? ' active' : ''}" href="${pathFor(name)}${mode === 'ranks' ? '?show=ranks' : ''}">${name}</a>`).join('')}</nav>
    <section class="card market-card">
      <div class="rankings-filter"><label>Search players <input type="search" id="calendar-search" disabled></label>
        <label>Display <select id="calendar-display"><option value="stars">Stars</option><option value="ranks"${mode === 'ranks' ? ' selected' : ''}>Defense Rank</option></select></label>
        <p id="calendar-status" role="status">Loading live matchups…</p></div><div class="calendar-legend"><span>Easy Matchup</span><span>Tough Matchup</span></div>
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
  const display = document.querySelector('#calendar-display');
  const download = document.querySelector('#calendar-export');
  const print = document.querySelector('#calendar-print');
  const status = document.querySelector('#calendar-status');
  const body = document.querySelector('#calendar-rows');
  try {
    const response = await fetch('/api/matchup-calendar?' + new URLSearchParams({ position }));
    if (!response.ok) throw new Error('Calendar unavailable');
    const { year, rows } = await response.json();
    document.querySelector('#calendar-title').textContent = year + ' Matchup Calendar';
    const filtered = () => rows.filter(player => player.name.toLowerCase().includes(search.value.trim().toLowerCase()));
    function render() {
      const selected = filtered();
      body.replaceChildren(...selected.map(player => {
        const row = document.createElement('tr');
        row.insertCell().textContent = player.rank;
        row.insertCell().textContent = player.name + (player.team ? ' · ' + player.team : '');
        for (const game of player.games) {
          const cell = row.insertCell();
          cell.textContent = game.opponent ?? '—';
          if (game.stars) {
            const rating = document.createElement('small');
            const label = display.value === 'ranks' ? defenseLabel(game) : game.stars + ' out of 5 stars';
            if (display.value === 'ranks') rating.textContent = label;
            else {
              rating.className = 'calendar-stars';
              const filled = document.createElement('span');
              filled.textContent = '★'.repeat(game.stars);
              rating.append(filled, '★'.repeat(5 - game.stars));
            }
            rating.setAttribute('aria-label', label);
            cell.append(rating);
            if (game.stars >= 4) cell.className = 'points-allowed-easy';
            if (game.stars <= 2) cell.className = 'points-allowed-tough';
          }
        }
        return row;
      }));
      status.textContent = `${selected.length} ${selected.length === 1 ? 'player' : 'players'}`;
    }
    search.disabled = download.disabled = print.disabled = false;
    display.addEventListener('change', () => {
      const url = new URL(location.href);
      if (display.value === 'ranks') url.searchParams.set('show', 'ranks');
      else url.searchParams.delete('show');
      history.replaceState(null, '', url);
      for (const link of document.querySelectorAll('.calendar-page nav a')) {
        const target = new URL(link.href);
        if (display.value === 'ranks') target.searchParams.set('show', 'ranks');
        else target.searchParams.delete('show');
        link.href = target.href;
      }
      render();
    });
    download.addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob([calendarCsv(filtered(), display.value)], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `matchup-calendar-${position.toLowerCase()}-${year}.csv`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    print.addEventListener('click', () => window.print());
    search.addEventListener('input', render);
    render();
  } catch {
    status.textContent = 'Live matchup calendar is temporarily unavailable.';
  }
}

function defenseLabel(game) {
  return game.defenseRank == null ? 'Rank unavailable' : 'Defense rank #' + game.defenseRank;
}

export function calendarCsv(rows, mode) {
  const escape = value => {
    const text = String(value ?? '');
    return '"' + (/^[=+\-@\t\r]/.test(text) ? "'" + text : text).replace(/"/g, '""') + '"';
  };
  const header = ['ECR', 'Player', 'Team', ...Array.from({ length: 18 }, (_, index) => 'Week ' + (index + 1))];
  const data = rows.map(player => [player.rank, player.name, player.team, ...player.games.map(game => {
    if (!game.opponent || !game.stars) return game.opponent ?? '';
    return game.opponent + ' (' + (mode === 'ranks' ? defenseLabel(game) : game.stars + '/5') + ')';
  })]);
  return [header, ...data].map(row => row.map(escape).join(',')).join('\r\n') + '\r\n';
}
