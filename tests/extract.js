// Pulls the DOM-free engines out of the single-file game so they can be simulated headlessly.
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(process.env.FB_FILE || path.join(__dirname, '..', 'faith-and-betrayal.html'), 'utf8');
function engine() {
  const m = src.match(/<script id="engine">([\s\S]*?)<\/script>/);
  const g = {};
  new Function('globalThis', 'window', m[1].replace("(typeof window !== 'undefined' ? window : globalThis)", '(globalThis)'))(g, undefined);
  return g.FB;
}
function hod() {
  const a = src.indexOf('const HOD = (() => {'), b = src.indexOf('})();', a);
  return new Function(src.slice(a, b + 5) + '\nreturn HOD;')();
}
module.exports = { engine, hod, src };
