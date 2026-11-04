export const waiverPlannerPath = '/nfl/myplaybook/waiver-planner.php';
const mediaBase = 'https://www.fantasypros.com/assets/images/myplaybook/product-promo/video/20261007-originals/waiver-planner/';
const upgradeUrl = 'https://www.fantasypros.com/premium/plans/?type=mpb&sport=nfl&partner=cta-mpb-nfl-waiver-planner&source=waiver-planner';

export function renderWaiverPlanner() {
  return `<article class="page waiver-planner-page">
    <header class="waiver-planner-heading">
      <h2><span aria-hidden="true">🔒</span> Fantasy Football Waiver Planner</h2>
      <h1>Get your weekly waiver plan built for you</h1>
      <p>Preview FantasyPros’ premium tool for creating and submitting league-specific waiver moves.</p>
      <a class="waiver-upgrade" href="${upgradeUrl}">Upgrade to Use this Tool</a>
    </header>
    <section class="waiver-demo" aria-label="Waiver Planner demo">
      <button type="button" class="waiver-demo-play" aria-label="Watch demo: Waiver Planner">
        <picture><source media="(max-width: 600px)" srcset="${mediaBase}mobile-poster.jpg">
          <img src="${mediaBase}desktop-poster.jpg" alt="Preview of FantasyPros Waiver Planner" width="1896" height="1080"></picture>
        <span class="waiver-demo-play-icon" aria-hidden="true">▶</span><span class="waiver-demo-label">Watch demo</span>
      </button>
      <video class="waiver-demo-video" controls playsinline preload="none" hidden aria-label="FantasyPros Waiver Planner demo">
        <source src="${mediaBase}desktop.mp4" type="video/mp4">
      </video>
      <p class="waiver-demo-status" role="status"></p>
    </section>
    <section class="waiver-planner-features"><h2>Key Features</h2><div>
      <section><h3>Automated Weekly Plan</h3><p>FantasyPros builds proposed moves using team needs and expert rankings.</p></section>
      <section><h3>One-Click Submit</h3><p>The premium tool supports sending waiver moves to compatible league hosts.</p></section>
      <section><h3>Customize Your Moves</h3><p>Review priorities and player swaps before submitting.</p></section>
      <section><h3>Built for Your League</h3><p>Plans account for roster, scoring, and waiver settings.</p></section>
    </div></section>
    <section class="waiver-planner-access"><h2>Your League Tools</h2>
      <p>Use Waiver Central to compare live rankings and available players in your synced Sleeper league.</p>
      <a class="primary" href="/nfl/myplaybook/waiver-central.php">Open Waiver Central</a>
      <a href="/myleagues/league-sync/">Sync Your League</a>
    </section>
  </article>`;
}

export function bindWaiverPlanner() {
  const root = document.querySelector('.waiver-planner-page');
  const play = root.querySelector('.waiver-demo-play');
  const video = root.querySelector('video');
  const status = root.querySelector('[role="status"]');
  play.addEventListener('click', async () => {
    if (matchMedia('(max-width: 600px)').matches) {
      video.querySelector('source').src = mediaBase + 'mobile.mp4';
      video.load();
    }
    video.hidden = false;
    play.hidden = true;
    video.focus();
    try {
      await video.play();
    } catch {
      status.textContent = 'Use the video controls to start the demo.';
    }
  });
  video.addEventListener('error', () => { status.textContent = 'The FantasyPros demo is temporarily unavailable.'; });
}
