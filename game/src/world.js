// VELA SURVEY — the sector: starfield, planets, sites, asteroids.
// One job: build the world from a seed and hold its runtime state.

import { SECTOR, WORLD_W, WORLD_H } from './config.js';
import { makeRng, range } from './rng.js';

export function buildWorld(seed) {
  const rng = makeRng(seed);

  const stars = [];
  for (let i = 0; i < 520; i++) {
    stars.push({
      x: rng() * WORLD_W,
      y: rng() * WORLD_H,
      r: range(rng, 0.5, 1.9),
      tw: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.22,
    });
  }
  // A few bright nebula clouds for depth.
  const nebulae = [];
  const nebColors = ['#1d2f5e', '#3a1d4e', '#123f3a', '#4e2a1d'];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: rng() * WORLD_W,
      y: rng() * WORLD_H,
      r: range(rng, 260, 520),
      color: nebColors[i % nebColors.length],
    });
  }

  const planets = SECTOR.planets.map((p) => ({
    ...p,
    scanned: false,
    left: p.richness,
    craters: Array.from({ length: 7 }, () => ({
      a: rng() * Math.PI * 2,
      d: range(rng, 0.15, 0.8),
      r: range(rng, 0.06, 0.16),
    })),
  }));

  const sites = SECTOR.sites.map((s) => ({
    ...s,
    scanned: false,
    left: s.richness,
    found: !s.hidden, // hidden sites are not on the map until found
  }));

  const asteroids = [];
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2;
    const d = range(rng, 30, 170);
    asteroids.push({
      x: SECTOR.sites[1].x + Math.cos(a) * d,
      y: SECTOR.sites[1].y + Math.sin(a) * d,
      r: range(rng, 6, 20),
      rot: rng() * Math.PI * 2,
      spin: range(rng, -0.3, 0.3),
    });
  }

  return {
    seed,
    stars,
    nebulae,
    planets,
    sites,
    asteroids,
    harbor: { ...SECTOR.harbor, scanned: true },
  };
}

export function bodyAt(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  const consider = (b) => {
    const d = Math.hypot(b.x - x, b.y - y) - b.radius;
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  };
  world.planets.forEach(consider);
  world.sites.forEach((s) => { if (s.found) consider(s); });
  consider(world.harbor);
  return best;
}

export function nearestScannable(world, x, y, radius) {
  const out = [];
  const within = (b) => Math.hypot(b.x - x, b.y - y) - b.radius <= radius;
  world.planets.forEach((p) => { if (!p.scanned && within(p)) out.push(p); });
  world.sites.forEach((s) => { if (s.found && !s.scanned && within(s)) out.push(s); });
  return out;
}
