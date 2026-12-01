// End-to-end Playwright tests for Still on real iPhone WebKit + Chromium.
// Works both against a live HTTP server (STILL_URL=http://localhost:8651/)
// AND zero-port via Playwright static route mounting (default when STILL_URL is unset).
const path = require('path');
const fs = require('fs');

function loadPlaywright() {
  try { return require('playwright'); } catch (_) {}
  const fallback = path.resolve(__dirname, '../../../sudoku/node_modules/playwright');
  if (fs.existsSync(fallback)) return require(fallback);
  throw new Error('Playwright not found');
}

const { webkit, chromium, devices } = loadPlaywright();
const ROOT = path.resolve(__dirname, '../..');
const LIVE_URL = process.env.STILL_URL || '';
const BASE = LIVE_URL || 'https://still.local/';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

async function mountStaticIfNeeded(ctx) {
  if (LIVE_URL) return;
  await ctx.route('https://still.local/**', async route => {
    const u = new URL(route.request().url());
    let rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
    if (!rel || rel.endsWith('/')) rel += 'index.html';
    const fp = path.resolve(ROOT, rel);
    if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
      await route.fulfill({ status: 404, body: 'Not found' });
      return;
    }
    const ext = path.extname(fp).toLowerCase();
    await route.fulfill({
      status: 200,
      contentType: MIME[ext] || 'application/octet-stream',
      body: fs.readFileSync(fp),
    });
  });
}

let fails = 0;
const ok = (cond, msg) => {
  console.log((cond ? 'ok:   ' : 'FAIL: ') + msg);
  if (!cond) fails++;
};

async function testMobileFlow(browserType, deviceName) {
  const browser = await browserType.launch();
  const ctx = await browser.newContext({ ...devices[deviceName] });
  await mountStaticIfNeeded(ctx);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.clip-card');

  const count = await page.evaluate(() => window.__still.catalog.clips.length);
  ok(count >= 40, `[${deviceName}] loaded catalog (${count} clips)`);

  // No horizontal overflow
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  ok(!overflow, `[${deviceName}] no horizontal overflow on Sit screen`);

  // Duration bucket switch: 5m -> 10m -> 5m
  await page.click('[data-act="sit-bucket"][data-bucket="10"]');
  await page.waitForTimeout(120);
  const first10 = await page.textContent('.clip-card .clip-dur');
  ok(Boolean(first10), `[${deviceName}] 10m bucket renders clips (first: ${first10})`);

  await page.click('[data-act="sit-bucket"][data-bucket="5"]');
  await page.waitForTimeout(120);
  const sit5Count = await page.locator('#screen-sit .clip-card').count();
  ok(sit5Count >= 4, `[${deviceName}] 5m bucket shows ${sit5Count} clips`);

  // Roll another pick updates preview strip
  const beforeRoll = await page.textContent('.pick-title');
  await page.click('[data-act="sit-shuffle"]');
  await page.waitForTimeout(100);
  const afterRoll = await page.textContent('.pick-title');
  ok(afterRoll && afterRoll !== beforeRoll, `[${deviceName}] Roll button cycles preview ("${beforeRoll}" -> "${afterRoll}")`);

  // Wonder & Play filter on Sit
  await page.click('[data-act="sit-practice"][data-practice="wonder"]');
  await page.waitForTimeout(100);
  const wonderCount = await page.locator('#screen-sit .clip-card').count();
  ok(wonderCount >= 2, `[${deviceName}] Wonder & Play filter on 5m shows ${wonderCount} clips`);
  await page.click('[data-act="sit-practice"][data-practice="all"]');

  // 60-second Breath Pacer opens & runs
  await page.click('[data-act="open-breath"]');
  await page.waitForSelector('#breath-orb');
  await page.click('[data-act="breath-toggle"]');
  await page.waitForTimeout(200);
  const cue = await page.textContent('#breath-cue');
  ok(cue && cue.trim() === 'Inhale', `[${deviceName}] 60s Breath Pacer runs ("${cue.trim()}")`);
  await page.click('#sheet [data-act="sheet-close"]');
  await page.waitForTimeout(100);

  // Lock-screen toggle on Sit
  await page.click('[data-act="sit-lock-toggle"]');
  await page.waitForTimeout(120);
  const badges = await page.locator('#screen-sit .clip-card .badge-src.audio').count();
  const cards = await page.locator('#screen-sit .clip-card').count();
  ok(cards > 0 && badges === cards, `[${deviceName}] Lock-screen filter shows only audio clips (${badges}/${cards})`);
  await page.click('[data-act="sit-lock-toggle"]');

  // Library tab: search preserves input focus while typing (no iOS keyboard flicker!)
  await page.click('#tabbar button[data-tab="library"]');
  await page.waitForSelector('#lib-search');
  await page.focus('#lib-search');
  await page.fill('#lib-search', 'Sam');
  const focusPreserved = await page.evaluate(() => document.activeElement && document.activeElement.id === 'lib-search');
  ok(focusPreserved, `[${deviceName}] Library search keeps input focus while typing`);

  for (const [q, minN] of [['Sam Harris', 8], ['Alan Watts', 10], ['Anthony de Mello', 3], ['Feynman', 3], ['Metzinger', 2], ['Burbea', 4]]) {
    await page.fill('#lib-search', q);
    await page.waitForTimeout(120);
    const n = await page.locator('#screen-library .clip-card').count();
    ok(n >= minN, `[${deviceName}] Library search "${q}" finds ${n} clips (>=${minN})`);
  }

  // Clear search and test speaker bio card
  await page.click('[data-act="lib-clear-q"]');
  const resultIds = () => page.locator('#lib-results-wrap .clip-card').evaluateAll(rows => rows.map(el => el.dataset.clipId));
  const spanishIds = await page.evaluate(() => window.__still.catalog.clips.filter(c => c.language === 'es').map(c => c.id));
  const isSpanishShelf = async () => JSON.stringify(await resultIds()) === JSON.stringify(spanishIds);
  await page.selectOption('[data-filter="libLanguage"]', 'es');
  ok(await isSpanishShelf(), `[${deviceName}] Español filter returns exactly the Spanish recordings`);
  const stableRow = await page.locator('#lib-results-wrap .clip-card').first().elementHandle();
  await stableRow.$eval('[data-act="toggle-fav"]', b => b.click());
  ok(await stableRow.evaluate(el => el.isConnected && el.querySelector('.clip-fav').getAttribute('aria-pressed') === 'true'),
    `[${deviceName}] saving preserves the Library row and updates its pressed state`);
  await page.selectOption('[data-filter="libLanguage"]', 'all');
  await page.selectOption('[data-filter="libSort"]', 'es');
  ok((await resultIds()).slice(0, spanishIds.length).every(id => spanishIds.includes(id)), `[${deviceName}] Español first sorts mixed results`);
  await page.selectOption('[data-filter="libSort"]', 'all');
  await page.fill('#lib-search', 'espanol');
  ok(await isSpanishShelf(), `[${deviceName}] accent-insensitive language search`);
  await page.click('[data-act="lib-clear-q"]');
  await page.click('[data-coll="en-espanol"]');
  ok(await isSpanishShelf(), `[${deviceName}] En español collection matches the language filter`);
  await page.click('[data-act="lib-reset"]');
  await page.click('#tabbar button[data-tab="practice"]');
  await page.click('[data-act="open-settings"]');
  await page.click('[data-act="set-languages"][data-val="es"]');
  await page.click('#sheet [data-act="sheet-close"]');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.pick-title');
  const spanishPick = await page.textContent('.pick-title');
  ok(await page.evaluate(title => window.__still.catalog.clips.some(c => c.language === 'es' && c.title === title), spanishPick),
    `[${deviceName}] Spanish Sit preference survives reload`);
  await page.click('[data-act="sit-bucket"][data-bucket="3"]');
  await page.click('[data-act="sit-practice"][data-practice="sleep-nsdr"]');
  ok(await page.isVisible('#screen-sit .empty-state'), `[${deviceName}] sparse Spanish style has a recoverable empty state`);
  await page.click('[data-act="sit-reset-filters"]');
  ok(await page.isVisible('.pick-title'), `[${deviceName}] clearing style restores a Spanish pick`);
  await page.click('#tabbar button[data-tab="library"]');
  await page.click('#screen-library [data-act="lib-speaker"][data-speaker="alan-watts"]');
  await page.waitForTimeout(120);
  ok(await page.isVisible('.speaker-bio'), `[${deviceName}] Speaker bio card renders`);

  // Add custom clip flow
  await page.click('[data-act="open-add-clip"]');
  await page.waitForSelector('#add-clip-form');
  ok(await page.inputValue('#ac-language') === 'es', `[${deviceName}] Add a clip inherits Español`);
  await page.selectOption('#ac-language', 'en');
  await page.fill('#ac-url', 'https://youtu.be/tw7XBKhZJh4?t=60');
  await page.fill('#ac-title', 'Custom 5m Test Clip');
  await page.fill('#ac-speaker', 'Sam Harris');
  await page.fill('#ac-start', '1:00');
  await page.fill('#ac-end', '6:00');
  await page.click('#add-clip-form button[type="submit"]');
  await page.waitForTimeout(250);
  ok(await page.isVisible('#player-sheet'), `[${deviceName}] Custom clip opens player sheet`);
  ok(await page.evaluate(() => window.__still.state.customClips[0].language === 'en'), `[${deviceName}] custom clip stores its selected language`);
  const plTitle = await page.textContent('#pl-title');
  ok(plTitle.includes('Custom 5m Test Clip'), `[${deviceName}] Player shows custom clip title`);
  ok(await page.isVisible('#pl-excerpt-row'), `[${deviceName}] Excerpt pill shown for 1:00-6:00 segment`);
  await page.evaluate(() => window.__still.Player.seekTo(280));

  // Dim veil open & wake
  await page.click('#pl-dim-btn');
  await page.waitForTimeout(100);
  ok(await page.isVisible('#dim-veil'), `[${deviceName}] Eyes-closed Dim veil opens`);
  await page.click('#dim-veil');
  await page.waitForTimeout(100);
  ok(!(await page.isVisible('#dim-veil')), `[${deviceName}] Tap wakes from Dim veil`);

  // Log sit manually -> completion sheet with feeling pill -> saves session
  await page.click('[data-act="player-done"]');
  await page.waitForSelector('#done-feelings');
  ok(await page.evaluate(() => window.__still.state.sessions[0].durationSec <= 60),
    `[${deviceName}] logging after a seek credits only the minimum sit`);
  await page.click('#done-feelings [data-feel="clearer"]');
  await page.fill('#done-note', 'Spacious and calm');
  await page.click('#done-save');
  await page.waitForTimeout(150);

  // Close player cleanly
  await page.click('[data-act="player-close"]');
  await page.waitForTimeout(100);
  ok(!(await page.isVisible('#mini-player')), `[${deviceName}] Closing player hides mini-player`);

  // Silent Timer flow: slider updates in-place + pause works even during 10s prep
  await page.click('#tabbar button[data-tab="timer"]');
  await page.waitForSelector('[data-act="timer-start"]');
  const sliderSurvived = await page.evaluate(() => {
    const el = document.getElementById('timer-slider');
    el.value = '17';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return document.getElementById('timer-slider') === el && document.getElementById('timer-clock').textContent === '17';
  });
  ok(sliderSurvived, `[${deviceName}] Timer slider updates clock in-place without recreating input`);
  await page.click('[data-act="timer-prep"][data-val="10"]');
  await page.click('[data-act="timer-start"]');
  await page.waitForTimeout(150);
  await page.click('[data-act="timer-pause"]');
  await page.waitForTimeout(100);
  ok((await page.textContent('#timer-phase')).trim() === 'Paused', `[${deviceName}] Silent timer pauses cleanly during prep`);
  ok(/^0:(0\d|10)$/.test(await page.textContent('#timer-clock')), `[${deviceName}] paused prep clock keeps settle-in seconds`);
  await page.click('[data-act="timer-end"]');
  await page.waitForTimeout(120);

  await page.click('[data-act="timer-prep"][data-val="0"]');
  await page.click('[data-act="timer-min"][data-min="3"]');
  await page.click('[data-act="timer-start"]');
  await page.waitForTimeout(300);
  const timerPhase = await page.textContent('#timer-phase');
  ok(timerPhase.trim() === 'Sitting', `[${deviceName}] Silent timer starts ("${timerPhase.trim()}")`);
  await page.click('[data-act="timer-pause"]');
  await page.waitForTimeout(120);
  ok((await page.textContent('#timer-phase')).trim() === 'Paused', `[${deviceName}] Silent timer pauses cleanly`);
  await page.click('[data-act="timer-end"]');
  await page.waitForTimeout(150);

  // Practice screen: verify logged sit, feeling badge, Voices Explored, 84-day heatmap, dark mode
  await page.click('#tabbar button[data-tab="practice"]');
  await page.waitForSelector('.heatmap');
  const heatCells = await page.locator('.hm-cell:not(.pad)').count();
  ok(heatCells === 84, `[${deviceName}] 12-week heatmap renders 84 cells`);
  const litVoices = await page.locator('.const-pill.lit').count();
  ok(litVoices >= 1, `[${deviceName}] Voices Explored lights up logged speaker (${litVoices})`);
  const practiceText = await page.textContent('#screen-practice');
  ok(practiceText.includes('Spacious and calm') && practiceText.toLowerCase().includes('clearer'), `[${deviceName}] Logged session shows feeling + note`);

  await page.click('[data-act="open-settings"]');
  await page.waitForSelector('#sheet [data-act="set-theme"]');
  await page.click('[data-act="set-theme"][data-val="dark"]');
  await page.click('#sheet [data-act="sheet-close"]');
  await page.waitForTimeout(120);
  const themeAttr = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  ok(themeAttr === 'dark', `[${deviceName}] Dark theme toggle applies`);

  // Delete custom clip
  await page.click('[data-act="del-custom-clip"]');
  await page.waitForTimeout(120);
  const remainingCustom = await page.evaluate(() => window.__still.state.customClips.length);
  ok(remainingCustom === 0, `[${deviceName}] Custom clip deleted cleanly`);

  // Check overflow across all tabs
  for (const tab of ['sit', 'library', 'timer', 'practice']) {
    await page.click(`#tabbar button[data-tab="${tab}"]`);
    await page.waitForTimeout(80);
    const ov = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    ok(!ov, `[${deviceName}] no horizontal overflow on ${tab}`);
  }

  // Filter out benign third-party YouTube / mock-SW console messages
  const appErrs = errs.filter(e => !/youtube|ytimg|doubleclick|googleads|ERR_BLOCKED|service.?worker|still\.local\/sw\.js/i.test(e));
  ok(appErrs.length === 0, `[${deviceName}] zero app runtime errors${appErrs.length ? ' -> ' + appErrs.join(' | ') : ''}`);

  await browser.close();
}

async function testLiveAudioPlaybackInBrowser() {
  const browser = await webkit.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], ignoreHTTPSErrors: true });
  await mountStaticIfNeeded(ctx);
  const page = await ctx.newPage();

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.clip-card');

  // Exercise six English publishers and two Spanish sources in WebKit's native player.
  const sampleAudio = await page.evaluate(() => {
    const au = window.__still.catalog.clips.filter(c => c.lockScreenReady);
    const seen = new Set();
    const picks = [];
    for (const c of au) {
      const k = c.sourceName.split('·')[0].trim();
      if (!seen.has(k)) { seen.add(k); picks.push(c); }
      if (picks.length >= 6) break;
    }
    return picks.concat(au.find(c => c.language === 'es' && c.speakerId === 'dharmakirti-zuazquita'),
      au.find(c => c.language === 'es' && c.speakerId === 'jorge-luis-borges'));
  });

  for (const clip of sampleAudio) {
    await page.evaluate(url => {
      const audio = document.createElement('audio');
      audio.id = 'metadata-probe';
      audio.preload = 'metadata';
      document.body.append(audio);
      audio.src = url;
    }, clip.audioUrl);
    const result = await page.waitForFunction(() => {
      const a = document.getElementById('metadata-probe');
      if (a.error) return { error: a.error.message || a.error.code };
      if (a.readyState >= 1) return { rs: a.readyState, dur: Number.isFinite(a.duration) ? Math.round(a.duration) + 's' : 'unknown' };
    }, null, { timeout: 20000 }).catch(() => null);
    const meta = result ? await result.jsonValue() : { error: 'metadata timeout' };
    ok(meta.rs >= 1, `[Live WebKit <audio>] "${clip.title}" (${clip.sourceName}, ${meta.error || `rs=${meta.rs}, dur=${meta.dur}`})`);
    await page.locator('#metadata-probe').evaluate(a => { a.removeAttribute('src'); a.load(); a.remove(); });
  }

  await browser.close();
}

async function testLiveOfflineReload() {
  // Playwright WebKit's simulated offline mode blocks the worker too.
  // update.test.js exercises WebKit separately with its HTTP server shut down.
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
    await ctx.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.clip-card');
    const offlineClips = await page.locator('#screen-sit .clip-card').count();
    ok(offlineClips >= 4, `[Offline] App reloads offline from SW cache (${offlineClips} clips visible)`);
  } finally {
    await browser.close();
  }
}

(async () => {
  await testMobileFlow(webkit, 'iPhone SE');
  await testMobileFlow(webkit, 'iPhone 13');
  await testLiveAudioPlaybackInBrowser();
  if (LIVE_URL) await testLiveOfflineReload();

  if (fails) {
    console.error(`\n${fails} E2E test(s) FAILED.`);
    process.exit(1);
  }
  console.log('\nAll E2E tests passed.');
})();
