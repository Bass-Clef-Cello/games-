// Opens every hub page and a few dialogs, in desktop and phone sizes, and reports errors.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path');
const passSplash = require('./splash');
const URL = 'file://' + path.join(__dirname, '..', 'faith-and-betrayal.html');
const DIR = process.env.SHOTS || path.join(__dirname, 'shots');
(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  let errs = [];
  for (const [vpName, vp] of [['desk', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
    const page = await browser.newPage({ viewport: vp });
    page.on('pageerror', e => errs.push(vpName + ' pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/ERR_CERT|Failed to load/.test(m.text())) errs.push(vpName + ' console: ' + m.text()); });
    // an old (v1) save must survive the upgrade
    await page.addInitScript(() => { if (!localStorage.getItem('fb_profile_v1')) localStorage.setItem('fb_profile_v1', JSON.stringify({ name: 'Old Save', silver: 321, chars: ['david', 'peter'], items: ['judea', 'pbParchment', 'auraGold'], psalmsRead: [1, 2, 3], ach: { aFirst: 1 }, stats: { games: 4, wins: 2, roleGames: { apostle: 4, peter: 0, judas: 0, jesus: 0 }, roleWins: { apostle: 2, peter: 0, judas: 0, jesus: 0 }, davidWins: 0, trialsWon: 0 } })); });
    await page.goto(URL); await passSplash(page); await page.waitForTimeout(700);
    const kept = await page.evaluate(() => { const P = window.FBUI.P(); return P.name === 'Old Save' && P.silver >= 321 && P.chars.includes('david') && P.ach.aFirst && P.v === 2 && !!localStorage.getItem('fb_profile_backup_v1'); });
    if (!kept) errs.push(vpName + ': old save was not preserved');
    await page.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
    await page.screenshot({ path: path.join(DIR, `hub-${vpName}.png`), fullPage: false });
    for (const k of ['play', 'quests', 'characters', 'cards', 'shop', 'collections', 'psalms', 'library', 'achievements', 'profile']) {
      await page.evaluate(k => window.FBUI.openPage(k), k); await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(DIR, `page-${k}-${vpName}.png`) });
    }
    // dialogs: a character, a card, a shop purchase, a library entry
    await page.evaluate(() => window.FBUI.openPage('characters')); await page.click('[data-char="david"]'); await page.waitForTimeout(300); await page.screenshot({ path: path.join(DIR, `dlg-char-${vpName}.png`) }); await page.keyboard.press('Escape');
    await page.evaluate(() => window.FBUI.openPage('cards')); await page.click('[data-card="r:judas"]'); await page.waitForTimeout(900); await page.screenshot({ path: path.join(DIR, `dlg-card-${vpName}.png`) }); await page.keyboard.press('Escape');
    await page.evaluate(() => window.FBUI.openPage('shop')); await page.click('[data-tab="aura"]'); await page.waitForTimeout(200); const buy = await page.$('[data-buy]:not([disabled])'); if (buy) { await buy.click(); await page.waitForTimeout(300); await page.screenshot({ path: path.join(DIR, `dlg-buy-${vpName}.png`) }); await page.click('#byGo'); }
    await page.evaluate(() => window.FBUI.openPage('library')); await page.click('.lib-item'); await page.waitForTimeout(200); await page.keyboard.press('Escape');
    await page.close();
  }
  console.log('pages:', errs.length ? errs.join('\n') : 'no errors');
  await browser.close();
  process.exit(errs.length ? 1 : 0);
})();
