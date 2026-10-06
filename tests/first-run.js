// A brand-new player (empty browser storage) clicks from the title screen into a game,
// using only real clicks, on desktop and phone. Screenshots go to $SHOTS.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path');
const URL = 'file://' + path.join(__dirname, '..', 'faith-and-betrayal.html');
const DIR = process.env.SHOTS || path.join(__dirname, 'shots');
(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  let fail = 0;
  for (const [name, vp] of [['desk', { width: 1366, height: 768 }], ['phone', { width: 390, height: 844, hasTouch: true, isMobile: true }]]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, hasTouch: !!vp.hasTouch, isMobile: !!vp.isMobile });
    const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(URL);
    const tap = async sel => { await page.locator(sel).first().click({ timeout: 8000 }); await page.waitForTimeout(350); };
    await page.waitForSelector('#splash.ready', { timeout: 10000 });          // the logo: title, circle, then Jesus
    await page.screenshot({ path: path.join(DIR, `first-${name}-0-logo.png`) });
    await tap('#splashGo'); await page.waitForTimeout(1200);                // Enter the Council
    if (await page.locator('#lgOk').count()) await tap('#lgOk');           // first-day Silver reward
    await page.screenshot({ path: path.join(DIR, `first-${name}-1-title.png`) });
    await tap('.play-hero');                                                // Take your seat at the Council
    await tap('[data-play="single"]');
    await page.fill('#inName', 'Pilgrim');
    await tap('#setupGo');
    await tap('#tSkip');                                                    // first-time tutorial offer
    for (let i = 0; i < 8 && await page.locator('#cineSkip').isVisible().catch(() => false); i++) await tap('#cineSkip');
    await page.waitForSelector('#rrCard', { timeout: 15000 });
    await tap('#rrCard'); await page.waitForTimeout(1300);
    await page.screenshot({ path: path.join(DIR, `first-${name}-2-role.png`) });
    await tap('#rrGo');
    if (await page.locator('#trNo').isVisible().catch(() => false)) await tap('#trNo');
    for (let i = 0; i < 6 && await page.locator('#cineSkip').isVisible().catch(() => false); i++) await tap('#cineSkip');
    await page.waitForTimeout(3500);
    const st = await page.evaluate(() => ({ game: !document.querySelector('#screen-game').classList.contains('hidden'), phase: window.__game && window.__game.phase }));
    await page.screenshot({ path: path.join(DIR, `first-${name}-3-table.png`) });
    const ok = st.game && ['event', 'disc'].includes(st.phase) && !errors.length;
    if (!ok) fail++;
    console.log(name, ok ? 'ok' : 'FAIL', JSON.stringify(st), errors.length ? errors : '');
    await ctx.close();
  }
  await browser.close(); process.exit(fail ? 1 : 0);
})();
