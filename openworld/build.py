"""Adds Jerusalem at Night (the open-world phase) to a copy of the game.
Usage: python3 openworld/build.py [in.html] [out.html]
Defaults: faith-and-betrayal.html -> faith-and-betrayal-open-world-test.html
The real game file is only changed if you pass it as the output."""
import base64, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'faith-and-betrayal.html')
dst = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, 'faith-and-betrayal-open-world-test.html')
s = open(src, encoding='utf-8').read()
assert 'JERUSALEM AT NIGHT' not in s, 'this file already has the open world'
read = lambda *p: open(os.path.join(HERE, *p), encoding='utf-8').read()
def rep(a, b, count=1):
    global s
    assert s.count(a) == count, (a[:90], s.count(a))
    s = s.replace(a, b)

# ---------------- engine ----------------
rep('\nroot.FB = { Game, GameEnd,', '\n' + read('src', 'engine-world.js') + '\nroot.FB = { Game, GameEnd, JERUSALEM, WORLD, ROBE_NAMES, segHitsBox,')
rep('    this.T = opts.timers;\n', "    this.openWorld = !!opts.openWorld && opts.mode !== 'local';\n    this.T = this.openWorld ? Object.assign({ world: opts.timers.disc, gather: Math.max(60000, opts.timers.disc / 3) }, opts.timers) : opts.timers;\n")
rep('    this.setupPlayers(opts.humans || []);\n  }', '    this.setupPlayers(opts.humans || []);\n    this.worldSetup();\n  }')
rep('        await this.discussion();\n        await this.mission();', '        if (this.openWorld) await this.jerusalem();\n        await this.discussion();\n        await this.mission();')
rep("    this.setPhase('disc', extra ? extraMs : this.T.disc);", "    const D = this.openWorld ? this.T.gather : this.T.disc;\n    this.setPhase('disc', extra ? extraMs : D);")
rep("      this.mod(this.round === 1 ? 'The Council will now convene. Speak freely. Lie if you must.' : 'The Council convenes once more.');",
    "      this.mod(this.openWorld ? 'Everyone is back at the table in the Upper Room. The Gathering begins: say what you saw in the streets.' : this.round === 1 ? 'The Council will now convene. Speak freely. Lie if you must.' : 'The Council convenes once more.');")
rep('      this.clueAt = rand() < 0.75 ? this.T.disc * (0.2 + rand() * 0.55) : null;\n      this.miracleAt = this.modMiracleRounds.includes(this.round) ? this.T.disc * (0.3 + rand() * 0.45) : null;\n',
    '      this.clueAt = rand() < 0.75 ? D * (0.2 + rand() * 0.55) : null;\n      this.miracleAt = this.modMiracleRounds.includes(this.round) ? D * (0.3 + rand() * 0.45) : null;\n'
    '      if (this.worldSign) { this.worldSign = false; this.clueAt = Math.min(D * 0.12, 9000); }\n')

# ---------------- interface ----------------
rep("const PHASES = { event: ['Event Card', ''],", "const PHASES = { event: ['Event Card', ''], world: ['Jerusalem at Night', 'Before the Gathering'],")
rep('\nph.disc|', '\nph.world|Jerusalem at Night|Jerusalén de noche|Jérusalem la nuit|Gerusalemme di notte|Jerusalem bei Nacht|Jerusalém à noite|Jerozolima nocą|Hierusalem nocte|Ιερουσαλήμ τη νύχτα|ירושלים בלילה|밤의 예루살렘\nph.disc|')
rep('  pub: e => {\n    if (e.type === \'accuse\'', "  world: (k, d) => { if (typeof World3D !== 'undefined') World3D.event(k, d); },\n  pub: e => {\n    if (e.type === 'accuse'")
rep('  game = new FB.Game({ mode: cfg.mode,', "  if (typeof World3D !== 'undefined') World3D.stop();\n  game = new FB.Game({ openWorld: !!cfg.openWorld && cfg.mode === 'single', mode: cfg.mode,")
rep('  game.abort();', "  game.abort(); if (typeof World3D !== 'undefined') World3D.stop();")
rep("timers: { disc: p[0] * 60000, mission: p[1] * 60000, phar: p[2] * 60000, vote: p[3] * 60000 } };",
    "openWorld: mode === 'single' && openWorldOn, timers: { disc: p[0] * 60000, mission: p[1] * 60000, phar: p[2] * 60000, vote: p[3] * 60000, world: p[0] * 60000, gather: Math.max(60000, p[0] * 20000) } };")
rep('    <div class="field hidden" id="fCustom">', '''    <div class="field" id="fWorld">
      <label id="lblWorld">Jerusalem at night</label>
      <div class="preset-row" id="worldRow">
        <button class="preset" data-w="on" aria-pressed="true"><strong>Open world</strong><span>Each round begins with a walk through Jerusalem by night: tasks, clues and sabotage. Then a short Gathering at the table.</span></button>
        <button class="preset" data-w="off" aria-pressed="false"><strong>Table only</strong><span>The classic game around the table.</span></button>
      </div>
    </div>
    <div class="field hidden" id="fCustom">''')
rep("  $('#fCustom').classList.toggle('hidden', !custom);", "  $('#fCustom').classList.toggle('hidden', !custom);\n  $('#fWorld').classList.toggle('hidden', m !== 'single');")
rep("$('#presetRow').addEventListener('click',", "let openWorldOn = true;\n$('#worldRow').addEventListener('click', e => { const b = e.target.closest('.preset'); if (!b) return; openWorldOn = b.dataset.w === 'on'; $('#worldRow').querySelectorAll('.preset').forEach(x => x.setAttribute('aria-pressed', x === b)); });\n$('#presetRow').addEventListener('click',")
rep('<h4>${esc(t(\'g.publicRecord\'))} · <span class="${nameTone(sp)}">${esc(sp.name)}</span></h4>',
    '<h4>${esc(t(\'g.publicRecord\'))} · <span class="${nameTone(sp)}">${esc(sp.name)}</span></h4>${game.openWorld && sp.robe != null ? `<p class="sub" style="margin:.1rem 0 .4rem">Wears a ${FB.ROBE_NAMES[sp.robe][0]} robe in the streets</p>` : \'\'}')
rep('<div id="cine" class="hidden"></div>', '''<div id="cine" class="hidden"></div>
<div id="world" class="hidden" role="application" aria-label="Jerusalem at night">
  <canvas id="worldCanvas"></canvas>
  <div id="wTags" aria-hidden="true"></div>
  <div class="w-top">
    <div class="w-clock"><span class="w-title">Jerusalem at Night</span><b id="wTime">6:00</b><span id="wPlace"></span></div>
    <div class="w-work"><div class="w-workbar"><i id="wWorkFill"></i></div><span id="wWorkTxt"></span></div>
    <button class="btn small" id="wHelp" aria-label="Controls">?</button>
  </div>
  <div id="wDark" class="w-dark hidden">The lamps are out</div>
  <aside class="w-side"><div id="wTasks"></div><p id="wRobe"></p><p id="wRole"></p><button class="btn small primary hidden" id="wReturn">Return to the Upper Room</button></aside>
  <canvas id="wMap" width="200" height="170" aria-label="Map"></canvas>
  <div id="wPrompt" class="hidden"><span class="w-pkey"></span><span class="w-plabel"></span><span class="w-pbar"><i class="w-pfill"></i></span></div>
  <div id="wToasts" aria-live="polite"></div>
  <div id="wSab" class="hidden"><button class="btn small" id="wsDark">Put out the lamps<small></small></button><button class="btn small" id="wsBlock">Block a street<small></small></button><button class="btn small" id="wsSpill">Undo nearby work<small></small></button></div>
  <div id="wStick"><span id="wKnob"></span></div>
  <button id="wHand" aria-label="Hold to do the task here">✋</button>
  <div id="wKeys" class="hidden"><b>Controls</b><br>Move: W A S D or the arrow keys · Shift: walk slowly<br>Look: drag with the mouse, or Q and R · Wheel: zoom<br>Hold E or Space at a gold ring to do a task<br>Click the ground to walk there · Tab: tasks · M: bigger map<br>On a phone: the stick on the left, hold ✋ to work<br><button class="btn small" onclick="this.parentNode.classList.add('hidden')">Got it</button></div>
  <div id="wLoading"><p>Night falls on Jerusalem…</p></div>
</div>''')
CSS = r'''
/* ===================== JERUSALEM AT NIGHT ===================== */
#world{ position:fixed; inset:0; z-index:30; background:#05060c; color:var(--vellum); overflow:hidden; touch-action:none; user-select:none; -webkit-user-select:none; }
#worldCanvas{ position:absolute; inset:0; width:100%; height:100%; display:block; cursor:grab; }
#wTags{ position:absolute; inset:0; pointer-events:none; }
.w-tag{ position:absolute; left:0; top:0; font-family:var(--f-head); font-size:.78rem; color:#efe6d0; text-shadow:0 1px 3px #000, 0 0 6px #000; white-space:nowrap; display:flex; align-items:center; gap:.3rem; will-change:transform; }
.w-tag i{ width:.55rem; height:.55rem; border-radius:50%; border:1px solid rgba(255,255,255,.5); display:inline-block; }
.w-tag small{ color:var(--silver); }
.w-top{ position:absolute; left:50%; top:calc(.6rem + env(safe-area-inset-top,0px)); transform:translateX(-50%); display:flex; gap:.8rem; align-items:center; background:rgba(8,6,4,.72); border:1px solid rgba(201,150,58,.35); border-radius:12px; padding:.45rem .8rem; backdrop-filter:blur(4px); max-width:calc(100vw - 1.2rem); }
.w-clock{ display:flex; flex-direction:column; align-items:center; line-height:1.1; min-width:6.5rem; }
.w-title{ font-family:var(--f-head); font-size:.68rem; letter-spacing:.12em; text-transform:uppercase; color:var(--gold); }
#wTime{ font-family:var(--f-head); font-size:1.4rem; }
#wPlace{ font-size:.72rem; color:var(--silver); font-style:italic; }
.w-work{ display:flex; flex-direction:column; gap:.25rem; min-width:9rem; font-size:.75rem; color:var(--silver); }
.w-workbar{ height:.5rem; border-radius:99px; background:rgba(255,255,255,.1); overflow:hidden; }
.w-workbar i{ display:block; height:100%; width:0; background:linear-gradient(90deg,#c9963a,#f2d08a); transition:width .4s; }
.w-dark{ position:absolute; top:4.6rem; left:50%; transform:translateX(-50%); color:#E9A0A0; font-family:var(--f-head); font-size:.8rem; letter-spacing:.1em; text-transform:uppercase; text-shadow:0 0 8px #000; }
.w-side{ position:absolute; left:calc(.6rem + env(safe-area-inset-left,0px)); top:calc(.6rem + env(safe-area-inset-top,0px)); width:min(17rem, 42vw); background:rgba(8,6,4,.72); border:1px solid rgba(201,150,58,.3); border-radius:12px; padding:.6rem .75rem; font-size:.8rem; max-height:calc(100vh - 13rem); overflow:auto; }
.w-side h4{ margin:0 0 .35rem; font-family:var(--f-head); font-size:.8rem; color:var(--gold); letter-spacing:.06em; }
.w-fake{ color:#E9A0A0; font-size:.7rem; }
.w-task{ display:grid; grid-template-columns:1.1rem 1fr; gap:0 .3rem; margin:.25rem 0; line-height:1.25; }
.w-task small{ grid-column:2; color:var(--silver); font-size:.7rem; }
.w-task.done{ opacity:.5; text-decoration:line-through; }
.w-task.w-red span{ color:#E07A7A; }
#wTasks.collapsed .w-task, #wTasks.collapsed ~ p{ display:none; }
#wTasks h4{ cursor:pointer; }
#wTasks.collapsed h4::after{ content:' ▸'; }
#wRobe, #wRole{ margin:.45rem 0 0; color:var(--silver); font-size:.74rem; line-height:1.35; }
#wReturn{ margin-top:.6rem; width:100%; }
#wMap{ position:absolute; right:calc(.6rem + env(safe-area-inset-right,0px)); top:calc(.6rem + env(safe-area-inset-top,0px)); width:200px; height:170px; border-radius:10px; border:1px solid rgba(201,150,58,.35); }
#wMap.big{ width:min(520px, 90vw); height:auto; aspect-ratio:200/170; z-index:3; }
#wPrompt{ position:absolute; left:50%; bottom:calc(6.5rem + env(safe-area-inset-bottom,0px)); transform:translateX(-50%); background:rgba(8,6,4,.8); border:1px solid var(--gold); border-radius:10px; padding:.5rem .9rem; display:flex; flex-direction:column; align-items:center; gap:.25rem; min-width:15rem; }
.w-pkey{ font-family:var(--f-head); font-size:.7rem; letter-spacing:.1em; text-transform:uppercase; color:var(--gold); }
.w-plabel{ font-size:.95rem; }
.w-pbar{ width:100%; height:.35rem; background:rgba(255,255,255,.12); border-radius:99px; overflow:hidden; }
.w-pfill{ display:block; height:100%; width:0; background:var(--gold); }
#wToasts{ position:absolute; left:50%; top:5.6rem; transform:translateX(-50%); display:flex; flex-direction:column; gap:.4rem; width:min(34rem, 92vw); pointer-events:none; }
.w-toast{ background:rgba(8,6,4,.86); border:1px solid rgba(232,223,200,.3); border-radius:10px; padding:.5rem .8rem; font-size:.88rem; line-height:1.35; transition:opacity .8s; }
.w-toast.gold{ border-color:var(--gold); }
.w-toast.red{ border-color:#a8423a; color:#f0c7c2; }
.w-toast.out{ opacity:0; }
#wSab{ position:absolute; right:calc(.6rem + env(safe-area-inset-right,0px)); bottom:calc(.8rem + env(safe-area-inset-bottom,0px)); display:flex; flex-direction:column; gap:.35rem; }
#wSab .btn{ border-color:#a8423a; color:#f0c7c2; display:flex; flex-direction:column; align-items:flex-start; text-align:left; }
#wSab small{ font-size:.68rem; color:var(--silver); }
#wSab .btn:disabled{ opacity:.5; }
#wStick, #wHand{ display:none; }
#wKeys{ position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); background:rgba(8,6,4,.92); border:1px solid var(--gold); border-radius:12px; padding:1rem 1.2rem; line-height:1.7; font-size:.9rem; max-width:min(30rem, 92vw); z-index:4; }
#wLoading{ position:absolute; inset:0; display:flex; align-items:center; justify-content:center; background:#05060c; font-family:var(--f-head); color:var(--gold); letter-spacing:.08em; text-align:center; padding:1rem; }
#wLoading.hidden{ display:none; }
@media (pointer: coarse), (max-width: 760px){
  #wStick{ display:block; position:absolute; left:calc(1rem + env(safe-area-inset-left,0px)); bottom:calc(1rem + env(safe-area-inset-bottom,0px)); width:120px; height:120px; border-radius:50%; background:rgba(255,255,255,.06); border:1px solid rgba(232,223,200,.3); touch-action:none; }
  #wKnob{ position:absolute; left:50%; top:50%; width:52px; height:52px; margin:-26px; border-radius:50%; background:rgba(232,223,200,.25); border:1px solid rgba(232,223,200,.5); }
  #wHand{ display:block; position:absolute; right:calc(1rem + env(safe-area-inset-right,0px)); bottom:calc(1rem + env(safe-area-inset-bottom,0px)); width:76px; height:76px; border-radius:50%; font-size:2rem; background:rgba(201,150,58,.25); border:1px solid var(--gold); color:#fff; touch-action:none; }
  #wSab{ bottom:calc(6.4rem + env(safe-area-inset-bottom,0px)); }
  .w-side{ top:auto; bottom:calc(9rem + env(safe-area-inset-bottom,0px)); width:min(15rem, 60vw); max-height:30vh; font-size:.72rem; }
  #wMap{ width:120px; height:102px; top:calc(5.4rem + env(safe-area-inset-top,0px)); }
  .w-top{ gap:.5rem; padding:.35rem .55rem; }
  .w-work{ min-width:6rem; }
  #wPrompt{ bottom:calc(8.5rem + env(safe-area-inset-bottom,0px)); min-width:12rem; }
  #wToasts{ top:9rem; }
}
body.in-world #overlayRoot{ z-index:60; }
'''
i = s.index('</style>'); s = s[:i] + CSS + s[i:]

# ---------------- three.js, assets, the 3-D city ----------------
A = os.path.join(HERE, 'assets')
glb = {k: base64.b64encode(open(os.path.join(A, k + '.glb'), 'rb').read()).decode() for k in ['man', 'woman', 'hair_beard', 'hair_long', 'hair_simpleparted', 'hair_buns', 'anims']}
sky = base64.b64encode(open(os.path.join(A, 'night-sky.jpg'), 'rb').read()).decode()
assets = 'window.WORLD_ASSETS = { sky: "%s", glb: { %s } };' % (sky, ', '.join('%s: "%s"' % (k, v) for k, v in glb.items()))
three = read('vendor', 'three-r170-gltf.min.js')
assert '</script' not in three
tail = ('<script id="three-js">/* three.js r170, MIT License, https://threejs.org */\n' + three + '</script>\n'
        '<script id="world-assets">/* Characters: Universal Base Characters by Quaternius (CC0). Animation: Universal Animation Library by Quaternius (CC0). Sky: kloofendal_48d_partly_cloudy_puresky by Poly Haven (CC0), turned to night. */\n' + assets + '</script>\n'
        )
rep('</body>', tail + '</body>')
# the 3-D city lives inside the interface script, next to the game it draws
rep('window.FBUI = {', read('src', 'world3d.js') + 'window.__world3d = World3D;\nwindow.FBUI = {')
if 'test' in os.path.basename(dst):
    s = s.replace('<title>Faith & Betrayal</title>', '<title>Jerusalem at Night</title>', 1)
open(dst, 'w', encoding='utf-8').write(s)
print('wrote', dst, round(len(s.encode()) / 1e6, 2), 'MB')
