// Capture iPhone 13 screenshots (light + dark, all screens + player + dim veil)
// into tools/test/out/ for visual inspection. Works zero-port by default.
const path = require('path');
const fs = require('fs');

function loadPlaywright() {
  try { return require('playwright'); } catch (_) {}
  const fallback = path.resolve(__dirname, '../../../sudoku/node_modules/playwright');
  if (fs.existsSync(fallback)) return require(fallback);
  throw new Error('Playwright not found');
}

const { webkit, devices } = loadPlaywright();
const ROOT = path.resolve(__dirname, '../..');
const LIVE_URL = process.env.STILL_URL || '';
const BASE = LIVE_URL || 'https://still.local/';
const OUT = path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

(async () => {
  const browser = await webkit.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  if (!LIVE_URL) {
    await ctx.route('https://still.local/**', async route => {
      const u = new URL(route.request().url());
      let rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
      if (!rel || rel.endsWith('/')) rel += 'index.html';
      const fp = path.resolve(ROOT, rel);
      if (!fp.startsWith(ROOT) || !fs.existsSync(fp)) return route.fulfill({ status: 404 });
      await route.fulfill({
        status: 200,
        contentType: MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream',
        body: fs.readFileSync(fp),
      });
    });
  }
  const page = await ctx.newPage();
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.clip-card');

  // Seed realistic past sessions so Practice screen, Today ring, Voices Explored, and heatmap look lived-in
  await page.evaluate(() => {
    const now = Date.now();
    const day = 86400000;
    const S = window.__still.Store;
    S.state.sessions = [
      { id: 'd1', clipId: null, title: 'Mindfulness Meditation', speaker: 'Sam Harris', speakerId: 'sam-harris', durationSec: 534, completedAt: now - 2 * 3600000, mode: 'clip', feeling: 'clearer', note: 'Clear breath, noticed restlessness early.' },
      { id: 'd2', clipId: null, title: 'The Chinese Farmer', speaker: 'Alan Watts', speakerId: 'alan-watts', durationSec: 170, completedAt: now - day, mode: 'clip', feeling: 'lighter', note: 'Who knows what is good or bad.' },
      { id: 'd3', clipId: null, title: 'No Me, No Problem', speaker: 'Anthony de Mello', speakerId: 'anthony-de-mello', durationSec: 320, completedAt: now - 2 * day, mode: 'clip', feeling: 'curious', note: '' },
      { id: 'd4', clipId: null, title: 'Silent Sit (10m)', speaker: 'Silent Timer', speakerId: 'silent', durationSec: 600, completedAt: now - 3 * day, mode: 'timer', feeling: 'calm', note: '' },
      { id: 'd5', clipId: null, title: 'The Play of Appearances', speaker: 'Rob Burbea', speakerId: 'rob-burbea', durationSec: 640, completedAt: now - 5 * day, mode: 'clip', feeling: 'clearer', note: '' },
      { id: 'd6', clipId: null, title: 'Ode to a Flower', speaker: 'Richard Feynman', speakerId: 'richard-feynman', durationSec: 250, completedAt: now - 6 * day, mode: 'clip', feeling: 'curious', note: '' },
    ];
    S.save(true);
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.clip-card');

  // 1. Sit screen (Light)
  await page.screenshot({ path: path.join(OUT, '01-sit-light.png') });
  await page.screenshot({ path: path.join(OUT, '01-sit-light-full.png'), fullPage: true });

  // 1b. Breath Pacer sheet (Light)
  await page.click('[data-act="open-breath"]');
  await page.locator('#breath-go').waitFor();
  await page.screenshot({ path: path.join(OUT, '01b-breath-pacer-light.png'), animations: 'disabled' });
  await page.click('#sheet [data-act="sheet-close"]');
  await page.waitForTimeout(150);

  // 2. Library screen (Light)
  await page.click('#tabbar button[data-tab="library"]');
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(OUT, '02-library-light.png') });
  await page.screenshot({ path: path.join(OUT, '02-library-light-full.png'), fullPage: true, clip: { x: 0, y: 0, width: 390, height: 2400 } });

  // 3. Timer screen (Light)
  await page.click('#tabbar button[data-tab="timer"]');
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(OUT, '03-timer-light.png') });
  await page.screenshot({ path: path.join(OUT, '03-timer-light-full.png'), fullPage: true });

  // 4. Practice screen (Light)
  await page.click('#tabbar button[data-tab="practice"]');
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(OUT, '04-practice-light.png') });
  await page.screenshot({ path: path.join(OUT, '04-practice-light-full.png'), fullPage: true });
  await page.locator('#screen-practice .constellation').scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT, '04b-practice-voices-light.png') });
  await page.evaluate(() => window.scrollTo(0, 0));

  // 4c. Settings sheet, then switch to Dark mode from it
  await page.click('[data-act="open-settings"]');
  await page.locator('#sheet [data-act="set-languages"][data-val="es"]').waitFor();
  await page.screenshot({ path: path.join(OUT, '04c-settings-light.png'), animations: 'disabled' });
  await page.click('[data-act="set-theme"][data-val="dark"]');
  await page.waitForTimeout(150);
  await page.click('#sheet [data-act="sheet-close"]');
  await page.waitForTimeout(150);

  await page.click('#tabbar button[data-tab="library"]');
  await page.selectOption('[data-filter="libLanguage"]', 'es');
  await page.screenshot({ path: path.join(OUT, '04d-library-spanish-dark.png') });

  // 5. Sit screen (Dark)
  await page.click('#tabbar button[data-tab="sit"]');
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(OUT, '05-sit-dark.png') });

  // 6. Direct-audio Player sheet (Dark)
  await page.evaluate(() => {
    const au = window.__still.catalog.clips.find(c => c.lockScreenReady && c.speakerId === 'alan-watts')
      || window.__still.catalog.clips.find(c => c.lockScreenReady);
    if (au) window.__still.openAndPlayClip(au);
  });
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(OUT, '06-player-audio-dark.png') });

  // 7. Eyes-Closed Dim Veil (wait for fade-in to complete)
  await page.click('#pl-dim-btn');
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(OUT, '07-dim-veil.png') });
  await page.click('#dim-veil');
  await page.click('[data-act="player-min"]');
  await page.waitForTimeout(150);

  // 8. Mini-player bar over Sit (Dark)
  await page.screenshot({ path: path.join(OUT, '08-mini-player-dark.png') });

  // 9. YouTube Player sheet (Sam Harris chapter-clipped 5m excerpt)
  await page.evaluate(() => {
    const yt = window.__still.catalog.clips.find(c => c.id === 'sam-harris-deconstructing-the-self')
      || window.__still.catalog.clips.find(c => c.sourceType === 'youtube');
    if (yt) window.__still.openAndPlayClip(yt);
  });
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(OUT, '09-player-youtube-dark.png') });

  await browser.close();
  console.log('Screenshots saved to', OUT);
})();
