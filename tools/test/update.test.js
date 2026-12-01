#!/usr/bin/env node
'use strict';
/* Service-worker update flow (mirrors Spotter):
   - busy (timer running): new version → "Update" pill at the top, no reload;
     tapping it reloads onto the new worker and drops the old still-* cache.
   - idle: a new version is applied by itself on launch, no pill.

   Serves the app on loopback and changes the served worker version in memory.
   Run: node tools/test/update.test.js */
const path = require('path');
const fs = require('fs');
const http = require('http');

function loadPlaywright() {
  try { return require('playwright'); } catch (_) {}
  const fallback = path.resolve(__dirname, '../../../sudoku/node_modules/playwright');
  if (fs.existsSync(fallback)) return require(fallback);
  throw new Error('Playwright not found');
}
const { chromium, webkit, devices } = loadPlaywright();

const ROOT = path.resolve(__dirname, '../..');
const ok = (cond, msg) => { console.log((cond ? 'ok: ' : 'FAIL: ') + msg); if (!cond) process.exitCode = 1; };

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml',
};

function serve(worker) {
  const server = http.createServer((req, res) => {
    let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '');
    if (!rel || rel.endsWith('/')) rel += 'index.html';
    const fp = path.resolve(ROOT, rel);
    if (!fp.startsWith(ROOT + path.sep) || !fs.existsSync(fp) || !fs.statSync(fp).isFile()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    if (rel === 'sw.js') res.end(worker());
    else fs.createReadStream(fp).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

(async () => {
  const orig = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  let worker = orig;
  const server = await serve(() => worker);
  const BASE = `http://127.0.0.1:${server.address().port}/`;
  const ver = orig.match(/const VERSION = '(v[^']+)';/)[1];

  const browser = await chromium.launch();
  const bump = tag => { worker = orig.replace(`'${ver}'`, `'${ver}-${tag}'`); };
  const cacheKeys = page => page.evaluate(() => caches.keys());
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    let page = await ctx.newPage();
    page.on('dialog', d => d.accept());
    await page.goto(BASE);
    await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 20000 });
    ok(await page.isHidden('#update-btn'), 'no Update pill on first install');

    // 1. Busy (silent timer running): update arrives on return to the app → pill, no reload
    await page.evaluate(() => { window.__still.switchTab('timer'); });
    await page.click('[data-act="timer-prep"][data-val="0"]');
    await page.click('[data-act="timer-start"]');
    await page.evaluate(() => { window.__marker = 1; });
    bump('busy');
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForSelector('#update-btn:not([hidden])', { timeout: 30000 });
    await page.waitForTimeout(450); // let the drop-in animation settle
    const box = await page.locator('#update-btn').boundingBox();
    ok(box && box.y < 80, `busy: Update pill shows at the top (y=${box && Math.round(box.y)})`);
    ok(await page.evaluate(() => window.__marker === 1 && window.__still.timer.status === 'running'), 'busy: no auto-reload, timer keeps running');
    fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
    await page.screenshot({ path: path.join(__dirname, 'out', '10-update-pill.png') });

    const other = await ctx.newPage();
    await other.goto(BASE);
    await other.waitForFunction(async oldCache => !(await caches.keys()).includes(oldCache), `still-${ver}`);
    ok(await page.evaluate(() => window.__marker === 1 && window.__still.timer.status === 'running'),
      'another tab activating the update preserves the running timer');
    await other.close();
    await Promise.all([
      page.waitForEvent('framenavigated', { timeout: 20000 }),
      page.click('#update-btn'),   // confirm() auto-accepted above
    ]);
    await page.waitForLoadState('load');
    await page.waitForTimeout(800);
    let keys = await cacheKeys(page);
    ok(keys.includes(`still-${ver}-busy`), 'busy: tapping Update activates the new version');
    ok(!keys.includes(`still-${ver}`), 'busy: old cache removed');
    ok(await page.isHidden('#update-btn'), 'busy: pill gone after reload');
    await page.close();

    // 2. Idle: next launch picks up the new version by itself, no tap
    bump('idle');
    page = await ctx.newPage();
    let navs = 0;
    page.on('framenavigated', f => { if (f === page.mainFrame()) navs++; });
    await page.goto(BASE);
    for (let i = 0; i < 300 && navs < 2; i++) await new Promise(r => setTimeout(r, 100));
    await page.waitForLoadState('load');
    await page.waitForTimeout(1000);
    keys = await cacheKeys(page);
    ok(keys.includes(`still-${ver}-idle`) && !keys.includes(`still-${ver}-busy`), 'idle: new version installed and old cache removed');
    ok(navs >= 2, `idle: app reloaded itself onto the new version (${navs} navigations)`);
    ok(await page.isHidden('#update-btn'), 'idle: no pill shown');
    const phone = await webkit.launch();
    try {
      const offline = await phone.newPage({ ...devices['iPhone 13'] });
      await offline.goto(BASE);
      await offline.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
      await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
      await offline.goto(BASE + '?offline-check', { waitUntil: 'domcontentloaded' });
      await offline.waitForSelector('.clip-card');
      await offline.click('[data-tab="timer"]');
      await offline.click('[data-act="timer-prep"][data-val="0"]');
      await offline.click('[data-act="timer-start"]');
      ok(await offline.evaluate(() => window.__still.timer.status === 'running'),
        'iPhone WebKit: catalog opens and silent timer starts with the origin shut down');
    } finally {
      await phone.close();
    }
  } finally {
    await browser.close();
    if (server.listening) server.close();
  }
  console.log(process.exitCode ? '--- UPDATE FAILURES ---' : '--- UPDATE FLOW PASSED ---');
})().catch(e => { console.error('FATAL', e); process.exitCode = 1; });
