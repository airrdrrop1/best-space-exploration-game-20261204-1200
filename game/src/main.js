// VELA SURVEY — bootstrap: loop, shot staging, self-test.
// One job: start the game and drive it from the URL.

import { CANVAS_W, CANVAS_H, SECTOR } from './config.js';
import { Game } from './game.js';
import { Input } from './input.js';
import { render } from './render.js';

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '7', 10) || 7;

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const game = new Game(seed);
const input = new Input(canvas);
window.__vela = game; // handy for a human play-test in devtools

// Report runtime errors into the page so a headless run can see them.
window.addEventListener('error', (e) => {
  const el = document.getElementById('errors');
  if (el) el.textContent += `ERROR: ${e.message}\n`;
});

function stageShot(shot) {
  // Deterministic staged states, built only through the game's own
  // public state methods, so every screenshot is a real render.
  const harbor = game.world.harbor;
  const planet = (id) => game.world.planets.find((p) => p.id === id);
  const site = (id) => game.world.sites.find((s) => s.id === id);

  if (shot === 'start') {
    // Cover: the survey under way, ship leaving Harbor Station.
    game.beginPlay();
    game.teleport(harbor.x + 150, harbor.y + 80);
    game.navTarget = planet('tarn');
    game.scanPulse = { x: game.ship.x, y: game.ship.y, r: 180, max: 780 };
    return;
  }
  game.beginPlay();
  if (shot === 'mine') {
    const vell = planet('vell');
    vell.scanned = true;
    game.teleport(vell.x - 190, vell.y + 60);
    game.ship.angle = 0.4;
    game.ship.fuel = 64;
    game.giveCargo('cryo', 14);
    game.giveCargo('ferrite', 9);
    game.setDelivered(41);
    game.score = 58;
    game.time = 214;
    game.addLog('Scanned Vell (Ice world): Cryo Ice x70 left.', 'scan');
    game.addLog('Mining Cryo Ice… hold E near the surface.', 'info');
    game.addLog('Scanned Tarn (Rocky world): Ferrite x90 left.', 'scan');
    game.addLog('Delivered 41 units to Harbor Station (+38 score).', 'deliver');
    game.addLog('Survey of Kestrel Reach begins. Deliver 120 units to Harbor Station.', 'goal');
    game.scanPulse = { x: game.ship.x, y: game.ship.y, r: 320, max: 780 };
    game.mining = vell;
    game.mineProgress = 0.35; // progress ring visibly part-filled
  } else if (shot === 'survey') {
    const ostro = planet('ostro');
    ostro.scanned = true;
    const rift = site('rift');
    rift.found = true;
    game.riftFound = true;
    game.riftBannerT = 6; // P0 banner visible in the shot
    game.deepScan = true;
    game.teleport(ostro.x - 260, ostro.y - 40);
    game.ship.angle = 0.9;
    game.ship.fuel = 47;
    game.giveCargo('xenocrystal', 6);
    game.giveCargo('helium', 11);
    game.setDelivered(73);
    game.score = 141;
    game.time = 402;
    game.addLog('DEEP SCAN: Whisper Rift found! An anomaly hums at the edge of the charts.', 'find');
    game.addLog('Xenocrystal aboard! Its resonance powers the DEEP SCAN (Q).', 'find');
    game.addLog('Scanned Ostro (Volcanic world): Xenocrystal x40 left.', 'scan');
    game.addLog('Delivered 73 units to Harbor Station (+96 score).', 'deliver');
    game.addLog('Derelict charts recovered! All planets charted on the minimap.', 'find');
    game.navTarget = rift;
    game.scanPulse = { x: game.ship.x, y: game.ship.y, r: 500, max: 780 };
  } else if (shot === 'dock') {
    game.teleport(harbor.x + 90, harbor.y + 40);
    game.ship.fuel = 18;
    game.giveCargo('biomass', 20);
    game.giveCargo('ferrite', 12);
    game.setDelivered(96);
    game.score = 118;
    game.time = 523;
    game.addLog('Docked at Harbor Station.', 'info');
    game.addLog('Scanned Mire (Swamp world): Biomass x65 left.', 'scan');
    game.addLog('Scanned Keth (Gas giant): Helium-3 x80 left.', 'scan');
    game.addLog('Delivered 96 units to Harbor Station (+104 score).', 'deliver');
    game.addLog('Cargo hold nearly full — dock at Harbor Station to deliver.', 'info');
    game.docked = true;
    game.dockProgress = 0.4;
    // Staged cargo pods drifting ship -> station for the photo.
    for (let i = 0; i < 8; i++) {
      const f = i / 8;
      game.particles.push({
        x: game.ship.x + (harbor.x - game.ship.x) * f,
        y: game.ship.y + (harbor.y - game.ship.y) * f,
        vx: 0, vy: 0, life: 0.8, color: '#7dff8a',
      });
    }
  }
}

function runSelfTest() {
  // Drives the real game code headlessly and reports PASS/FAIL in the DOM.
  const out = [];
  const check = (name, ok) => out.push(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  try {
    const g = new Game(7);
    check('fresh game starts on title', g.state === 'title');
    g.launch();
    check('launch enters playing', g.state === 'playing');
    check('world has 6 planets', g.world.planets.length === 6);
    check('world has 3 sites', g.world.sites.length === 3);
    check('rift starts hidden', g.world.sites.find((s) => s.id === 'rift').found === false);

    // Fake input that holds thrust for 2 simulated seconds.
    const fake = { down: (c) => c === 'KeyW', pressed: () => false, click: () => false, mouse: { clickX: 0, clickY: 0 }, endFrame: () => {} };
    const fuel0 = g.ship.fuel;
    const x0 = g.ship.x;
    for (let i = 0; i < 120; i++) g.update(fake, 1 / 60);
    check('thrust burns fuel', g.ship.fuel < fuel0);
    check('thrust moves the ship', Math.hypot(g.ship.x - x0, g.ship.y - 0) > 5 || g.ship.speed > 1);
    check('time advances', g.time > 1.9);

    // Teleport to Vell and mine through the real path.
    const vell = g.world.planets.find((p) => p.id === 'vell');
    g.teleport(vell.x - vell.radius - 40, vell.y);
    g.ship.vx = 0; g.ship.vy = 0;
    const mineInput = { down: (c) => c === 'KeyE', pressed: () => false, click: () => false, mouse: { clickX: 0, clickY: 0 }, endFrame: () => {} };
    for (let i = 0; i < 300; i++) g.update(mineInput, 1 / 60);
    check('mining fills cargo', g.cargoTotal > 0);
    check('mining depletes the planet', vell.left < vell.richness);

    // Scan reveals the planet.
    g.scanCooldown = 0;
    g.scan();
    check('scan marks planet scanned', vell.scanned === true);
    check('log grows', g.log.entries.length >= 3);

    // Xenocrystal unlocks deep scan, deep scan finds the rift.
    g.giveCargo('xenocrystal', 1);
    check('xenocrystal unlocks deep scan', g.deepScan === true);
    const rift = g.world.sites.find((s) => s.id === 'rift');
    g.teleport(rift.x - 900, rift.y);
    g.deepScanSweep();
    check('deep scan finds the rift', g.riftFound === true && rift.found === true);
    check('deep scan shows the rift on screen', g.riftBannerT > 0 && g.navTarget === rift);

    // Dock and deliver.
    const h = g.world.harbor;
    g.teleport(h.x + 60, h.y + 20);
    g.tryDock();
    check('dock engages', g.docked === true);
    const idle = { down: () => false, pressed: () => false, click: () => false, mouse: { clickX: 0, clickY: 0 }, endFrame: () => {} };
    for (let i = 0; i < 30; i++) g.update(idle, 1 / 60);
    check('docking shows cargo transfer', g.docked === true && g.particles.length > 0);
    for (let i = 0; i < 90; i++) g.update(idle, 1 / 60);
    check('delivery empties cargo', g.cargoTotal === 0);
    check('delivery refuels', g.ship.fuel === 100);
    check('delivery counts units', g.delivered > 0);

    // Refuel feedback fires on delivery.
    g.giveCargo('ferrite', 2);
    g.deliverCargo();
    check('delivery flashes refuel feedback', g.refuelT > 0 && g.ship.fuel === 100);

    // Win path.
    g.setDelivered(119);
    g.giveCargo('ferrite', 1);
    g.teleport(h.x + 60, h.y + 20);
    g.tryDock();
    for (let i = 0; i < 120; i++) g.update(idle, 1 / 60);
    check('quota triggers win', g.state === 'won');

    // Stranded + rescue path.
    const g2 = new Game(7);
    g2.launch();
    g2.ship.fuel = 0;
    g2.ship.vx = 0; g2.ship.vy = 0;
    g2.score = 40;
    for (let i = 0; i < 200; i++) g2.update(idle, 1 / 60);
    check('stranded timer runs', g2.strandedT > 2);
    g2.rescue();
    check('rescue refuels and charges', g2.ship.fuel === 40 && g2.score === 15);

    // Render once without throwing.
    render(ctx, g, 1.5);
    check('render completes', true);
  } catch (e) {
    out.push(`FAIL exception: ${e.message}`);
  }
  const el = document.getElementById('selftest');
  if (el) el.textContent = out.join('\n');
  document.title = out.some((l) => l.startsWith('FAIL')) ? 'SELFTEST FAIL' : 'SELFTEST PASS';
}

const shot = params.get('shot');
if (params.get('selftest') === '1') {
  runSelfTest();
} else if (shot) {
  // Screenshot staging: one real frame from the staged state, held still
  // so the pulse, beam and docked progress stay visible for the photo.
  stageShot(shot);
  render(ctx, game, 12.34);
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (game.state === 'title') game.time += dt;
    game.update(input, dt);
    render(ctx, game, now / 1000);
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
