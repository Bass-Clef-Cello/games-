// ============================================================================
// 15-main — boot and the main loop.
// ============================================================================
const clock = new THREE.Clock(); let _accFrame = 0;
function frame() {
  requestAnimationFrame(frame);
  let dt = Math.min(clock.getDelta(), 0.1);
  const cap = SET.data.gfx.fpsCap; if (cap) { _accFrame += dt; if (_accFrame < 1 / cap - 0.002) return; dt = Math.min(_accFrame, 0.05); _accFrame = 0; }
  INPUT.poll(dt); ART.uTime.value += dt;
  if (MATCH && !LOBBY.active) {
    const step = MATCH.paused ? 0 : dt;
    if (!MATCH.paused) {
      // sub-step for stable physics at low frame rates
      const n = Math.max(1, Math.ceil(step / 0.034)); for (let i = 0; i < n; i++) { updateMatch(step / n); if (i === 0) INPUT.prev = new Map(INPUT.cur); /* presses count once */ }
    }
    if (!MATCH.paused || MATCH.phase === 'ended') { FX.updateParticles(dt); FX.updateTracers(dt); FX.updateDebris(dt); updateRings(dt); }
    updateCamera(dt); updateDamageNumbers(dt); updateHUD(dt); updateInventory(dt); updateTutorial(dt);
    ART.uCam.value.copy(camera.position); updateSkyArt(dt, camera.position); GROUND.update(camera.position); updatePropWobble(dt); updateTerrain(); updateCityLOD(); updateWeather(MATCH.paused ? 0 : dt); updateGrassPush(); updateAuras(MATCH.paused ? 0 : dt); updateWaterBodies(dt); if (!MATCH.paused) GFXQ.watch(dt);
    sun.position.copy(camera.position).addScaledVector(SUN_DIR, 200); sun.target.position.copy(camera.position); sky.position.copy(camera.position);
    renderer.render(scene, camera);
  } else renderLobby(dt);
}
async function boot() {
  const bar = $('#loadBar'), tip = $('#loadTip'), step = (f, t) => { bar.style.width = (f * 100) + '%'; if (t) tip.textContent = t; return new Promise(r => setTimeout(r, 0)); };
  window.__BP_BOOT = true;
  SET.load(); await step(0.05, 'Generating The Frontier…');
  generateWorld(f => { bar.style.width = (5 + f * 80) + '%'; });
  await step(0.88, 'Drawing the map…'); buildMapImage(); snapshotEnv(); hvInit();
  await step(0.94, 'Loading your profile…'); SAVE.load();
  await step(1, 'Ready.');
  // warm up shaders so the first match starts smoothly
  renderer.compile(scene, camera);
  $('#loading').classList.add('hidden'); showMenu(); frame(); netInit();
  window.__BP_READY = true;
}
boot().catch(e => { console.error(e); $('#loadTip').textContent = 'Something went wrong while loading: ' + e.message; });
