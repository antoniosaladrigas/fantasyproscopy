import { buildOwnership, playerKey } from './lineup-advice.js';
import { getRankingPage, groupLinks, positionLinks, scoringLinks } from './ranking-routes.js';

const positions = ['QB', 'RB', 'WR', 'TE', 'K', 'DST'];
const periods = { ros: 'Rest of Season', weekly: 'Weekly', dynasty: 'Dynasty' };

async function fetchRanks(path, snapshot, currentWeek) {
  const response = await fetch('/api/rankings?' + new URLSearchParams({ path }), { signal: AbortSignal.timeout(14000) });
  if (!response.ok) throw new Error('Rankings unavailable');
  const data = await response.json();
  if (String(data.year) !== String(snapshot.league.season) || (currentWeek && data.week !== snapshot.week)) {
    throw new Error('Rankings are unavailable for this league season or week.');
  }
  return data.players;
}

function pathFor(group, scoring) {
  const [path] = groupLinks().find(([, label]) => label === group);
  return scoringLinks(getRankingPage(path)).find(([, label]) => label === scoring)?.[0] ?? path;
}

export function renderWaiverCentral(week) {
  return `<div class="live-waiver" data-live-waiver>
    <section class="waiver-plan-banner"><div><small>${week ? 'Week ' + week : 'Team Hub'}</small><h2>Waiver Plan</h2></div><a href="/nfl/myplaybook/waiver-planner.php">Open Waiver Planner →</a></section>
    <section><h2>Position Ranks</h2>
      <div class="waiver-controls"><div role="group" aria-label="Ranking period">
        <button type="button" data-waiver-period="ros" aria-pressed="true">ROS</button>
        <button type="button" data-waiver-period="weekly" aria-pressed="false">Week ${week ?? '—'}</button>
        <button type="button" data-waiver-period="dynasty" aria-pressed="false">Dynasty</button>
      </div><p><span class="waiver-available">Available</span> <span class="waiver-mine">My Roster</span></p></div>
      <div class="waiver-ranks" aria-label="Position ranks"></div>
      <p class="waiver-rank-status" role="status"></p>
    </section>
    <section><h2>Top Waiver Targets</h2>
      <div class="waiver-controls" role="group" aria-label="Target position">
        ${['Overall', ...positions].map(position => `<button type="button" data-waiver-position="${position}" aria-pressed="${position === 'Overall'}">${position}</button>`).join('')}
      </div>
      <div class="waiver-target-list"></div>
      <p class="waiver-target-status" role="status"></p>
    </section>
    <section><h2>Waiver Suggestions</h2><p>Each suggestion compares one available target with a bench player at the same position.</p><div class="waiver-suggestions"></div><p class="waiver-suggestion-status" role="status"></p></section>
  </div>`;
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function selectPositionRows(players, position, ownership) {
  const rows = players.filter(player => player.position === position);
  const mine = rows.filter(player => ownership(player) === 'mine').slice(0, 7);
  const available = rows.filter(player => ownership(player) === 'available').slice(0, Math.max(0, 7 - mine.length));
  return [...mine, ...available].sort((a, b) => a.rank - b.rank);
}

export function bindWaiverCentral(root, snapshot, userId, roster) {
  const scoring = new Map([[0, 'Standard'], [0.5, 'Half PPR'], [1, 'PPR']]).get(snapshot.league.scoringSettings.rec ?? 0);
  const ownership = buildOwnership(snapshot, userId);
  const rankCards = root.querySelector('.waiver-ranks');
  const rankStatus = root.querySelector('.waiver-rank-status');
  const targets = root.querySelector('.waiver-target-list');
  const targetStatus = root.querySelector('.waiver-target-status');
  if (!scoring) {
    rankStatus.textContent = 'Rankings are unavailable for this league scoring format.';
    return;
  }
  let request = 0;
  let targetPosition = 'Overall';
  let availableTargets = null;
  const cache = new Map();
  function get(path, currentWeek = false) {
    if (!cache.has(path)) cache.set(path, fetchRanks(path, snapshot, currentWeek).catch(error => {
      cache.delete(path);
      throw error;
    }));
    return cache.get(path);
  }
  async function showRanks(period) {
    const current = ++request;
    rankCards.replaceChildren();
    rankStatus.textContent = 'Loading position ranks…';
    try {
      const pages = period === 'weekly'
        ? positionLinks({ scoring }).filter(([, position]) => positions.includes(position)).map(([path]) => get(path, true))
        : [get(pathFor(periods[period], scoring))];
      const results = await Promise.allSettled(pages);
      if (current !== request) return;
      const players = results.flatMap(result => result.status === 'fulfilled' ? result.value : []);
      if (!players.length) throw new Error('No position rankings are available for this league.');
      rankCards.replaceChildren(...positions.map(position => {
        const card = element('article', '', 'waiver-rank-card');
        const rows = selectPositionRows(players, position, ownership);
        const list = element('ol');
        for (const player of rows) {
          const row = element('li', '', 'waiver-' + ownership(player));
          row.append(element('span', player.positionRank || String(player.rank)),
            element('span', (player.shortName || player.name) + (player.team ? ' ' + player.team : '')));
          list.append(row);
        }
        card.append(element('h3', position), rows.length ? list : element('p', 'No ranked players'));
        return card;
      }));
      rankStatus.textContent = results.some(result => result.status === 'rejected') ? 'Some position rankings are unavailable.' : '';
    } catch {
      if (current === request) rankStatus.textContent = 'Position rankings are unavailable for this league.';
    }
  }
  function showTargets() {
    if (!availableTargets) return;
    const filtered = availableTargets.filter(player => targetPosition === 'Overall' || player.position === targetPosition);
    targets.replaceChildren(...filtered.map(player => {
      const card = element('article', '', 'waiver-target-card');
      card.append(element('h3', player.name), element('p', [player.team, player.positionRank || player.position].filter(Boolean).join(' · ')));
      if (player.matchupStars != null) card.append(element('p', 'Schedule rating ' + player.matchupStars + ' / 5'));
      return card;
    }));
    targetStatus.textContent = filtered.length ? '' : 'No ranked targets with confirmed availability for this position.';
  }
  root.addEventListener('click', event => {
    const period = event.target.closest('[data-waiver-period]');
    const position = event.target.closest('[data-waiver-position]');
    const active = period ?? position;
    if (!active || active.getAttribute('aria-pressed') === 'true') return;
    for (const button of active.parentElement.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button === active));
    if (period) showRanks(period.dataset.waiverPeriod);
    if (position) {
      targetPosition = position.dataset.waiverPosition;
      showTargets();
    }
  });
  showRanks('ros');
  targetStatus.textContent = 'Loading waiver targets…';
  const weeklyTargets = get(pathFor('Waiver Wire', scoring), true).then(players => {
    availableTargets = players.filter(player => ownership(player) === 'available');
    showTargets();
    return availableTargets;
  });
  weeklyTargets.catch(() => { targetStatus.textContent = 'Waiver targets are unavailable for this league week.'; });
  const suggestionStatus = root.querySelector('.waiver-suggestion-status');
  suggestionStatus.textContent = 'Loading waiver suggestions…';
  Promise.all([weeklyTargets, get(pathFor('Rest of Season', scoring))]).then(([targets, ranks]) => {
    const suggestions = compareWaiverTargets(targets, ranks, roster.benchIds.map(id => snapshot.players[id]).filter(Boolean));
    root.querySelector('.waiver-suggestions').replaceChildren(...suggestions.map(({ add, drop, gain }) => {
      const card = element('article', '', 'waiver-target-card');
      card.append(element('h3', 'Add ' + add.name), element('p', 'Drop ' + drop.name),
        element('p', add.position + ' · ' + gain + ' places higher in overall rest-of-season consensus'));
      return card;
    }));
    suggestionStatus.textContent = suggestions.length ? '' : 'No higher-ranked waiver targets match a ranked bench position.';
  }).catch(() => { suggestionStatus.textContent = 'Waiver suggestions are unavailable.'; });
}

export function compareWaiverTargets(targets, rankings, bench) {
  const ranked = new Map(rankings.map(player => [playerKey(player), player]));
  const benchRanks = bench.map(player => ranked.get(playerKey(player))).filter(Boolean);
  return targets.flatMap(target => {
    const add = ranked.get(playerKey(target));
    if (!add) return [];
    const drop = benchRanks.filter(player => player.position === add.position && player.rank > add.rank)
      .sort((a, b) => b.rank - a.rank)[0];
    return drop ? [{ add, drop, gain: drop.rank - add.rank }] : [];
  }).sort((a, b) => b.gain - a.gain).slice(0, 6);
}
