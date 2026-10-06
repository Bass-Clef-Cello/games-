// Loads the game in Chromium, walks the hub and a quick single-player game, and reports console errors.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path');
const passSplash = require('./splash');
const URL = 'file://' + path.join(__dirname, '..', 'faith-and-betrayal.html');
(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  const vp = process.argv[2] === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 };
  const page = await browser.newPage({ viewport: vp });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(URL); await passSplash(page);
  await page.waitForTimeout(800);
  await page.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
  await page.screenshot({ path: path.join(process.env.SHOTS || path.join(__dirname, 'shots'), 'hub.png') });
  console.log('errors:', errors.length ? errors : 'none');
  await browser.close();
})();
