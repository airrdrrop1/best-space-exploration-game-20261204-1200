// VELA SURVEY — the game itself: state, scan, mine, dock, win, lose.
// One job: the rules that turn flying into a survey.

import {
  CANVAS_W, CANVAS_H, WORLD_W, WORLD_H, SECTOR, RESOURCES,
  FUEL_MAX, CARGO_MAX, DELIVER_QUOTA, SCAN_RADIUS, SCAN_COOLDOWN,
  MINE_RANGE, DOCK_RANGE, MINE_TICK, RESCUE_FUEL, RESCUE_COST,
  DEEP_SCAN_RANGE,
} from './config.js';
import { buildWorld, bodyAt, nearestScannable } from './world.js';
import { createShip, stepShip } from './ship.js';
import { DiscoveryLog, formatClock } from './discoveries.js';
import { SoundBank } from './audio.js';

export class Game {
  constructor(seed) {
    this.seed = seed;
    this.world = buildWorld(seed);
    this.ship = createShip(SECTOR.harbor.x + 140, SECTOR.harbor.y + 60);
    this.log = new DiscoveryLog();
    this.sound = new SoundBank();
    this.state = 'title'; // title | playing | won
    this.time = 0;
    this.cargo = {}; // resource id -> units aboard
    this.cargoTotal = 0;
    this.delivered = 0;
    this.score = 0;
    this.scanCooldown = 0;
    this.scanPulse = null; // {x, y, r, max}
    this.mining = null; // body being mined
    this.mineProgress = 0;
    this.docked = false;
    this.dockProgress = 0;
    this.navTarget = null; // body the player clicked
    this.toast = '';
    this.toastT = 0;
    this.strandedT = 0;
    this.deepScan = false; // unlocked by carrying Xenocrystal
    this.riftFound = false;
    this.riftBannerT = 0; // seconds the "RIFT FOUND" banner stays on screen
    this.refuelT = 0; // seconds the refuel flash stays visible
    this.derelictRead = false;
    this.particles = [];
    this.camera = { x: this.ship.x - CANVAS_W / 2, y: this.ship.y - CANVAS_H / 2 };
    this.flash = 0;
  }

  cargoOf(id) {
    return this.cargo[id] || 0;
  }

  addLog(text, kind) {
    this.log.clock = this.time;
    this.log.add(text, kind);
  }

  setToast(text, seconds) {
    this.toast = text;
    this.toastT = seconds || 3;
  }

  launch() {
    if (this.state !== 'title') return;
    this.state = 'playing';
    this.sound.ensure();
    this.addLog(`Survey of ${SECTOR.name} begins. Deliver ${DELIVER_QUOTA} units to Harbor Station.`, 'goal');
    this.addLog('Harbor Station charts Tarn, Vell, Ostro, Mire, Keth, Solace.', 'info');
  }

  reset() {
    const seed = this.seed;
    const fresh = new Game(seed);
    Object.assign(this, fresh);
  }

  // --- actions ----------------------------------------------------------

  scan() {
    if (this.scanCooldown > 0 || this.state !== 'playing' || this.docked) return;
    this.scanCooldown = SCAN_COOLDOWN;
    this.scanPulse = { x: this.ship.x, y: this.ship.y, r: 30, max: SCAN_RADIUS };
    this.sound.ping();
    const found = nearestScannable(this.world, this.ship.x, this.ship.y, SCAN_RADIUS);
    if (found.length === 0) {
      this.addLog('Scan sweep: nothing new in range.', 'info');
      return;
    }
    for (const b of found) {
      b.scanned = true;
      const res = RESOURCES[b.resource];
      this.addLog(`Scanned ${b.name} (${b.kind}): ${res.name} x${b.left} left.`, 'scan');
      if (b.id === 'derelict' && !this.derelictRead) {
        this.derelictRead = true;
        this.world.planets.forEach((p) => { p.scanned = true; });
        this.addLog('Derelict charts recovered! All planets charted on the minimap.', 'find');
        this.sound.chime();
      }
    }
    if (this.deepScan) this.deepScanSweep();
  }

  deepScanSweep() {
    const rift = this.world.sites.find((s) => s.id === 'rift');
    if (!rift || this.riftFound) return;
    if (Math.hypot(rift.x - this.ship.x, rift.y - this.ship.y) - rift.radius <= DEEP_SCAN_RANGE) {
      rift.found = true;
      this.riftFound = true;
      // P0: the find must be VISIBLE, not just a log line — banner on
      // screen, edge marker, and auto-nav so the player can fly to it.
      this.riftBannerT = 6;
      this.navTarget = rift;
      this.addLog('DEEP SCAN: Whisper Rift found! An anomaly hums at the edge of the charts.', 'find');
      this.sound.deepPing();
      this.flash = 0.6;
    }
  }

  tryMine(dt) {
    const body = bodyAt(this.world, this.ship.x, this.ship.y, MINE_RANGE);
    if (!body || body === this.world.harbor) {
      this.mining = null;
      this.mineProgress = 0;
      return;
    }
    if (body.left <= 0) {
      this.mining = null;
      this.setToast(`${body.name} is mined out.`, 2);
      return;
    }
    if (this.cargoTotal >= CARGO_MAX) {
      this.mining = null;
      this.setToast('Cargo hold full — dock at Harbor Station to deliver.', 2);
      return;
    }
    if (this.ship.speed > 60) {
      this.mining = null;
      this.setToast('Too fast to mine — slow down near the surface.', 1.5);
      return;
    }
    this.mining = body;
    this.mineProgress += dt;
    // Mining spray along the beam, in the resource's color.
    const beamX = (this.ship.x + body.x) / 2;
    const beamY = (this.ship.y + body.y) / 2;
    if (Math.random() < dt * 14) {
      this.particles.push({
        x: beamX + (Math.random() - 0.5) * 36,
        y: beamY + (Math.random() - 0.5) * 36,
        vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60,
        life: 0.6, color: RESOURCES[body.resource].color,
      });
    }
    if (this.mineProgress >= MINE_TICK) {
      this.mineProgress = 0;
      body.left -= 1;
      this.cargo[body.resource] = (this.cargo[body.resource] || 0) + 1;
      this.cargoTotal += 1;
      this.sound.tick();
      // Impact burst at the surface point nearest the ship.
      const dx = this.ship.x - body.x;
      const dy = this.ship.y - body.y;
      const d = Math.hypot(dx, dy) || 1;
      const px = body.x + (dx / d) * body.radius;
      const py = body.y + (dy / d) * body.radius;
      for (let i = 0; i < 4; i++) {
        this.particles.push({
          x: px + (Math.random() - 0.5) * 10,
          y: py + (Math.random() - 0.5) * 10,
          vx: (dx / d) * 40 + (Math.random() - 0.5) * 50,
          vy: (dy / d) * 40 + (Math.random() - 0.5) * 50,
          life: 0.5, color: RESOURCES[body.resource].color,
        });
      }
      if (body.resource === 'xenocrystal' && !this.deepScan) {
        this.deepScan = true;
        this.addLog('Xenocrystal aboard! Its resonance powers the DEEP SCAN (Q).', 'find');
        this.sound.chime();
      }
      if (body.left === 0) {
        this.addLog(`${body.name} mined out — ${RESOURCES[body.resource].name} exhausted here.`, 'info');
      }
    }
  }

  tryDock() {
    const h = this.world.harbor;
    const d = Math.hypot(h.x - this.ship.x, h.y - this.ship.y) - h.radius;
    if (d > DOCK_RANGE || this.docked) return;
    this.docked = true;
    this.dockProgress = 0;
    this.sound.clunk();
    this.addLog('Docked at Harbor Station.', 'info');
  }

  deliverCargo() {
    let gained = 0;
    let units = 0;
    for (const [id, n] of Object.entries(this.cargo)) {
      gained += RESOURCES[id].value * n;
      units += n;
    }
    this.cargo = {};
    this.cargoTotal = 0;
    this.delivered += units;
    this.score += gained;
    if (units > 0) {
      this.addLog(`Delivered ${units} units to Harbor Station (+${gained} score).`, 'deliver');
      this.sound.chime();
    }
    this.ship.fuel = FUEL_MAX;
    this.refuelT = 1.5; // green flash + burst below show the refuel
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      this.particles.push({
        x: this.ship.x + Math.cos(a) * 22,
        y: this.ship.y + Math.sin(a) * 22,
        vx: Math.cos(a) * 60, vy: Math.sin(a) * 60,
        life: 0.8, color: i % 2 ? '#7dff8a' : '#7fd4ff',
      });
    }
    this.setToast(`Refueled to ${FUEL_MAX}. Delivered ${this.delivered}/${DELIVER_QUOTA}.`, 3);
    if (this.delivered >= DELIVER_QUOTA) this.win();
  }

  rescue() {
    if (this.score < RESCUE_COST) {
      this.setToast('Not enough score for a rescue tug. Keep drifting...', 3);
      return;
    }
    this.score -= RESCUE_COST;
    this.ship.fuel = RESCUE_FUEL;
    this.ship.x = SECTOR.harbor.x + 140;
    this.ship.y = SECTOR.harbor.y + 60;
    this.ship.vx = 0;
    this.ship.vy = 0;
    this.strandedT = 0;
    this.addLog(`Rescue tug towed SS Vela home (-${RESCUE_COST} score, +${RESCUE_FUEL} fuel).`, 'info');
    this.sound.clunk();
  }

  win() {
    this.state = 'won';
    this.sound.win();
    this.addLog(`SURVEY COMPLETE — ${this.delivered} units delivered in ${formatClock(this.time)}.`, 'find');
  }

  // --- per-frame ----------------------------------------------------------

  update(input, dt) {
    if (this.state === 'title') {
      if (input.pressed('Enter') || input.pressed('Space') || input.click()) {
        this.launch();
      }
      this.updateCamera(dt);
      return;
    }
    if (this.state === 'won') {
      if (input.pressed('KeyR')) this.reset();
      this.updateCamera(dt);
      return;
    }

    this.time += dt;
    this.log.clock = this.time;
    if (this.scanCooldown > 0) this.scanCooldown -= dt;
    if (this.toastT > 0) this.toastT -= dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.riftBannerT > 0) this.riftBannerT -= dt;
    if (this.refuelT > 0) this.refuelT -= dt;
    if (this.scanPulse) {
      this.scanPulse.r += 900 * dt;
      if (this.scanPulse.r >= this.scanPulse.max) this.scanPulse = null;
    }

    // Stranded: out of fuel and barely moving.
    if (this.ship.fuel <= 0 && this.ship.speed < 8) {
      this.strandedT += dt;
      if (this.strandedT > 1 && Math.floor(this.strandedT) !== Math.floor(this.strandedT - dt)) {
        this.sound.alarm();
      }
    } else {
      this.strandedT = 0;
    }

    if (this.docked) {
      this.dockProgress += dt;
      this.ship.vx *= 0.9;
      this.ship.vy *= 0.9;
      // Cargo pods drift from the ship to the station while docked.
      const h = this.world.harbor;
      const pdx = h.x - this.ship.x;
      const pdy = h.y - this.ship.y;
      const pd = Math.hypot(pdx, pdy) || 1;
      this.particles.push({
        x: this.ship.x + (Math.random() - 0.5) * 14,
        y: this.ship.y + (Math.random() - 0.5) * 14,
        vx: (pdx / pd) * 70, vy: (pdy / pd) * 70,
        life: 0.8, color: '#7dff8a',
      });
      if (this.dockProgress >= 1.2) {
        this.docked = false;
        this.deliverCargo();
      }
    } else {
      stepShip(this.ship, input, dt);
    }
    this.sound.setThrust(this.ship.thrusting && !this.docked, this.ship.boosting);

    // Thrust particles.
    if (this.ship.thrusting) {
      const bx = this.ship.x - Math.cos(this.ship.angle) * 16;
      const by = this.ship.y - Math.sin(this.ship.angle) * 16;
      this.particles.push({
        x: bx, y: by,
        vx: -Math.cos(this.ship.angle) * 90 + (Math.random() - 0.5) * 30,
        vy: -Math.sin(this.ship.angle) * 90 + (Math.random() - 0.5) * 30,
        life: 0.35, color: this.ship.boosting ? '#7fd4ff' : '#ffb347',
      });
    }
    this.particles = this.particles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      return p.life > 0;
    });

    // Scan.
    if (input.pressed('KeyQ')) this.scan();

    // Mine while E is held.
    if (input.down('KeyE') && !this.docked) this.tryMine(dt);
    else { this.mining = null; this.mineProgress = 0; }

    // Dock with E near Harbor (tap, not hold): handled by mining check above
    // being skipped when the nearest body is the harbor.
    const nearHarbor = Math.hypot(this.world.harbor.x - this.ship.x, this.world.harbor.y - this.ship.y)
      - this.world.harbor.radius <= DOCK_RANGE;
    if (input.pressed('KeyE') && nearHarbor && !this.docked) this.tryDock();

    // Rescue when stranded.
    if (this.strandedT > 2 && input.pressed('KeyR')) this.rescue();

    // Mute.
    if (input.pressed('KeyM')) {
      const muted = this.sound.toggleMute();
      this.setToast(muted ? 'Sound muted.' : 'Sound on.', 1.5);
    }

    // Mouse: click a body to set a nav target; click SCAN button.
    if (input.click()) {
      const mx = input.mouse.clickX;
      const my = input.mouse.clickY;
      if (this.scanButtonHit(mx, my)) {
        this.scan();
      } else {
        const wx = mx + this.camera.x;
        const wy = my + this.camera.y;
        const body = bodyAt(this.world, wx, wy, 60);
        if (body) {
          this.navTarget = body;
          this.sound.ensure();
          this.setToast(`Nav locked: ${body.name} — ${Math.round(Math.hypot(body.x - this.ship.x, body.y - this.ship.y))} km out.`, 2.5);
        } else {
          this.navTarget = null;
        }
      }
    }

    // Clear nav target once reached.
    if (this.navTarget) {
      const d = Math.hypot(this.navTarget.x - this.ship.x, this.navTarget.y - this.ship.y)
        - this.navTarget.radius;
      if (d < 40) this.navTarget = null;
    }

    this.updateCamera(dt);
  }

  scanButtonHit(mx, my) {
    // SCAN button lives at the bottom-right of the HUD.
    return mx >= CANVAS_W - 150 && mx <= CANVAS_W - 30 && my >= CANVAS_H - 58 && my <= CANVAS_H - 22;
  }

  updateCamera(dt) {
    const tx = this.ship.x - CANVAS_W / 2;
    const ty = this.ship.y - CANVAS_H / 2;
    const k = 1 - Math.exp(-4 * dt);
    this.camera.x += (tx - this.camera.x) * k;
    this.camera.y += (ty - this.camera.y) * k;
    this.camera.x = Math.max(-80, Math.min(WORLD_W - CANVAS_W + 80, this.camera.x));
    this.camera.y = Math.max(-80, Math.min(WORLD_H - CANVAS_H + 80, this.camera.y));
  }

  // --- staging helpers (used by ?shot= modes and the self-test) ----------

  teleport(x, y) {
    this.ship.x = x;
    this.ship.y = y;
    this.ship.vx = 0;
    this.ship.vy = 0;
    this.camera.x = x - CANVAS_W / 2;
    this.camera.y = y - CANVAS_H / 2;
  }

  giveCargo(id, n) {
    this.cargo[id] = (this.cargo[id] || 0) + n;
    this.cargoTotal += n;
    if (id === 'xenocrystal') this.deepScan = true;
  }

  setDelivered(n) {
    this.delivered = n;
  }

  beginPlay() {
    this.launch();
  }
}
