// STARFALL CHART — the survey ship: Newtonian thrust and drift, a mouse-set
// waypoint autopilot, and the fuel that makes every burn a decision.
import { SCAN, SHIP, WAYPOINT_ARRIVE, WORLD } from './config.js';

/** The ship starts docked beside Lantern Station, facing open space. */
export function createShip(world) {
  return {
    x: world.station.x + 130,
    y: world.station.y + 60,
    vx: 0,
    vy: 0,
    angle: Math.PI / 4,
    thrusting: false,
    waypoint: null, // {x, y} in world coordinates, or null
    trail: [], // recent positions, drawn as the engine trail
    docked: true,
  };
}

/** Smallest signed turn from `from` to `to`, in radians. */
function angleDifference(from, to) {
  let diff = to - from;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Advance the ship one step. `keys` is the live keyboard set (WASD/arrows thrust,
 * Space brakes). Returns whether the engines are burning this step.
 * Fuel is drained by the caller through resources.js so the numbers stay in one place.
 */
export function updateShip(ship, keys, dt) {
  let thrustX = 0;
  let thrustY = 0;
  let manual = false;

  if (keys.has('KeyW') || keys.has('ArrowUp')) { thrustY -= 1; manual = true; }
  if (keys.has('KeyS') || keys.has('ArrowDown')) { thrustY += 1; manual = true; }
  if (keys.has('KeyA') || keys.has('ArrowLeft')) { thrustX -= 1; manual = true; }
  if (keys.has('KeyD') || keys.has('ArrowRight')) { thrustX += 1; manual = true; }

  // A manual burn cancels the autopilot: the pilot is flying now.
  if (manual) ship.waypoint = null;

  // Autopilot: turn toward the waypoint, burn while far, ease off as it nears.
  if (!manual && ship.waypoint) {
    const dx = ship.waypoint.x - ship.x;
    const dy = ship.waypoint.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < WAYPOINT_ARRIVE) {
      ship.waypoint = null;
    } else {
      const wanted = Math.atan2(dy, dx);
      const turn = angleDifference(ship.angle, wanted);
      const step = Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, turn));
      ship.angle += step;
      if (Math.abs(turn) < 0.6) {
        const power = dist > 400 ? 1 : dist / 400;
        thrustX = Math.cos(ship.angle) * power;
        thrustY = Math.sin(ship.angle) * power;
      }
    }
  }

  // Manual thrust points the nose along the burn.
  if (manual && (thrustX !== 0 || thrustY !== 0)) {
    const len = Math.hypot(thrustX, thrustY);
    ship.angle = Math.atan2(thrustY / len, thrustX / len);
  }

  // Space brake: bleed speed without burning fuel.
  if (keys.has('Space')) {
    ship.vx *= Math.max(0, 1 - 2.4 * dt);
    ship.vy *= Math.max(0, 1 - 2.4 * dt);
  }

  const burning = thrustX !== 0 || thrustY !== 0;
  if (burning) {
    const len = Math.hypot(thrustX, thrustY);
    ship.vx += (thrustX / len) * SHIP.accel * dt;
    ship.vy += (thrustY / len) * SHIP.accel * dt;
  }

  // Drag keeps drift visible but bounded, and caps top speed.
  const keep = Math.exp(-SHIP.drag * dt);
  ship.vx *= keep;
  ship.vy *= keep;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The survey area is bounded: bounce softly off its edge instead of leaving.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - 40) { ship.x = WORLD.width - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - 40) { ship.y = WORLD.height - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

  ship.thrusting = burning;
  ship.docked = nearStation(ship);

  // Keep a short trail for the engine glow.
  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 26) ship.trail.shift();
  return burning;
}

// Filled in by main.js through setStation; kept here so updateShip stays pure.
let stationPos = null;
export function setStation(x, y) {
  stationPos = { x, y };
}
function nearStation(ship) {
  if (!stationPos) return false;
  return Math.hypot(ship.x - stationPos.x, ship.y - stationPos.y) < SCAN.stationRange;
}

/** Current speed, for the HUD. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
