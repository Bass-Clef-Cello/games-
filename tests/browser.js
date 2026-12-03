// Launch options shared by the browser tests: an older pinned Chromium if it is installed,
// otherwise whatever Playwright finds. WebGL runs on SwiftShader when there is no GPU.
const fs = require('fs');
const OLD = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
module.exports = Object.assign(fs.existsSync(OLD) ? { executablePath: OLD } : {}, { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
