import { playerKey } from './lineup-advice.js';
import { getRankingPage, groupLinks, scoringLinks } from './ranking-routes.js';

export function renderTradeAnalyzer() {
  return `<section data-trade-analyzer class="trade-analyzer">
    <div class="trade-pickers"></div>
    <section class="card trade-result"><h2>Trade Analysis</h2><p role="status">Select players on both teams to compare their rest-of-season ranks.</p><div class="trade-result-grid"></div></section>
  </section>`;
}

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text ?? '';
  return node;
}

export function bindTradeAnalyzer(root, snapshot, own, teamName) {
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
  let rankingStatus = 'Loading live rest-of-season ranks…';
  const away = new Set();
  const receive = new Set();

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
        list.append(element('li', player.name + ' · ' + (rank ? 'Overall ' + rank.rank + ' · ' + rank.positionRank : 'Unranked')));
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
