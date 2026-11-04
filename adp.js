import { adpPositionLinks, adpScoringLinks, adpSportLinks, getAdpPage } from './adp-routes.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const picker = (label, options, selected) => `<label>${label}<select data-adp-route aria-label="${label}">${options.map(([url,name]) => `<option value="${url}"${name === selected ? ' selected' : ''}>${name}</option>`).join('')}</select></label>`;

export function renderAdp(path) {
  const page = getAdpPage(path);
  return `<section class="page rankings-page adp-page">
    <header class="rankings-heading"><div class="rankings-mobile-sport">${picker('Sport', adpSportLinks(), page.sport)}</div>
      <h1 id="adp-title">Average Draft Position (ADP)</h1><h2 id="adp-subtitle">Loading live draft data…</h2>
      <div class="adp-actions"><button id="adp-sources" disabled>Pick Sources</button><button id="adp-print" disabled>Print</button><button id="adp-export" disabled>Export CSV</button></div>
    </header>
    <aside class="rankings-scoring-note"><strong>What is fantasy ${({NFL:'football',MLB:'baseball',NBA:'basketball',NHL:'hockey'})[page.sport]} ADP?</strong><p>Average draft position shows where players are selected in drafts. Compare the listed league hosts to prepare for your draft.</p></aside>
    <section class="rankings-card">
      <nav class="rankings-position-links" aria-label="ADP position">${adpPositionLinks(page).map(([url,label]) => `<a class="side-link${label === page.position ? ' active' : ''}" href="${url}"${label === page.position ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
      <div class="rankings-controls">${page.sport === 'NFL' ? picker('Scoring', adpScoringLinks(page), page.scoring) : ''}
        <label id="adp-season-label" hidden>Season<select id="adp-season" aria-label="Season"></select></label>
        <label>Search players<input type="search" id="adp-search" disabled></label><p id="adp-status" role="status">Loading live ADP…</p>
      </div><p id="adp-access" class="adp-access" hidden></p>
      <div class="rankings-table-wrap"><table aria-labelledby="adp-title"><thead><tr id="adp-columns"></tr></thead><tbody id="adp-rows"></tbody></table></div>
      <p><a href="https://www.fantasypros.com${path}" id="adp-source-link">Source FantasyPros</a></p>
    </section>
  </section>`;
}

export function adpCsv(fields, rows) {
  const quote = value => '"' + String(value ?? '').replace(/"/g, '""') + '"';
  return [fields.map(field => quote(field.label)).join(','), ...rows.map(row => fields.map((field,index) => quote(field.key === 'player' ? row.name + (row.meta ? ' ' + row.meta : '') : row.values[index])).join(','))].join('\r\n');
}

export async function bindAdp(path, params = new URLSearchParams()) {
  const navigate = url => {
    const next = new URL(url, location.origin);
    const year = params.get('year');
    if (year && ['NFL','MLB'].includes(getAdpPage(next.pathname)?.sport)) next.searchParams.set('year',year);
    location.assign(next.pathname + next.search);
  };
  document.querySelectorAll('[data-adp-route], [data-rankings-route]').forEach(select => select.addEventListener('change', () => navigate(select.value)));
  for (const link of document.querySelectorAll('.adp-page nav a')) {
    if (params.get('year')) link.search = new URLSearchParams({ year: params.get('year') });
  }
  const status = document.querySelector('#adp-status'), search = document.querySelector('#adp-search');
  const print = document.querySelector('#adp-print'), download = document.querySelector('#adp-export'), sources = document.querySelector('#adp-sources');
  const body = document.querySelector('#adp-rows'), head = document.querySelector('#adp-columns');
  try {
    const query = new URLSearchParams({path}); if (params.get('year')) query.set('year',params.get('year'));
    const response = await fetch('/api/adp?' + query);
    if (!response.ok) throw Error('ADP unavailable');
    const data = await response.json();
    document.querySelector('#adp-title').textContent = data.title;
    document.querySelector('#adp-subtitle').textContent = data.subtitle;
    document.querySelector('#adp-source-link').href = 'https://www.fantasypros.com' + path + (params.get('year') ? '?' + new URLSearchParams({year:params.get('year')}) : '');
    if (data.preview) {
      const access = document.querySelector('#adp-access'); access.hidden = false;
      access.append(`Public preview · ${data.rows.length} players. `);
      const link = document.createElement('a');link.href = 'https://www.fantasypros.com' + path; link.textContent = 'Sign in at FantasyPros to view the full table.';access.append(link);
    }
    const season = document.querySelector('#adp-season');
    if (data.seasons.length) {
      document.querySelector('#adp-season-label').hidden = false;
      season.replaceChildren(...data.seasons.map(year => {const option = new Option(year,year);option.selected = year === (params.get('year') ?? data.season);return option;}));
      season.addEventListener('change', () => location.assign(path + '?' + new URLSearchParams({year:season.value})));
    }
    let sortIndex = 0, direction = 1;
    const rows = () => data.rows.filter(row => row.name.toLowerCase().includes(search.value.trim().toLowerCase())).toSorted((a,b) => {
      const x = a.values[sortIndex], y = b.values[sortIndex];
      if (x == null) return y == null ? 0 : 1; if (y == null) return -1;
      return direction * (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y)));
    });
    function render() {
      [...head.children].forEach((cell,index) => cell.setAttribute('aria-sort',index === sortIndex ? direction === 1 ? 'ascending' : 'descending' : 'none'));
      const selected = rows();
      body.replaceChildren(...selected.map(player => {
        const row = document.createElement('tr');
        data.fields.forEach((field,index) => {
          const cell = row.insertCell();
          if (field.key === 'player') {
            const link = document.createElement('a');link.textContent = player.name;link.href = 'https://www.fantasypros.com' + player.path;cell.append(link);
            const meta = document.createElement('small');meta.textContent = ' ' + player.meta + (player.status ? ' · ' + player.status : '');cell.append(meta);
          } else {
            const value = player.values[index];cell.textContent = value == null ? '—' : typeof value === 'number' && field.decimals ? value.toFixed(field.decimals) : value;
            if (field.key === 'realtime' && player.realtimeDelta) {const delta = document.createElement('small');delta.textContent = ' ' + (player.realtimeDelta > 0 ? '+' : '') + player.realtimeDelta;cell.append(delta);}
          }
        });return row;
      }));
      status.textContent = `${selected.length} ${selected.length === 1 ? 'player' : 'players'}`;
    }
    head.replaceChildren(...data.fields.map((field,index) => {
      const cell = document.createElement('th');cell.scope = 'col';
      if (field.key === 'player') cell.textContent = field.label;
      else {const button = document.createElement('button');button.textContent = field.label;button.addEventListener('click', () => {if (sortIndex === index) direction *= -1;else {sortIndex = index;direction = 1;}render();});cell.append(button);}return cell;
    }));
    sources.addEventListener('click', () => {
      const dialog = document.createElement('dialog');dialog.className = 'adp-sources-dialog';
      const labels = data.fields.filter(field => /^(?:src_|source_)/.test(field.key)).map(field => field.label);
      dialog.innerHTML = `<form method="dialog"><h2>ADP Sources</h2><p>The published consensus includes these sources:</p><ul>${labels.map(label => `<li>${esc(label)}</li>`).join('')}</ul><p>Custom source consensus is not available here yet.</p><button>Close</button></form>`;
      dialog.addEventListener('close', () => dialog.remove(), {once:true});document.body.append(dialog);dialog.showModal();
    });
    download.addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob([adpCsv(data.fields,rows())],{type:'text/csv;charset=utf-8'}));
      const link = document.createElement('a');link.href = url;link.download = 'adp-' + getAdpPage(path).sport.toLowerCase() + '.csv';link.click();setTimeout(() => URL.revokeObjectURL(url),1000);
    });
    print.addEventListener('click', () => window.print());
    search.addEventListener('input',render);search.disabled = print.disabled = download.disabled = sources.disabled = false;render();
  } catch {status.textContent = 'Live ADP is temporarily unavailable. Reload to try again.';}
}
