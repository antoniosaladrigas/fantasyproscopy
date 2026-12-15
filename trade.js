import { playerKey } from './lineup-advice.js';
import { getRankingPage, groupLinks, scoringLinks } from './ranking-routes.js';

export function renderTradeAnalyzer() {
  return `<section data-trade-analyzer class="trade-analyzer">
    <div class="trade-toolbar"><button type="button" data-trade-activity>Trade Activity</button></div><div class="trade-pickers"></div>
    <section class="card trade-result"><h2>Trade Analysis</h2><p role="status">Select players on both teams to compare their rest-of-season ranks.</p><div class="trade-result-grid"></div></section>
  </section>`;
}

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text ?? '';
  return node;
}

export function bindTradeAnalyzer(root, snapshot, own, teamName) {
  const activity=root.querySelector('[data-trade-activity]');
  activity.hidden=snapshot.provider!=='sleeper';
  if(!activity.hidden)activity.addEventListener('click',()=>openTradeActivity(snapshot,teamName));
  const teams = snapshot.rosters.filter(roster => roster.id !== own.id);
  const status = root.querySelector('[role="status"]');
  if (!teams.length) {
    status.textContent = 'There are no trade partners in this league.';
    return;
  }
  const pickers = root.querySelector('.trade-pickers');
  const result = root.querySelector('.trade-result-grid');
  let partner = teams[0];
  let ranks = new Map();
  let market = new Map();
  let rankingStatus = 'Loading live rest-of-season ranks…';
  const away = new Set();
  const receive = new Set();
  const target = new URLSearchParams(location.search).get('target');
  const targetTeam = target && teams.find(team => [...team.playerIds,...team.reserveIds,...team.taxiIds].includes(target));
  if (targetTeam) { partner = targetTeam; receive.add(target); }

  function renderResult() {
    result.replaceChildren();
    if (!away.size || !receive.size) {
      status.textContent = 'Select players on both teams to compare their rest-of-season ranks.';
      return;
    }
    status.textContent = rankingStatus || 'FantasyPros rest-of-season consensus ranks. Lower ranks are better.';
    for (const [title, selected] of [['Trade Away', away], ['Trade For', receive]]) {
      const list = element('ul');
      for (const id of selected) {
        const player = snapshot.players[id];
        const rank = ranks.get(playerKey(player));
        const value = market.get(playerKey(player));
        list.append(element('li', player.name + ' · ' + (rank ? 'Overall ' + rank.rank + ' · ' + rank.positionRank : 'Unranked') +
          (value == null ? '' : ' · Market ' + value)));
      }
      const section = element('section');
      section.append(element('h3', title), list);
      result.append(section);
    }
  }

  function picker(title, roster, selected, isPartner) {
    const card = element('section');
    card.className = 'card trade-picker';
    const heading = element('h2', 'Team Player Chooser');
    card.append(heading);
    if (isPartner) {
      const label = element('label', 'Trade partner ');
      const select = element('select');
      for (const team of teams) {
        const option = element('option', teamName(team));
        option.value = team.id;
        option.selected = team.id === partner.id;
        select.append(option);
      }
      select.addEventListener('change', () => {
        partner = teams.find(team => team.id === Number(select.value));
        receive.clear();
        const next = picker(title, partner, receive, true);
        card.replaceWith(next);
        next.querySelector('select').focus();
        renderResult();
      });
      label.append(select);
      card.append(label);
    } else card.append(element('p', teamName(roster)));

    const list = element('fieldset');
    list.append(element('legend', title));
    for (const id of new Set([...roster.playerIds, ...roster.reserveIds, ...roster.taxiIds])) {
      const player = snapshot.players[id];
      if (!player?.name) continue;
      const label = element('label');
      const checkbox = element('input');
      checkbox.type = 'checkbox';
      checkbox.checked = selected.has(id);
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) selected.add(id);
        else selected.delete(id);
        renderResult();
      });
      label.append(checkbox, element('span', player.name + ' · ' + (player.position || '—')));
      list.append(label);
    }
    card.append(list);
    return card;
  }

  pickers.append(picker('Trade Away', own, away, false), picker('Trade For', partner, receive, true));
  const scoring = new Map([[0, 'Standard'], [0.5, 'Half PPR'], [1, 'PPR']]).get(snapshot.league.scoringSettings.rec ?? 0);
  const marketFormat = { Standard: 'std', 'Half PPR': 'half-ppr', PPR: 'ppr' }[scoring];
  if (marketFormat && snapshot.league.season === snapshot.state.season) {
    fetch('/api/trade-market?' + new URLSearchParams({ format: marketFormat }), { signal: AbortSignal.timeout(14000) })
      .then(async response => {
        if (!response.ok) return;
        const { players } = await response.json();
        market = new Map(players.map(player => [playerKey(player), player.value]));
        renderResult();
      }).catch(() => {});
  }
  const [standard] = groupLinks().find(([, label]) => label === 'Rest of Season');
  const path = scoringLinks(getRankingPage(standard)).find(([, label]) => label === scoring)?.[0];
  if (!path) {
    rankingStatus = 'Consensus ranks are unavailable for this scoring format.';
    return;
  }
  fetch('/api/rankings?' + new URLSearchParams({ path }), { signal: AbortSignal.timeout(14000) })
    .then(async response => {
      if (!response.ok) throw new Error('Rankings unavailable');
      const data = await response.json();
      if (String(data.year) !== String(snapshot.league.season)) throw new Error('Season mismatch');
      ranks = new Map(data.players.map(player => [playerKey(player), player]));
      rankingStatus = '';
      root.dataset.ranksReady = 'true';
    }).catch(() => { rankingStatus = 'Live ranks are unavailable for this league season.'; }).finally(renderResult);
}

function openTradeActivity(snapshot, teamName) {
  const dialog = element('dialog');
  dialog.className = 'ranking-experts-dialog trade-activity-dialog';
  dialog.setAttribute('aria-labelledby', 'trade-activity-title');
  dialog.innerHTML = `<form method="dialog">
    <header><h2 id="trade-activity-title">Trade Activity</h2><button aria-label="Close trade activity">×</button></header>
    <p>League trades reported by Sleeper.</p>
    <label>Week <select aria-label="Trade activity week"></select></label>
    <p role="status"></p><div class="trade-activity-list"></div>
  </form>`;
  const select = dialog.querySelector('select');
  const status = dialog.querySelector('[role="status"]');
  const list = dialog.querySelector('.trade-activity-list');
  const names = new Map(snapshot.rosters.map(roster => [roster.id, teamName(roster)]));
  const name = id => names.get(id) ?? 'Team ' + id;
  for (let week = 1; week <= Math.max(18, snapshot.week ?? 1); week++) {
    const option = element('option', String(week));
    option.value = week;
    option.selected = week === (snapshot.week ?? 1);
    select.append(option);
  }
  let request = 0;
  async function load() {
    const current = ++request;
    status.textContent = 'Loading trades…';
    list.replaceChildren();
    try {
      const query = new URLSearchParams({ league_id: snapshot.league.id, week: select.value });
      const response = await fetch('/api/leagues/sleeper/trades?' + query, { signal: AbortSignal.timeout(14000) });
      if (!response.ok) throw new Error('Trades unavailable');
      const { trades, players } = await response.json();
      if (!dialog.open || current !== request) return;
      status.textContent = trades.length ? '' : 'No trades reported for this week.';
      for (const trade of trades) {
        const card = element('article');
        card.append(element('h3', trade.teams.map(name).join(' · ') || 'League trade'));
        card.append(element('p', trade.status ?? 'Status unavailable'));
        const assets = element('ul');
        for (const [playerId, team] of Object.entries(trade.adds)) {
          const from = trade.drops[playerId];
          assets.append(element('li', (players[playerId] || 'Player ' + playerId) +
            (from ? ' from ' + name(from) : '') + ' to ' + name(team)));
        }
        for (const pick of trade.picks) {
          assets.append(element('li', `${pick.season ?? ''} Round ${pick.round ?? '—'} pick from ${name(pick.from)} to ${name(pick.to)}`));
        }
        for (const move of trade.budget) {
          assets.append(element('li', `$${move.amount ?? '—'} FAAB from ${name(move.from)} to ${name(move.to)}`));
        }
        card.append(assets);
        list.append(card);
      }
    } catch {
      if (dialog.open && current === request) status.textContent = 'Sleeper trade activity is temporarily unavailable.';
    }
  }
  select.addEventListener('change', load);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
  load();
}
