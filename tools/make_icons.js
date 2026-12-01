// Render icons/icon.svg to PNG sizes needed by iOS Home Screen and manifest.
// Usage: NODE_PATH=/home/pipe/Documents/projects/sudoku/node_modules node tools/make_icons.js
const path = require('path');
const fs = require('fs');

function loadPlaywright() {
  try { return require('playwright'); } catch (_) {}
  const fallback = path.resolve(__dirname, '../../sudoku/node_modules/playwright');
  if (fs.existsSync(fallback)) return require(fallback);
  throw new Error('Playwright not found. Run npm i playwright or set NODE_PATH.');
}

const { chromium } = loadPlaywright();

(async () => {
  const svg = fs.readFileSync(path.join(__dirname, '../icons/icon.svg'), 'utf8');
  const browser = await chromium.launch();
  for (const [name, size] of [
    ['apple-touch-icon.png', 180],
    ['icon-192.png', 192],
    ['icon-512.png', 512],
  ]) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(
      `<style>html,body{margin:0;overflow:hidden}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`
    );
    await page.screenshot({ path: path.join(__dirname, '../icons', name) });
    await page.close();
  }
  await browser.close();
  console.log('Icons written: apple-touch-icon.png, icon-192.png, icon-512.png');
})();
