// VELA SURVEY — everything drawn on the canvas.
// One job: paint the sector, the ship, the HUD, the minimap and the log.

import {
  CANVAS_W, CANVAS_H, WORLD_W, WORLD_H, SECTOR, RESOURCES,
  FUEL_MAX, CARGO_MAX, DELIVER_QUOTA, MINE_TICK,
} from './config.js';
import { formatClock } from './discoveries.js';

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPlanet(ctx, p, t) {
  const g = ctx.createRadialGradient(
    p.x - p.radius * 0.35, p.y - p.radius * 0.4, p.radius * 0.1,
    p.x, p.y, p.radius,
  );
  g.addColorStop(0, lighten(p.color, 70));
  g.addColorStop(0.55, p.color);
  g.addColorStop(1, darken(p.color, 60));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();

  // Craters / surface marks.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (const c of p.craters) {
    const cx = p.x + Math.cos(c.a) * c.d * p.radius;
    const cy = p.y + Math.sin(c.a) * c.d * p.radius;
    ctx.beginPath();
    ctx.arc(cx, cy, c.r * p.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gas giant bands.
  if (p.id === 'keth') {
    ctx.strokeStyle = 'rgba(255,240,200,0.35)';
    ctx.lineWidth = 7;
    for (const off of [-0.45, -0.1, 0.25, 0.55]) {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + off * p.radius, p.radius * 0.96, p.radius * 0.16, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Ring.
    ctx.strokeStyle = 'rgba(230,200,140,0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.radius * 1.45, p.radius * 0.28, -0.18, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Atmosphere rim.
  ctx.strokeStyle = 'rgba(160,210,255,0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius + 2, 0, Math.PI * 2);
  ctx.stroke();

  // Label.
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8f1ff';
  ctx.fillText(p.name.toUpperCase(), p.x, p.y - p.radius - 12);
  ctx.font = '11px monospace';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText(p.scanned ? `${RESOURCES[p.resource].name} x${p.left}` : p.kind, p.x, p.y - p.radius + 4);
  if (p.scanned && p.left === 0) {
    ctx.fillStyle = '#ff9a7a';
    ctx.fillText('MINED OUT', p.x, p.y + p.radius + 18);
  }
}

function lighten(hex, amt) {
  return shade(hex, amt);
}
function darken(hex, amt) {
  return shade(hex, -amt);
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) + amt;
  let g = ((n >> 8) & 0xff) + amt;
  let b = (n & 0xff) + amt;
  r = clamp(r, 0, 255);
  g = clamp(g, 0, 255);
  b = clamp(b, 0, 255);
  return `rgb(${r},${g},${b})`;
}

function drawShip(ctx, ship, t) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle + Math.PI / 2);
  // Engine flame.
  if (ship.thrusting) {
    const len = ship.boosting ? 30 + Math.random() * 12 : 18 + Math.random() * 8;
    const g = ctx.createLinearGradient(0, 10, 0, 10 + len);
    g.addColorStop(0, '#ffd27f');
    g.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(0, 10 + len);
    ctx.lineTo(6, 10);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a survey skiff with a swept nose and twin pods.
  ctx.fillStyle = '#dfe8f2';
  ctx.strokeStyle = '#5a7ba6';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(11, 8);
  ctx.lineTo(6, 14);
  ctx.lineTo(-6, 14);
  ctx.lineTo(-11, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2e6da8';
  ctx.beginPath();
  ctx.arc(0, -4, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffcf5c';
  ctx.fillRect(-11, 8, 4, 5);
  ctx.fillRect(7, 8, 4, 5);
  ctx.restore();

  // Ship name tag.
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#cfe0ff';
  ctx.fillText(SECTOR.ship, ship.x, ship.y + 32);
}

function drawMinimap(ctx, game) {
  const mw = 208;
  const mh = 152;
  const mx = CANVAS_W - mw - 14;
  const my = 52;
  const sx = mw / WORLD_W;
  const sy = mh / WORLD_H;
  ctx.save();
  ctx.fillStyle = 'rgba(6,12,26,0.82)';
  roundRect(ctx, mx - 6, my - 6, mw + 12, mh + 12, 8);
  ctx.fill();
  ctx.strokeStyle = '#33507a';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('SECTOR MAP — KESTREL REACH', mx, my - 10);

  const dot = (b, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(mx + b.x * sx, my + b.y * sy, r, 0, Math.PI * 2);
    ctx.fill();
  };
  dot(game.world.harbor, '#7fd4ff', 4);
  for (const p of game.world.planets) {
    dot(p, p.scanned ? p.color : '#5a6d8a', p.scanned ? 4 : 3);
  }
  for (const s of game.world.sites) {
    if (s.found) dot(s, s.id === 'rift' ? '#ff8fa3' : '#ffd27f', 3);
  }
  if (game.navTarget) {
    ctx.strokeStyle = '#ffd27f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mx + game.navTarget.x * sx, my + game.navTarget.y * sy, 7, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Ship blip, pulsing.
  const px = mx + game.ship.x * sx;
  const py = my + game.ship.y * sy;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px, py, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(px, py, 6 + Math.sin(game.time * 4) * 1.5, 0, Math.PI * 2);
  ctx.stroke();
  // Viewport rectangle.
  ctx.strokeStyle = 'rgba(160,200,255,0.45)';
  ctx.strokeRect(mx + game.camera.x * sx, my + game.camera.y * sy, CANVAS_W * sx, CANVAS_H * sy);
  // Legend (P1) — the dots mean nothing without it.
  const legend = [
    ['#ffffff', 'you'],
    ['#7fd4ff', 'Harbor Station'],
    ['#7dff8a', 'scanned planet (color = resource)'],
    ['#5a6d8a', 'uncharted planet'],
    ['#ffd27f', 'site'],
    ['#ff8fa3', 'Whisper Rift'],
  ];
  ctx.font = '10px monospace';
  ctx.textAlign = 'left';
  legend.forEach((row, i) => {
    const ly = my + mh + 24 + i * 13;
    ctx.fillStyle = row[0];
    ctx.beginPath();
    ctx.arc(mx + 4, ly - 3, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText(row[1], mx + 12, ly);
  });
  ctx.restore();
}

function drawHud(ctx, game) {
  const g = game;
  ctx.save();
  // Top bar.
  ctx.fillStyle = 'rgba(5,10,22,0.85)';
  ctx.fillRect(0, 0, CANVAS_W, 46);
  ctx.strokeStyle = '#22395e';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 46.5);
  ctx.lineTo(CANVAS_W, 46.5);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 17px monospace';
  ctx.fillStyle = '#e8f1ff';
  ctx.fillText('VELA SURVEY', 14, 24);
  ctx.font = '11px monospace';
  ctx.fillStyle = '#7f9cc4';
  ctx.fillText(SECTOR.name, 150, 25);

  // Fuel gauge.
  const fx = 300;
  ctx.font = 'bold 12px monospace';
  ctx.fillStyle = g.ship.fuel < 25 ? '#ff7a6b' : '#cfe0ff';
  ctx.fillText(`FUEL ${Math.ceil(g.ship.fuel)}`, fx, 24);
  ctx.fillStyle = '#12233d';
  roundRect(ctx, fx + 70, 14, 130, 16, 4);
  ctx.fill();
  const fw = (130 * g.ship.fuel) / FUEL_MAX;
  ctx.fillStyle = g.refuelT > 0 ? '#7dff8a' : (g.ship.fuel < 25 ? '#e05244' : '#3fa7ff');
  if (fw > 0) {
    roundRect(ctx, fx + 70, 14, fw, 16, 4);
    ctx.fill();
  }

  // Cargo.
  const cx = 540;
  ctx.fillStyle = '#cfe0ff';
  ctx.fillText(`CARGO ${g.cargoTotal}/${CARGO_MAX}`, cx, 24);
  ctx.font = '11px monospace';
  ctx.fillStyle = '#9fb4d8';
  const parts = Object.entries(g.cargo).map(([id, n]) => `${RESOURCES[id].name} ${n}`);
  ctx.fillText(parts.join('  ·  ') || 'empty', cx + 118, 24);

  // Delivered / score / time.
  const dx = 880;
  ctx.font = 'bold 12px monospace';
  ctx.fillStyle = '#ffd27f';
  ctx.fillText(`DELIVERED ${g.delivered}/${DELIVER_QUOTA}`, dx, 24);
  ctx.fillStyle = '#cfe0ff';
  ctx.fillText(`SCORE ${g.score}`, dx + 190, 24);
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText(formatClock(g.time), dx + 285, 24);

  // Objective line.
  ctx.font = '11px monospace';
  ctx.fillStyle = '#8fa8cc';
  const objective = g.deepScan
    ? 'Objective: deliver cargo — deep scan (Q) can find the Whisper Rift.'
    : 'Objective: mine resources, deliver them at Harbor Station.';
  ctx.fillText(objective, 14, CANVAS_H - 66);

  // SCAN button (bottom-right, clickable).
  const bx = CANVAS_W - 150;
  const by = CANVAS_H - 58;
  const cooling = g.scanCooldown > 0;
  ctx.fillStyle = cooling ? '#1a2a44' : '#173a5e';
  roundRect(ctx, bx, by, 120, 36, 6);
  ctx.fill();
  ctx.strokeStyle = cooling ? '#33507a' : '#3fa7ff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = cooling ? '#6d84a8' : '#bfe0ff';
  ctx.fillText(cooling ? `SCAN ${g.scanCooldown.toFixed(1)}s` : 'SCAN  [Q]', bx + 60, by + 19);
  ctx.textAlign = 'left';

  // Context prompt above the button row.
  ctx.font = '12px monospace';
  ctx.fillStyle = '#e8f1ff';
  let prompt = '';
  if (g.docked) prompt = 'Docked — delivering cargo and refueling…';
  else if (g.mining) prompt = `Mining ${g.mining.name}… hold E (${RESOURCES[g.mining.resource].name} x${g.mining.left} left)`;
  else if (g.strandedT > 2) prompt = 'STRANDED — out of fuel! Press R for a rescue tug (-25 score).';
  else if (g.ship.fuel <= 0) prompt = 'OUT OF FUEL — drifting. Press R when stopped for rescue.';
  if (prompt) {
    ctx.fillStyle = g.strandedT > 2 ? '#ff8a7a' : '#ffe9a8';
    ctx.fillText(prompt, CANVAS_W - 560, CANVAS_H - 40);
  }

  // Toast.
  if (g.toastT > 0) {
    ctx.font = '13px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(5,10,22,0.85)';
    const w = ctx.measureText(g.toast).width + 28;
    roundRect(ctx, CANVAS_W / 2 - w / 2, 58, w, 28, 6);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(g.toast, CANVAS_W / 2, 73);
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

function wrapLine(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawLog(ctx, game) {
  const entries = game.log.recent(6);
  const x = 14;
  const y = 58;
  const w = 380;
  const rowH = 19;
  ctx.save();
  ctx.font = '11px monospace';
  const colors = { find: '#ffd27f', scan: '#7fd4ff', deliver: '#7dff8a', goal: '#c77dff', info: '#c7d6ee' };
  // Wrap long entries instead of cutting them with "…" (P1).
  const wrapped = entries.map((e) => ({
    color: colors[e.kind] || '#c7d6ee',
    lines: wrapLine(ctx, `[${formatClock(e.t)}] ${e.text}`, w - 24).slice(0, 2),
  }));
  const totalRows = wrapped.reduce((n, e) => n + e.lines.length, 0);
  const h = 30 + totalRows * rowH;
  ctx.fillStyle = 'rgba(5,10,22,0.78)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = '#22395e';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = 'bold 11px monospace';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('— DISCOVERY LOG —', x + 12, y + 19);
  ctx.font = '11px monospace';
  let row = 0;
  for (const e of wrapped) {
    ctx.fillStyle = e.color;
    for (const line of e.lines) {
      ctx.fillText(line, x + 12, y + 38 + row * rowH);
      row += 1;
    }
  }
  ctx.restore();
}

function drawOverlays(ctx, game) {
  if (game.state === 'title') {
    ctx.save();
    ctx.fillStyle = 'rgba(3,6,14,0.72)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8f1ff';
    ctx.font = 'bold 54px monospace';
    ctx.fillText('VELA SURVEY', CANVAS_W / 2, 250);
    ctx.font = '16px monospace';
    ctx.fillStyle = '#7fd4ff';
    ctx.fillText(`A survey run through ${SECTOR.name} — mine, scan, deliver.`, CANVAS_W / 2, 292);
    ctx.font = '14px monospace';
    ctx.fillStyle = '#c7d6ee';
    ctx.fillText('W / ↑ thrust    A D steer    S brake    Shift boost', CANVAS_W / 2, 350);
    ctx.fillText('Q scan    E mine / dock (hold)    Click a planet to set nav    M mute', CANVAS_W / 2, 376);
    ctx.fillStyle = '#ffd27f';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`Deliver ${DELIVER_QUOTA} units to Harbor Station to complete the survey.`, CANVAS_W / 2, 420);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px monospace';
    const blink = Math.sin(game.time * 3) > -0.2;
    if (blink) ctx.fillText('— Press ENTER or CLICK to launch —', CANVAS_W / 2, 480);
    ctx.restore();
  }
  if (game.state === 'won') {
    ctx.save();
    ctx.fillStyle = 'rgba(3,6,14,0.78)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd27f';
    ctx.font = 'bold 46px monospace';
    ctx.fillText('SURVEY COMPLETE', CANVAS_W / 2, 260);
    ctx.fillStyle = '#e8f1ff';
    ctx.font = '17px monospace';
    ctx.fillText(`${SECTOR.ship} delivered ${game.delivered} units in ${formatClock(game.time)}.`, CANVAS_W / 2, 310);
    ctx.fillText(`Final score: ${game.score}   •   Discoveries logged: ${game.log.entries.length}`, CANVAS_W / 2, 342);
    ctx.fillStyle = '#7fd4ff';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('Press R to fly the sector again.', CANVAS_W / 2, 400);
    ctx.restore();
  }
  if (game.flash > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(199,125,255,${(game.flash * 0.25).toFixed(3)})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.restore();
  }
  // Refuel flash (P1) — green wash while the tank fills back up.
  if (game.refuelT > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(80,255,140,${(game.refuelT * 0.12).toFixed(3)})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.restore();
  }
}

export function render(ctx, game, t) {
  const g = game;
  const cam = g.camera;
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // Nebulae.
  for (const n of g.world.nebulae) {
    const grad = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    grad.addColorStop(0, n.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Stars (twinkle).
  for (const s of g.world.stars) {
    const a = 0.45 + 0.45 * Math.sin(t * 1.5 + s.tw);
    ctx.globalAlpha = a;
    ctx.fillStyle = s.warm ? '#ffd9a0' : '#dfeaff';
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;

  // Sector edge.
  ctx.strokeStyle = 'rgba(90,130,190,0.4)';
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(0, 0, WORLD_W, WORLD_H);
  ctx.setLineDash([]);

  // Harbor station.
  const h = g.world.harbor;
  ctx.fillStyle = '#22395e';
  ctx.beginPath();
  ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7fd4ff';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(127,212,255,0.6)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const a = (t * 0.4 + (i * Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.moveTo(h.x + Math.cos(a) * h.radius, h.y + Math.sin(a) * h.radius);
    ctx.lineTo(h.x + Math.cos(a) * (h.radius + 16), h.y + Math.sin(a) * (h.radius + 16));
    ctx.stroke();
  }
  ctx.fillStyle = '#7fd4ff';
  ctx.beginPath();
  ctx.arc(h.x, h.y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8f1ff';
  ctx.fillText('HARBOR STATION', h.x, h.y - h.radius - 12);
  ctx.font = '11px monospace';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('dock here to deliver + refuel', h.x, h.y - h.radius + 4);

  // Planets.
  for (const p of g.world.planets) drawPlanet(ctx, p, t);

  // Asteroid field.
  for (const a of g.world.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot + t * a.spin * 0.2);
    ctx.fillStyle = '#8a7a68';
    ctx.beginPath();
    ctx.moveTo(-a.r, -a.r * 0.4);
    ctx.lineTo(-a.r * 0.3, -a.r);
    ctx.lineTo(a.r, -a.r * 0.5);
    ctx.lineTo(a.r * 0.7, a.r * 0.6);
    ctx.lineTo(-a.r * 0.6, a.r * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Sites.
  for (const s of g.world.sites) {
    if (!s.found) continue;
    if (s.id === 'derelict') {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(-0.5);
      ctx.fillStyle = '#6d7d8f';
      ctx.fillRect(-26, -8, 52, 16);
      ctx.fillStyle = '#4a5a6c';
      ctx.fillRect(-34, -4, 12, 8);
      ctx.fillStyle = '#ffd27f';
      ctx.fillRect(8, -3, 10, 6);
      ctx.restore();
    } else if (s.id === 'belt') {
      ctx.strokeStyle = 'rgba(217,154,85,0.5)';
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (s.id === 'rift') {
      const pulse = 1 + 0.12 * Math.sin(t * 3);
      const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.radius * pulse);
      grad.addColorStop(0, 'rgba(255,143,163,0.85)');
      grad.addColorStop(0.6, 'rgba(199,125,255,0.45)');
      grad.addColorStop(1, 'rgba(199,125,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius * pulse, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(s.name.toUpperCase(), s.x, s.y - s.radius - 10);
    ctx.font = '11px monospace';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText(s.scanned ? `${RESOURCES[s.resource].name} x${s.left}` : s.kind, s.x, s.y - s.radius + 5);
  }

  // Nav target line.
  if (g.navTarget) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,210,127,0.7)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(g.ship.x, g.ship.y);
    ctx.lineTo(g.navTarget.x, g.navTarget.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Scan pulse.
  if (g.scanPulse) {
    const p = g.scanPulse;
    ctx.strokeStyle = `rgba(127,212,255,${(1 - p.r / p.max).toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Mining beam: bright animated core + glow, with a progress ring.
  if (g.mining) {
    const b = g.mining;
    const prog = Math.min(1, g.mineProgress / MINE_TICK);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,210,127,0.25)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(g.ship.x, g.ship.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,230,160,0.95)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -t * 60;
    ctx.beginPath();
    ctx.moveTo(g.ship.x, g.ship.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ffd27f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius + 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
    ctx.stroke();
    ctx.restore();
  }

  // Particles.
  for (const p of g.particles) {
    ctx.globalAlpha = Math.max(0, p.life * 2);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawShip(ctx, g.ship, t);

  // Speed lines when drifting fast — streaks trailing the ship.
  const sp = g.ship.speed;
  if (sp > 140) {
    const n = sp > 260 ? 5 : 3;
    const vx = g.ship.vx / sp;
    const vy = g.ship.vy / sp;
    ctx.save();
    ctx.strokeStyle = `rgba(180,210,255,${Math.min(0.5, (sp - 140) / 400).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * 14;
      const bx = g.ship.x - vx * 26 - vy * off;
      const by = g.ship.y - vy * 26 + vx * off;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx - vx * 34, by - vy * 34);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Docking progress bar above the ship.
  if (g.docked) {
    const bw = 120;
    const bx = g.ship.x - bw / 2;
    const by = g.ship.y - 40;
    ctx.save();
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7dff8a';
    ctx.fillText('DELIVERING CARGO…', g.ship.x, by - 8);
    ctx.fillStyle = 'rgba(5,10,22,0.85)';
    roundRect(ctx, bx - 4, by - 4, bw + 8, 20, 5);
    ctx.fill();
    const fw = bw * Math.min(1, g.dockProgress / 1.2);
    if (fw > 0) {
      ctx.fillStyle = '#7dff8a';
      roundRect(ctx, bx, by, fw, 12, 3);
      ctx.fill();
    }
    ctx.restore();
    ctx.textAlign = 'left';
  }

  ctx.restore();

  // Nav target label, in screen space so it never clips off-world.
  if (g.navTarget) {
    const mx = (g.ship.x + g.navTarget.x) / 2 - g.camera.x;
    const my = (g.ship.y + g.navTarget.y) / 2 - g.camera.y;
    const d = Math.round(Math.hypot(g.navTarget.x - g.ship.x, g.navTarget.y - g.ship.y));
    ctx.font = '12px monospace';
    ctx.fillStyle = '#ffd27f';
    ctx.textAlign = 'center';
    // Stay clear of the RIFT banner while it is showing.
    const labelMinY = g.riftBannerT > 0 ? 100 : 60;
    ctx.fillText(`${g.navTarget.name} — ${d} km`, clamp(mx, 90, CANVAS_W - 90), clamp(my - 10, labelMinY, CANVAS_H - 20));
    ctx.textAlign = 'left';
  }

  // Whisper Rift: banner + off-screen edge marker (P0 — the find must be VISIBLE).
  const rift = g.world.sites.find((s) => s.id === 'rift');
  if (rift && rift.found) {
    const rx = rift.x - g.camera.x;
    const ry = rift.y - g.camera.y;
    const onScreen = rx > 60 && rx < CANVAS_W - 60 && ry > 80 && ry < CANVAS_H - 80;
    if (!onScreen) {
      const cx = clamp(rx, 50, CANVAS_W - 50);
      // Keep the marker (and its label) below the RIFT banner while it shows.
      const cy = clamp(ry, g.riftBannerT > 0 ? 130 : 90, CANVAS_H - 50);
      const ang = Math.atan2(ry - cy, rx - cx);
      const d = Math.round(Math.hypot(rift.x - g.ship.x, rift.y - g.ship.y));
      const pulse = 0.65 + 0.35 * Math.sin(t * 4);
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = '#ff8fa3';
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-10, -11);
      ctx.lineTo(-10, 11);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff8fa3';
      ctx.fillText(`RIFT ${d} km`, clamp(cx, 70, CANVAS_W - 70), clamp(cy + 26, 100, CANVAS_H - 12));
      ctx.textAlign = 'left';
    }
    if (g.riftBannerT > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, g.riftBannerT);
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      const msg = '◆ WHISPER RIFT FOUND — follow the pink marker ◆';
      const w = ctx.measureText(msg).width + 32;
      ctx.fillStyle = 'rgba(60,10,30,0.85)';
      roundRect(ctx, CANVAS_W / 2 - w / 2, 56, w, 32, 8);
      ctx.fill();
      ctx.strokeStyle = '#ff8fa3';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffb3c1';
      ctx.fillText(msg, CANVAS_W / 2, 73);
      ctx.restore();
      ctx.textAlign = 'left';
    }
  }

  // Screen-space UI.
  drawHud(ctx, g);
  drawLog(ctx, g);
  drawMinimap(ctx, g);
  drawOverlays(ctx, g);
}
