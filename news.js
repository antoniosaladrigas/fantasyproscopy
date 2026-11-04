export const newsCategories = {
  'player-news': 'All News',
  'breaking-news': 'Breaking News',
  rumors: 'Rumors',
  'draft-coverage': 'NFL Draft',
  'game-recaps': 'Game Recaps',
  'injury-news': 'Injuries',
  transactions: 'Transactions',
};
export function getNewsCategory(path) {
  const slug = path.match(/^\/nfl\/([a-z-]+)\.php$/)?.[1];
  return Object.hasOwn(newsCategories, slug) ? slug : null;
}

function newsUrl(category, team, page = 1) {
  const params = new URLSearchParams();
  if (team) params.set('team', team);
  if (page > 1) params.set('page', page);
  return '/nfl/' + category + '.php' + (params.size ? '?' + params : '');
}

export function renderNews(category) {
  return `<section class="page market-page news-page">
    <header class="page-header"><div><h1>Fantasy Football News</h1><p>${category === 'injury-news' ? 'Latest Injury News' : newsCategories[category]}</p></div></header>
    <div class="rankings-filter">
      <label>News Type <select id="news-category">${Object.entries(newsCategories).map(([slug, title]) =>
        `<option value="${slug}"${slug === category ? ' selected' : ''}>${title}</option>`).join('')}</select></label>
      <label>Team <select id="news-team" disabled><option value="">All Teams</option></select></label>
      <a href="/nfl/players/injuries.php">NFL Injury Status</a>
      <p id="news-status" role="status">Loading latest news…</p>
    </div>
    <div id="news-stories"></div>
    <nav id="news-pagination" aria-label="News pages"></nav>
  </section>`;
}

export async function bindNews(category, query) {
  const teamControl = document.querySelector('#news-team');
  const categoryControl = document.querySelector('#news-category');
  const status = document.querySelector('#news-status');
  const stories = document.querySelector('#news-stories');
  const pagination = document.querySelector('#news-pagination');
  const team = query.get('team') ?? '';
  const page = Number(query.get('page') ?? 1);
  categoryControl.addEventListener('change', () => location.assign(newsUrl(categoryControl.value, teamControl.value || team)));
  try {
    const response = await fetch('/api/nfl-news?' + new URLSearchParams({ category, team, page }));
    if (!response.ok) throw new Error('News unavailable');
    const data = await response.json();
    for (const item of data.teams) teamControl.add(new Option(item.label, item.code));
    teamControl.value = team;
    teamControl.disabled = false;
    teamControl.addEventListener('change', () => location.assign(newsUrl(category, teamControl.value)));
    for (const story of data.stories) {
      const card = document.createElement('article');
      card.className = 'news-story';
      if (story.image) {
        const image = document.createElement('img');
        image.src = story.image;
        image.alt = '';
        image.width = image.height = 70;
        image.loading = 'lazy';
        card.append(image);
      }
      const details = document.createElement('div');
      const heading = document.createElement('h2');
      const link = document.createElement('a');
      link.href = 'https://www.fantasypros.com' + story.path;
      link.textContent = story.title;
      heading.append(link);
      const meta = document.createElement('p');
      meta.textContent = [story.playerTeam, story.published, story.author && 'By ' + story.author].filter(Boolean).join(' · ');
      details.append(heading, meta);
      card.append(details);
      stories.append(card);
    }
    status.textContent = data.stories.length ? 'Page ' + page : 'No news stories are available for this selection.';
    for (const [label, target] of [['Previous', page > 1 ? page - 1 : null], ['Next', data.next ? page + 1 : null]]) {
      if (!target) continue;
      const link = document.createElement('a');
      link.className = 'side-link';
      link.textContent = label;
      link.href = newsUrl(category, team, target);
      pagination.append(link);
    }
  } catch {
    status.textContent = 'Live news is temporarily unavailable.';
  }
}
