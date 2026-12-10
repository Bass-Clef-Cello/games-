// Builds a self-contained static copy of the client (offline play vs AI) into dist/ or argv[2].
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2] || join(root, 'dist');
rmSync(out, { recursive: true, force: true });
for (const d of ['css', 'js', 'shared', 'vendor']) mkdirSync(join(out, d), { recursive: true });
copyFileSync(join(root, 'client/css/style.css'), join(out, 'css/style.css'));
for (const f of readdirSync(join(root, 'client/js'))) writeFileSync(join(out, 'js', f), readFileSync(join(root, 'client/js', f), 'utf8').replaceAll("'/shared/", "'../shared/"));
for (const f of readdirSync(join(root, 'shared'))) copyFileSync(join(root, 'shared', f), join(out, 'shared', f));
copyFileSync(join(root, 'node_modules/three/build/three.module.js'), join(out, 'vendor/three.module.js'));
let html = readFileSync(join(root, 'client/index.html'), 'utf8')
  .replace(', viewport-fit=cover', '')
  .replace('href="/css/style.css"', 'href="css/style.css"')
  .replace('"/vendor/three.module.js"', '"./vendor/three.module.js"').replace('"/vendor/jsm/"', '"./vendor/jsm/"')
  .replace('src="/js/main.js"', 'src="js/main.js"')
  .replace('<title>Blackout Protocol</title>', `<title>Blackout Protocol</title>
<meta name="claude:search" content="Blackout Protocol is a 3D asymmetric survival horror game in the browser: one Hunter chases Survivors through dark facilities. Survivors hack terminals, hide in lockers, crawl through vents and escape through powered exits; the Hunter captures them in stasis cradles. This copy plays offline against AI players, like a hide-and-seek chase game.">
<script>window.BP_STATIC = true; try { localStorage.getItem('x'); } catch { const m = new Map(); try { Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) } }); } catch { } }</script>`);
writeFileSync(join(out, 'index.html'), html);
console.log('static build ->', out);
