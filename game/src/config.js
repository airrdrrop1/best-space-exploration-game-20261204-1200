// VELA SURVEY — shared constants and the sector definition.
// One job: every number and name the rest of the game agrees on.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;
export const WORLD_W = 4200;
export const WORLD_H = 3200;

export const FUEL_MAX = 100;
export const CARGO_MAX = 60;
export const DELIVER_QUOTA = 120;

export const SHIP_THRUST = 250; // px per second squared
export const SHIP_BOOST = 480;
export const SHIP_TURN = 3.6; // radians per second
export const SHIP_DRAG = 0.14; // velocity damping per second
export const FUEL_BURN = 2.4; // per second of thrust
export const FUEL_BURN_BOOST = 5.5;
export const SCAN_RADIUS = 780;
export const SCAN_COOLDOWN = 4; // seconds
export const MINE_RANGE = 175;
export const DOCK_RANGE = 160;
export const MINE_TICK = 0.6; // seconds per unit mined
export const RESCUE_FUEL = 40;
export const RESCUE_COST = 25;
export const DEEP_SCAN_RANGE = 1300;

export const RESOURCES = {
  ferrite: { name: 'Ferrite', color: '#d99a55', value: 1 },
  cryo: { name: 'Cryo Ice', color: '#7fd4ff', value: 2 },
  xenocrystal: { name: 'Xenocrystal', color: '#c77dff', value: 4 },
  biomass: { name: 'Biomass', color: '#7dff8a', value: 2 },
  helium: { name: 'Helium-3', color: '#ffe066', value: 3 },
  relic: { name: 'Relic Alloy', color: '#ff8fa3', value: 6 },
};

// Fixed sector layout (deterministic: the same every run, only the
// starfield is seeded). Positions are world coordinates.
export const SECTOR = {
  name: 'Kestrel Reach',
  ship: 'SS Vela',
  harbor: { name: 'Harbor Station', x: 620, y: 1600, radius: 48 },
  planets: [
    { id: 'tarn', name: 'Tarn', kind: 'Rocky world', x: 1150, y: 700, radius: 92, color: '#b0703c', resource: 'ferrite', richness: 90, blurb: 'Iron-rich ridges, easy pickings.' },
    { id: 'vell', name: 'Vell', kind: 'Ice world', x: 2950, y: 620, radius: 108, color: '#a8d8ea', resource: 'cryo', richness: 70, blurb: 'Glacier fields hide burnable ice.' },
    { id: 'ostro', name: 'Ostro', kind: 'Volcanic world', x: 3520, y: 2150, radius: 100, color: '#e05a3a', resource: 'xenocrystal', richness: 40, blurb: 'Crystal veins glow in the lava cracks.' },
    { id: 'mire', name: 'Mire', kind: 'Swamp world', x: 900, y: 2620, radius: 96, color: '#5da85a', resource: 'biomass', richness: 65, blurb: 'Thick green shallows, rich in organics.' },
    { id: 'keth', name: 'Keth', kind: 'Gas giant', x: 2500, y: 2720, radius: 150, color: '#d8b36a', resource: 'helium', richness: 80, blurb: 'Scoop helium from the cloud bands.' },
    { id: 'solace', name: 'Solace', kind: 'Garden world', x: 3720, y: 1080, radius: 82, color: '#6fb7a0', resource: 'relic', richness: 30, blurb: 'Old ruins half-buried in the meadows.' },
  ],
  sites: [
    { id: 'derelict', name: 'Long Runner', kind: 'Derelict freighter', x: 2050, y: 1480, radius: 34, resource: 'relic', richness: 18, hidden: false, blurb: 'A silent hull. Its charts may still work.' },
    { id: 'belt', name: 'Tarn Belt', kind: 'Asteroid field', x: 1560, y: 980, radius: 120, resource: 'ferrite', richness: 50, hidden: false, blurb: 'Loose rock, loose ferrite.' },
    { id: 'rift', name: 'Whisper Rift', kind: 'Anomaly', x: 3350, y: 1520, radius: 40, resource: 'relic', richness: 25, hidden: true, blurb: 'Something hums here. It was not on any chart.' },
  ],
};
