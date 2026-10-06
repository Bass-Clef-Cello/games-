// Gets past the startup logo cinematic the way a player would: Escape shows the whole logo,
// a second Escape enters the hub. Resolves once the splash has gone.
module.exports = async page => {
  await page.waitForSelector('#splash:not(.hidden)', { timeout: 8000 });
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#splash.hidden', { state: 'attached', timeout: 8000 });
  await page.waitForTimeout(500);
};
