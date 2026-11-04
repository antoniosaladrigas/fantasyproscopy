import { loadConnectedLeagueSnapshot, readConnectedLeague } from './league-sync.js';
import { getRankingPage, groupLinks, scoringLinks } from './ranking-routes.js';

const mockPath = '/football/mock-draft-simulator/settings/';
export function isDraftLanding(path) {
  return path === '/draft/' || path === '/football/';
}
export function isMockDraft(path) {
  return path === mockPath || path === '/football/mock-draft-simulator/';
}

export function renderDraftLanding() {
  return `<section class="page draft-landing">
    <header><h1>The Ultimate Cheat Code for Your Draft</h1><p>Get ready for fantasy football with Draft Wizard.</p>
      <div class="draft-hero-actions"><a class="primary" href="/myleagues/league-sync/">Sync Your League</a><a class="primary" href="${mockPath}">Try a Mock Draft</a></div>
      <p><a href="#draft-tools">View our Football Draft Software »</a></p>
      <a href="${mockPath}"><img src="https://cdn.fantasypros.com/csw/images/dw_draftroom_nfl_2024_top.png" alt="Open Draft Simulator"></a>
    </header>
    <section id="draft-tools"><h2>Fantasy Football Draft Tools</h2><div class="draft-tools">
      <a class="card" href="${mockPath}"><h3>Draft Simulator</h3><p>Practice a snake draft with live rankings.</p></a>
      <a class="card" href="/nfl/rankings/consensus-cheatsheets.php"><h3>Draft Rankings</h3><p>Explore expert consensus rankings by scoring format.</p></a>
      <a class="card" href="/nfl/projections/qb.php?week=draft"><h3>Draft Projections</h3><p>Compare preseason stat projections.</p></a>
      <a class="card" href="/myleagues/league-sync/"><h3>Sync Your League</h3><p>Connect a Sleeper league to My Playbook.</p></a>
    </div></section>
  </section>`;
}

const defaultRoster = { QB: 1, RB: 2, WR: 3, TE: 1, FLEX: 0, K: 1, DST: 1, BN: 6 };
const extraSlots = { SUPER_FLEX: 0, REC_FLEX: 0, WRRB_FLEX: 0 };
const slotLabels = { BN: 'Bench', SUPER_FLEX: 'Superflex', REC_FLEX: 'WR/TE Flex', WRRB_FLEX: 'WR/RB Flex' };
const slotEligibility = {
  FLEX: ['RB', 'WR', 'TE'],
  SUPER_FLEX: ['QB', 'RB', 'WR', 'TE'],
  REC_FLEX: ['WR', 'TE'],
  WRRB_FLEX: ['WR', 'RB'],
};

function rosterInputs(counts) {
  return Object.entries(counts).map(([slot, count]) =>
    `<label>${slotLabels[slot] ?? slot}<input type="number" data-mock-slot="${slot}" min="0" max="30" value="${count}" required></label>`).join('');
}

export function renderMockDraft() {
  return `<section class="page mock-draft">
    <form class="mock-settings">
      <header class="mock-config-heading"><h1>Draft Configuration</h1><p>Customize your mock draft settings below</p></header>
      <section class="mock-league-import" aria-labelledby="mock-import-heading">
        <h2 id="mock-import-heading">Sync Your League Settings From</h2>
        <button type="button" data-import-mock-league>Use Synced League Settings</button>
        <a href="/myleagues/league-sync/">Sync Your League</a><p id="mock-league-status" role="status"></p>
      </section>
      <div class="mock-detail-groups">
        <fieldset><legend>Scoring</legend>
          ${['Standard', 'PPR', 'Half PPR'].map(scoring =>
            `<label><input type="radio" name="scoring" value="${scoring}"${scoring === 'Half PPR' ? ' checked' : ''}> ${scoring}</label>`).join('')}
        </fieldset>
        <fieldset><legend>Draft Type</legend>
          <label><input type="radio" name="draftType" value="snake" checked> Snake</label>
          <label><input type="radio" name="draftType" value="linear"> Linear</label>
          <label><input type="checkbox" name="thirdRoundReversal"> Third-round reversal</label>
        </fieldset>
      </div>
      <div class="mock-detail-selects">
        <label># of Teams <select name="teams">${[8,10,12,14].map(value => `<option${value === 12 ? ' selected' : ''}>${value}</option>`).join('')}</select></label>
        <label>Draft Position <select name="seat"></select></label>
        <button type="button" data-randomize-seat>Randomize</button>
        <label>Rounds <select name="rounds">${[8,10,12,15,16].map(value => `<option${value === 15 ? ' selected' : ''}>${value}</option>`).join('')}</select></label>
      </div>
      <fieldset class="mock-roster-settings"><legend>Roster Positions</legend>
        <div class="mock-roster-inputs">${rosterInputs(defaultRoster)}</div>
        <details><summary>Show More Positions</summary><div class="mock-roster-inputs">${rosterInputs(extraSlots)}</div></details>
      </fieldset>
      <footer class="mock-config-actions"><a href="/draft/">Draft Wizard</a><button class="primary" type="submit">Start Draft</button></footer>
      <p role="status"></p>
    </form>
    <section class="mock-room" hidden>
      <header class="mock-room-header"><h2><img src="https://images.fantasypros.com/images/branding/fantasypros-icon-fullcolor-dark-bg.svg" width="38" height="38" alt="">Draft Simulator</h2>
        <label>Search players <input id="mock-search" type="search"></label>
        <p role="status" id="mock-turn"></p><button type="button" data-auto-draft>Auto Draft</button><button type="button" data-toggle-picks aria-expanded="false" aria-controls="mock-picks-panel">Show Picks</button><button type="button" data-new-draft>New Draft</button>
      </header>
      <div class="mock-room-columns">
        <section class="card mock-rankings-panel">
          <nav aria-label="Player lists" class="mock-room-tabs">
            <button type="button" data-mock-list="rankings" aria-pressed="true">Rankings</button>
            <button type="button" data-mock-list="teams" aria-pressed="false">Teams</button>
            <button type="button" data-mock-list="queue" aria-pressed="false">Queue</button>
          </nav>
          <div data-mock-player-panel>
            <div class="mock-list-heading"><h2 id="mock-list-heading">Rankings</h2>
              <label class="mock-show-drafted"><input id="mock-show-drafted" type="checkbox"> Show Drafted</label></div>
            <label>Position <select id="mock-position">${['All','QB','RB','WR','TE','K','DST'].map(position => `<option>${position}</option>`).join('')}</select></label>
            <div class="mock-player-list"></div>
          </div>
          <div data-mock-teams-panel hidden>
            <h2>Teams</h2>
            <label>View roster <select id="mock-team"></select></label>
            <ul class="mock-team-roster" aria-label="Drafted players by roster slot"></ul>
          </div>
        </section>
        <section class="card mock-suggestions-panel">
          <nav class="mock-room-tabs" aria-label="Draft views">
            <button type="button" data-draft-view="suggestions" aria-pressed="true">Suggestions</button>
            <button type="button" data-draft-view="sheets" aria-pressed="false">Cheat Sheets</button>
            <button type="button" data-draft-view="board" aria-pressed="false">Draft Board</button>
            <button type="button" data-draft-view="results" aria-pressed="false" hidden>Draft Analysis</button>
          </nav>
          <div data-draft-panel="suggestions">
          <h2>Suggestions</h2>
          <p class="mock-suggestion-note">Highest-ranked available players who fit your roster.</p>
          <div class="mock-suggestions"></div>
          <h2>Your Team</h2><ol class="mock-roster"></ol></div>
          <div data-draft-panel="sheets" hidden>
            <h2>Cheat Sheets</h2>
            <div class="mock-sheet-controls">
              <span id="mock-sheet-source">Latest FantasyPros ECR</span>
              <label>Players <select id="mock-sheet-limit"><option value="20">Top 20</option><option value="40">Top 40</option><option value="60">Top 60</option></select></label>
              <label><input type="checkbox" id="mock-sheet-hide-tiers"> Hide Tiers</label>
              <label><input type="checkbox" id="mock-sheet-hide-drafted"> Hide Drafted</label>
            </div>
            <div class="mock-sheet-grid"></div>
          </div>
          <div data-draft-panel="results" hidden>
            <h2>Draft Analysis</h2>
            <p>Review your roster and compare each pick with the FantasyPros consensus rank used in this mock.</p>
            <div class="mock-result-summary"></div>
            <h3>Pick Analysis</h3>
            <div class="mock-grid-wrap"><table class="mock-result-table" aria-label="Your draft picks">
              <thead><tr><th scope="col">Pick</th><th scope="col">Player</th><th scope="col">Slot</th><th scope="col">ECR</th><th scope="col">Rank vs. Pick</th></tr></thead>
              <tbody></tbody></table></div>
          </div>
          <div data-draft-panel="board" hidden><h2>Draft Board</h2><div class="mock-grid-wrap"></div></div>
        </section>
        <section class="card mock-picks-panel" id="mock-picks-panel" hidden><h2>Picks</h2><ol class="mock-board" aria-label="Draft Board"></ol></section>
      </div>
    </section>
  </section>`;
}

export function snakeSeat(pick, teams, thirdRoundReversal = false) {
  const round = Math.floor(pick / teams);
  const offset = pick % teams;
  const directionRound = thirdRoundReversal && round >= 2 ? round - 1 : round;
  return directionRound % 2 ? teams - offset : offset + 1;
}

export function bindMockDraft() {
  const form = document.querySelector('.mock-settings');
  const room = document.querySelector('.mock-room');
  const seatPicker = form.elements.seat;
  const roundPicker = form.elements.rounds;
  const slotInputs = [...form.querySelectorAll('[data-mock-slot]')];
  const message = form.querySelector(':scope > [role="status"]');
  const search = room.querySelector('#mock-search');
  const list = room.querySelector('.mock-player-list');
  const showDrafted = room.querySelector('#mock-show-drafted');
  const teamPicker = room.querySelector('#mock-team');
  const teamRoster = room.querySelector('.mock-team-roster');
  const suggestions = room.querySelector('.mock-suggestions');
  const positionFilter = room.querySelector('#mock-position');
  const queue = new Set();
  let activeList = 'rankings';
  const board = room.querySelector('.mock-board');
  const grid = room.querySelector('.mock-grid-wrap');
  const sheets = room.querySelector('.mock-sheet-grid');
  const sheetLimit = room.querySelector('#mock-sheet-limit');
  const hideTiers = room.querySelector('#mock-sheet-hide-tiers');
  const hideDrafted = room.querySelector('#mock-sheet-hide-drafted');
  const autoDraft = room.querySelector('[data-auto-draft]');
  const resultsButton = room.querySelector('[data-draft-view="results"]');
  const picksToggle = room.querySelector('[data-toggle-picks]');
  const picksPanel = room.querySelector('#mock-picks-panel');
  let activeView = 'suggestions';
  const roster = room.querySelector('.mock-roster');
  const turn = room.querySelector('#mock-turn');
  let players = [];
  let picks = [];
  let settings;
  const add = (parent, tag, value) => {
    const node = document.createElement(tag);
    node.textContent = value;
    parent.append(node);
    return node;
  };

  function setRounds(rounds) {
    if (![...roundPicker.options].some(option => Number(option.value) === rounds)) roundPicker.add(new Option(rounds, rounds));
    roundPicker.value = rounds;
  }
  function readSlots() {
    return slotInputs.flatMap(input => Array.from({ length: Number(input.value) }, () => input.dataset.mockSlot));
  }
  function setBenchForRounds() {
    const starters = readSlots().filter(slot => slot !== 'BN').length;
    if (Number(roundPicker.value) < starters) setRounds(starters);
    slotInputs.find(input => input.dataset.mockSlot === 'BN').value = Number(roundPicker.value) - starters;
  }
  for (const input of slotInputs) {
    input.addEventListener('change', () => {
      const count = readSlots().length;
      if (count >= 1 && count <= 30) setRounds(count);
    });
  }
  roundPicker.addEventListener('change', setBenchForRounds);

  function seatOptions() {
    seatPicker.replaceChildren(...Array.from({ length: Number(form.elements.teams.value) },
      (_, index) => new Option(index + 1, index + 1)));
  }
  const nextSeat = () => settings.type === 'linear' ? picks.length % settings.teams + 1
    : snakeSeat(picks.length, settings.teams, settings.thirdRoundReversal);
  function take(player) {
    picks.push({ player, seat: nextSeat() });
    queue.delete(player.id);
    players = players.filter(candidate => candidate.id !== player.id);
  }
  function advance(auto = false) {
    while (players.length && picks.length < settings.total && (auto || nextSeat() !== settings.seat)) {
      const seat = nextSeat();
      const team = picks.filter(pick => pick.seat === seat).map(pick => pick.player);
      const fits = player => assignDraftRoster([...team, player], settings.slots).has(player);
      const preferred = seat === settings.seat
        ? [...queue].map(id => players.find(player => player.id === id)).find(player => player && fits(player))
        : null;
      take(preferred ?? players.find(fits) ?? players[0]);
    }
  }
  function playerRow(parent, player, canQueue, draftedSeat) {
    const item = add(parent, 'div', '');
    if (!canQueue && /^\d+$/.test(String(player.id))) {
      const image = document.createElement('img');
      image.src = `https://images.fantasypros.com/images/players/nfl/${player.id}/headshot/70x70.png`;
      image.alt = '';
      image.width = image.height = 70;
      item.append(image);
    }
    const details = add(item, 'span', '');
    add(details, 'strong', player.name);
    add(details, 'small', [player.positionRank ?? player.position, player.team, 'Overall ' + player.rank].filter(Boolean).join(' · '));
    if (draftedSeat) {
      item.className = 'mock-ranked-drafted';
      add(item, 'small', 'Drafted · Team ' + draftedSeat);
      return;
    }
    const button = add(item, 'button', 'Draft');
    button.setAttribute('aria-label', 'Draft ' + player.name);
    button.addEventListener('click', () => { take(player); advance(); render(); });
    if (canQueue) {
      const queued = queue.has(player.id);
      const queueButton = add(item, 'button', queued ? '★' : '☆');
      queueButton.setAttribute('aria-label', 'Queue ' + player.name);
      queueButton.setAttribute('aria-pressed', String(queued));
      queueButton.addEventListener('click', () => {
        if (queued) queue.delete(player.id);
        else queue.add(player.id);
        render();
        list.querySelectorAll('[aria-pressed]').forEach(control => {
          if (control.getAttribute('aria-label') === 'Queue ' + player.name) control.focus();
        });
      });
    }
  }
  function render() {
    const complete = picks.length >= settings.total || !players.length;
    autoDraft.disabled = complete;
    const showResults = complete && resultsButton.hidden;
    resultsButton.hidden = !complete;
    turn.textContent = complete ? 'Draft complete' : `You’re on the clock · Round ${Math.floor(picks.length / settings.teams) + 1} · Pick ${picks.length + 1}`;
    list.replaceChildren();
    suggestions.replaceChildren();
    const query = search.value.trim().toLowerCase();
    const own = picks.filter(pick => pick.seat === settings.seat).map(pick => pick.player);
    if (activeList === 'teams') renderTeam();
    else {
      const includeDrafted = activeList === 'rankings' && showDrafted.checked;
      const pool = includeDrafted ? settings.rankedPlayers : players;
      const draftedSeats = includeDrafted ? new Map(picks.map(pick => [pick.player.id, pick.seat])) : new Map();
      const filtered = pool.filter(player => (activeList === 'rankings' || queue.has(player.id)) &&
        (positionFilter.value === 'All' || positionFilter.value === player.position) && player.name.toLowerCase().includes(query));
      for (const player of filtered.slice(0, 60)) playerRow(list, player, true, draftedSeats.get(player.id));
      if (!filtered.length) add(list, 'p', activeList === 'queue' ? 'No queued players match these filters.' : 'No players match these filters.');
    }
    if (!complete) {
      const fits = [];
      for (const player of players) {
        if (assignDraftRoster([...own, player], settings.slots).has(player)) fits.push(player);
        if (fits.length === 4) break;
      }
      for (const player of fits) playerRow(suggestions, player, false);
      if (!fits.length) add(suggestions, 'p', 'No available players fit an open roster spot.');
    }
    board.replaceChildren();
    roster.replaceChildren();
    const assigned = assignDraftRoster(own, settings.slots);
    for (const [index, pick] of picks.entries()) {
      add(board, 'li', `${index + 1}. Team ${pick.seat} · ${pick.player.name}`);
      if (pick.seat === settings.seat) add(roster, 'li', pick.player.name + ' · ' + (assigned.get(pick.player) ?? 'Unassigned'));
    }
    board.scrollTop = board.scrollHeight;
    if (activeView === 'board') renderGrid();
    if (activeView === 'sheets') renderSheets();
    if (showResults) selectView('results');
  }
  form.elements.teams.addEventListener('change', seatOptions);
  seatOptions();
  const reversal = form.elements.thirdRoundReversal;
  const updateReversal = () => { reversal.disabled = form.elements.draftType.value === 'linear'; };
  for (const radio of form.elements.draftType) radio.addEventListener('change', updateReversal);
  form.querySelector('[data-randomize-seat]').addEventListener('click', () => {
    seatPicker.selectedIndex = Math.floor(Math.random() * seatPicker.options.length);
  });
  const importButton = form.querySelector('[data-import-mock-league]');
  const leagueStatus = form.querySelector('#mock-league-status');
  const connection = readConnectedLeague();
  if (!connection) {
    importButton.disabled = true;
    leagueStatus.textContent = 'Sync a supported league to import its settings.';
  }
  importButton.addEventListener('click', async () => {
    const controls = [...form.elements].filter(control => !control.disabled);
    controls.forEach(control => { control.disabled = true; });
    leagueStatus.textContent = 'Loading synced league settings…';
    try {
      const snapshot = await loadConnectedLeagueSnapshot(connection);
      const roster = snapshot.rosters.find(roster => roster.ownerId === connection.userId || roster.coOwnerIds.includes(connection.userId));
      if (!roster) {
        throw new Error('Your roster was not found in this league.');
      }
      const { teamCount, scoringSettings, name } = snapshot.league;
      const scoring = new Map([[0,'Standard'],[0.5,'Half PPR'],[1,'PPR']]).get(scoringSettings.rec ?? 0);
      if (!Number.isInteger(teamCount) || teamCount < 4 || teamCount > 20 || !scoring) {
        throw new Error('This league’s team count or reception scoring is outside the supported formats.');
      }
      const teamSelect = form.elements.teams;
      if (![...teamSelect.options].some(option => Number(option.value) === teamCount)) {
        teamSelect.add(new Option(teamCount, teamCount));
      }
      teamSelect.value = teamCount;
      form.elements.scoring.value = scoring;
      seatOptions();
      let draft = null;
      if (snapshot.league.draftId) {
        try {
          const response = await fetch('/api/leagues/sleeper/draft?' + new URLSearchParams({ league_id: connection.leagueId }),
            { signal: AbortSignal.timeout(10000) });
          if (response.ok) draft = await response.json();
        } catch {
          // League settings are still usable when draft details are unavailable.
        }
      }
      const imported = applyDraftOrder(draft, roster, connection.userId, teamCount);
      if (imported.seat) seatPicker.value = imported.seat;
      if (imported.type) form.elements.draftType.value = imported.type;
      if (imported.thirdRoundReversal !== undefined) form.elements.thirdRoundReversal.checked = imported.thirdRoundReversal;
      const rosterSlots = snapshot.league.rosterPositions.filter(slot => !['IR', 'TAXI'].includes(slot));
      if (rosterSlots.length && rosterSlots.length <= 30 &&
          rosterSlots.every(slot => slotInputs.some(input => input.dataset.mockSlot === slot))) {
        for (const input of slotInputs) input.value = rosterSlots.filter(slot => slot === input.dataset.mockSlot).length;
        setRounds(rosterSlots.length);
      }
      if (imported.rounds) {
        if (readSlots().filter(slot => slot !== 'BN').length > imported.rounds) {
          for (const input of slotInputs) input.value = 0;
        }
        setRounds(imported.rounds);
        setBenchForRounds();
      }
      const details = [imported.seat && 'Pick ' + imported.seat, imported.rounds && imported.rounds + ' rounds',
        imported.thirdRoundReversal && 'Third-round reversal'].filter(Boolean);
      leagueStatus.textContent = [name, teamCount + ' teams', scoring, ...details].join(' · ') +
        (imported.seat && imported.rounds ? '' : '. Choose any missing draft settings for practice.');
    } catch (error) {
      leagueStatus.textContent = error.message || 'Unable to load league settings.';
    } finally {
      controls.forEach(control => { control.disabled = false; });
      updateReversal();
    }
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const [standard] = groupLinks().find(([, label]) => label === 'Draft');
    const path = scoringLinks(getRankingPage(standard)).find(([, label]) => label === form.elements.scoring.value)[0];
    const teams = Number(form.elements.teams.value);
    const seat = Number(seatPicker.value);
    const slots = readSlots();
    if (slots.length < 1 || slots.length > 30) {
      message.textContent = 'Choose between 1 and 30 roster spots.';
      return;
    }
    const total = teams * slots.length;
    const type = form.elements.draftType.value;
    const thirdRoundReversal = type === 'snake' && reversal.checked;
    const controls = [...form.elements].filter(control => !control.disabled);
    controls.forEach(control => { control.disabled = true; });
    message.textContent = 'Loading live draft rankings…';
    try {
      const response = await fetch('/api/rankings?' + new URLSearchParams({ path }));
      if (!response.ok) throw new Error('Draft rankings unavailable');
      const data = await response.json();
      const unique = new Map(data.players.filter(player => player.id != null && ['QB','RB','WR','TE','K','DST'].includes(player.position))
        .map(player => [player.id, player]));
      players = [...unique.values()].sort((a, b) => a.rank - b.rank);
      if (players.length < total) throw new Error('Insufficient draft rankings');
      settings = { teams, seat, total, slots, type, thirdRoundReversal, rankedPlayers: players };
      picks = [];
      form.hidden = true;
      room.hidden = false;
      search.value = '';
      positionFilter.value = 'All';
      showDrafted.checked = false;
      teamPicker.replaceChildren(...Array.from({ length: teams }, (_, index) => {
        const team = index + 1;
        return new Option(team === seat ? 'Your Team' : 'Team ' + team, team, team === seat, team === seat);
      }));
      queue.clear();
      selectList('rankings');
      sheetLimit.value = '20';
      hideTiers.checked = hideDrafted.checked = false;
      resultsButton.hidden = true;
      selectView('suggestions');
      advance();
      render();
      search.focus();
    } catch {
      message.textContent = 'Live draft rankings are temporarily unavailable.';
    } finally {
      controls.forEach(control => { control.disabled = false; });
      updateReversal();
    }
  });
  function renderGrid() {
    const table = document.createElement('table');
    table.setAttribute('aria-label', 'Draft board by round and team');
    const header = table.createTHead().insertRow();
    for (const label of ['Round', ...Array.from({ length: settings.teams }, (_, index) => 'Team ' + (index + 1))]) {
      add(header, 'th', label).scope = 'col';
    }
    const body = table.createTBody();
    const rounds = settings.total / settings.teams;
    for (let round = 0; round < rounds; round++) {
      const row = body.insertRow();
      add(row, 'th', round + 1).scope = 'row';
      const roundPicks = picks.slice(round * settings.teams, (round + 1) * settings.teams);
      for (let seat = 1; seat <= settings.teams; seat++) {
        const pick = roundPicks.find(item => item.seat === seat);
        const cell = row.insertCell();
        cell.textContent = pick ? pick.player.name : '—';
        if (seat === settings.seat) cell.className = 'mock-own-pick';
      }
    }
    grid.replaceChildren(table);
  }

  function renderSheets() {
    const query = search.value.trim().toLowerCase();
    const drafted = new Set(picks.map(pick => pick.player.id));
    const eligible = settings.rankedPlayers.filter(player =>
      (!hideDrafted.checked || !drafted.has(player.id)) && player.name.toLowerCase().includes(query));
    const columns = ['Overall', 'QB', 'RB', 'WR', 'TE', 'K', 'DST'].map(position => {
      const section = document.createElement('section');
      add(section, 'h3', position);
      const list = add(section, 'ul', '');
      const rows = eligible.filter(player => position === 'Overall' || player.position === position).slice(0, Number(sheetLimit.value));
      let tier = null;
      for (const player of rows) {
        if (!hideTiers.checked && player.tier && player.tier !== tier) {
          const label = add(list, 'li', 'Tier ' + player.tier);
          label.className = 'mock-sheet-tier';
          if (position !== 'Overall') label.setAttribute('aria-label', 'Overall tier ' + player.tier);
          tier = player.tier;
        }
        const row = add(list, 'li', '');
        const rank = position === 'Overall' ? player.rank : player.positionRank;
        add(row, 'small', String(rank ?? '—'));
        add(row, 'strong', player.name);
        add(row, 'small', player.team ?? '');
        if (drafted.has(player.id)) {
          row.className = 'mock-sheet-drafted';
          add(row, 'span', 'Drafted').className = 'sr-only';
        }
      }
      if (!rows.length) add(list, 'li', 'No matching players');
      return section;
    });
    sheets.replaceChildren(...columns);
  }

  function renderResults() {
    const own = picks.flatMap((pick, index) => pick.seat === settings.seat ? [{ player: pick.player, number: index + 1 }] : []);
    const assigned = assignDraftRoster(own.map(pick => pick.player), settings.slots);
    const starterSlots = settings.slots.filter(slot => slot !== 'BN').length;
    const startersFilled = [...assigned.values()].filter(slot => slot !== 'BN').length;
    const summary = room.querySelector('.mock-result-summary');
    summary.replaceChildren();
    for (const [label, value] of [['Players Drafted', own.length], ['Starter Slots Filled', startersFilled + ' / ' + starterSlots],
      ['Unassigned Players', own.length - assigned.size]]) {
      const metric = add(summary, 'div', '');
      add(metric, 'strong', String(value));
      add(metric, 'span', label);
    }
    const body = room.querySelector('.mock-result-table tbody');
    body.replaceChildren();
    for (const { player, number } of own) {
      const row = body.insertRow();
      const delta = number - player.rank;
      const change = delta > 0 ? delta + ' later' : delta < 0 ? -delta + ' earlier' : 'At rank';
      for (const value of [number, player.name, slotLabels[assigned.get(player)] ?? assigned.get(player) ?? 'Unassigned', player.rank, change]) {
        row.insertCell().textContent = value;
      }
    }
  }

  function selectView(view) {
    activeView = view;
    for (const button of room.querySelectorAll('[data-draft-view]')) {
      button.setAttribute('aria-pressed', String(button.dataset.draftView === view));
    }
    for (const panel of room.querySelectorAll('[data-draft-panel]')) panel.hidden = panel.dataset.draftPanel !== view;
    if (view === 'board') renderGrid();
    if (view === 'sheets') renderSheets();
    if (view === 'results') renderResults();
  }
  for (const button of room.querySelectorAll('[data-draft-view]')) {
    button.addEventListener('click', () => selectView(button.dataset.draftView));
  }
  picksToggle.addEventListener('click', () => {
    picksPanel.hidden = !picksPanel.hidden;
    picksToggle.setAttribute('aria-expanded', String(!picksPanel.hidden));
    picksToggle.textContent = picksPanel.hidden ? 'Show Picks' : 'Hide Picks';
  });
  for (const control of [sheetLimit, hideTiers, hideDrafted]) control.addEventListener('change', renderSheets);
  autoDraft.addEventListener('click', () => { advance(true); render(); resultsButton.focus(); });

  function renderTeam() {
    const team = Number(teamPicker.value);
    const teamPlayers = picks.filter(pick => pick.seat === team).map(pick => pick.player);
    const assigned = assignDraftRoster(teamPlayers, settings.slots);
    const groups = new Map();
    for (const player of teamPlayers) {
      const slot = assigned.get(player) ?? 'Unassigned';
      if (!groups.has(slot)) groups.set(slot, []);
      groups.get(slot).push(player);
    }
    teamRoster.replaceChildren();
    for (const slot of settings.slots) {
      const player = groups.get(slot)?.shift();
      const item = add(teamRoster, 'li', '');
      add(item, 'strong', slotLabels[slot] ?? slot);
      add(item, 'span', player?.name ?? 'Open');
    }
    for (const player of groups.get('Unassigned') ?? []) {
      const item = add(teamRoster, 'li', '');
      add(item, 'strong', 'Unassigned');
      add(item, 'span', player.name);
    }
  }

  function selectList(name) {
    activeList = name;
    room.querySelector('[data-mock-player-panel]').hidden = name === 'teams';
    room.querySelector('[data-mock-teams-panel]').hidden = name !== 'teams';
    room.querySelector('.mock-show-drafted').hidden = name !== 'rankings';
    room.querySelector('#mock-list-heading').textContent = name === 'rankings' ? 'Rankings' : 'Queue';
    for (const button of room.querySelectorAll('[data-mock-list]')) {
      button.setAttribute('aria-pressed', String(button.dataset.mockList === name));
    }
  }
  for (const button of room.querySelectorAll('[data-mock-list]')) {
    button.addEventListener('click', () => { selectList(button.dataset.mockList); render(); });
  }
  positionFilter.addEventListener('change', render);
  showDrafted.addEventListener('change', render);
  teamPicker.addEventListener('change', renderTeam);
  search.addEventListener('input', render);
  room.querySelector('[data-new-draft]').addEventListener('click', () => {
    room.hidden = true;
    form.hidden = false;
    message.textContent = '';
    form.elements.teams.focus();
  });
}

export function applyDraftOrder(draft, roster, userId, teamCount) {
  if (!['snake','linear'].includes(draft?.type) || draft.teams !== teamCount) return {};
  const mappedSlot = Object.entries(draft.slots).find(([, rosterId]) => rosterId === roster.id)?.[0];
  const seat = mappedSlot ? Number(mappedSlot) : draft.order[roster.ownerId] ?? draft.order[userId];
  return {
    type: draft.type,
    thirdRoundReversal: draft.type === 'snake' && draft.thirdRoundReversal === true,
    seat: Number.isInteger(seat) && seat >= 1 && seat <= teamCount ? seat : null,
    rounds: Number.isInteger(draft.rounds) && draft.rounds >= 1 && draft.rounds <= 30 ? draft.rounds : null,
  };
}

export function assignDraftRoster(players, slots) {
  const occupants = [];
  // Place a player, moving an existing occupant when another eligible slot is open.
  function place(player, seen) {
    for (const [index, slot] of slots.entries()) {
      if (seen.has(index) || !(slot === 'BN' || slot === player.position || slotEligibility[slot]?.includes(player.position))) continue;
      seen.add(index);
      if (!occupants[index] || place(occupants[index], seen)) {
        occupants[index] = player;
        return true;
      }
    }
    return false;
  }
  // Fill exact positions first so an earlier flex placement cannot displace a specialist.
  const orderedSlots = [...slots].sort((a, b) => Number(a === 'BN') - Number(b === 'BN') ||
    Number(Boolean(slotEligibility[a])) - Number(Boolean(slotEligibility[b])));
  slots = orderedSlots;
  // Place better-ranked players last so they can take a starter slot from a lower-ranked player.
  const byRank = [...players].sort((a, b) => (b.rank ?? Infinity) - (a.rank ?? Infinity));
  for (const player of byRank) place(player, new Set());
  return new Map(occupants.flatMap((player, index) => [[player, slots[index]]]));
}
