// STARFALL CHART — configuration: every tunable number of the game lives here,
// so balancing the survey run never means hunting through the other files.
export const VIEW = { width: 1280, height: 720 };

export const WORLD = { width: 4200, height: 3000 };

export const SEED_DEFAULT = 7;

// How many worlds the survey must chart before the jump home opens.
export const WORLDS_TO_CHART = 7;
// Exotic matter the survey must gather before the jump home opens.
export const EXOTIC_GOAL = 100;

export const FUEL_MAX = 100;
export const FUEL_THRUST_DRAIN = 5.5; // per second of thrust
export const FUEL_IDLE_DRAIN = 0.25; // per second, life support
export const FUEL_SCAN_DRAIN = 1.0; // per second while scanning
export const FUEL_STATION_RATE = 14; // per second, docked near Lantern Station
export const FUEL_ICE_BONUS = 18; // fuel refined from a scanned ice world, once

export const SHIP = {
  accel: 260, // world units per second^2 under thrust
  maxSpeed: 340,
  drag: 0.55, // velocity kept per second of drift (exponential)
  turnRate: 5.2, // radians per second toward the waypoint heading
  radius: 14,
};

export const SCAN = {
  range: 620, // world units from the ship to the target
  seconds: 3.0, // how long a scan takes to complete
  stationRange: 260, // world units: inside this, Lantern Station refuels the ship
};

export const WAYPOINT_ARRIVE = 60; // world units: close enough to stop thrusting

export const ANOMALY_COUNT = 5;

export const COLORS = {
  spaceTop: '#050914',
  spaceBottom: '#0b1030',
  hudPanel: 'rgba(6, 14, 30, 0.78)',
  hudBorder: 'rgba(120, 190, 255, 0.45)',
  hudText: '#d7ecff',
  hudDim: '#8fb4d8',
  gold: '#ffd27a',
  fuelGood: '#5ee6a8',
  fuelLow: '#ff9a5c',
  fuelEmpty: '#ff5c6e',
  scanRing: '#7fe7ff',
  banner: '#ffe9a8',
};
