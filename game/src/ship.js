// VELA SURVEY — the survey ship: thrust, drift, fuel.
// One job: move the ship and spend fuel for it.

import {
  SHIP_THRUST, SHIP_BOOST, SHIP_TURN, SHIP_DRAG,
  FUEL_BURN, FUEL_BURN_BOOST, FUEL_MAX, WORLD_W, WORLD_H,
} from './config.js';

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2, // nose up
    fuel: FUEL_MAX,
    thrusting: false,
    boosting: false,
    speed: 0,
  };
}

export function stepShip(ship, input, dt) {
  const left = input.down('ArrowLeft') || input.down('KeyA');
  const right = input.down('ArrowRight') || input.down('KeyD');
  const thrust = input.down('ArrowUp') || input.down('KeyW');
  const brake = input.down('ArrowDown') || input.down('KeyS');
  const boost = input.down('ShiftLeft') || input.down('ShiftRight');

  if (left) ship.angle -= SHIP_TURN * dt;
  if (right) ship.angle += SHIP_TURN * dt;

  ship.thrusting = false;
  ship.boosting = false;
  if (thrust && ship.fuel > 0) {
    const power = boost && ship.fuel > 1 ? SHIP_BOOST : SHIP_THRUST;
    ship.vx += Math.cos(ship.angle) * power * dt;
    ship.vy += Math.sin(ship.angle) * power * dt;
    ship.fuel -= (boost && ship.fuel > 1 ? FUEL_BURN_BOOST : FUEL_BURN) * dt;
    ship.thrusting = true;
    ship.boosting = boost && ship.fuel > 1;
    if (ship.fuel < 0) ship.fuel = 0;
  }
  if (brake) {
    ship.vx *= Math.max(0, 1 - 2.2 * dt);
    ship.vy *= Math.max(0, 1 - 2.2 * dt);
  }

  // Gentle drag so the ship settles; drift stays visible.
  const damp = Math.max(0, 1 - SHIP_DRAG * dt);
  ship.vx *= damp;
  ship.vy *= damp;

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Soft bounce at the sector edge.
  const m = 30;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_W - m) { ship.x = WORLD_W - m; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_H - m) { ship.y = WORLD_H - m; ship.vy = -Math.abs(ship.vy) * 0.5; }

  ship.speed = Math.hypot(ship.vx, ship.vy);
}
