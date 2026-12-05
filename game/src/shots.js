// STARFALL CHART — staged screenshot scenes behind ?scene=title|explore|scan|
// discovery. Each scene plays the real rules forward from a fresh seeded world,
// steered by the same autopilot and the same scan code the player uses, so the
// frame is what a short game really looks like — never a fake image. The staged
// flight keeps its tank topped up between legs so the demo never strands the ship;
// every number on screen (fuel spent, exotic found, log lines) is a real result.
import { SCAN } from './config.js';
import { nearestUnscannedPlanet } from './world.js';

const STEP = 1 / 60;

/** Fly the ship to a point with the autopilot; false if it never arrives. */
function flyTo(game, x, y, maxSeconds) {
  game.state.ship.waypoint = { x, y };
  const steps = Math.round(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    game.step(STEP);
    if (!game.state.ship.waypoint) return true;
  }
  game.state.ship.waypoint = null;
  return false;
}

/** Run one full scan of `body` (a planet or anomaly) through the real scan code. */
function scanBody(game, body) {
  game.state.res.fuel = 100;
  if (!game.tryStartScan(body)) return false;
  const steps = Math.round((SCAN.seconds + 1) / STEP);
  for (let i = 0; i < steps; i += 1) {
    game.step(STEP);
    if (!game.state.scan) return true;
  }
  return false;
}

/** The first planet of each kind, by name, from the world. */
function planetNamed(game, name) {
  return game.state.world.planets.find((p) => p.name === name);
}

/**
 * Set the game to the named scene and return the screen to draw. Unknown names
 * are the title scene. After staging, the caller freezes the simulation so the
 * frame stays exactly as staged.
 */
export function stageScene(name, game) {
  game.reset();
  const state = game.state;
  // Staging plays the survey itself, so the screen must be live before flying.
  state.screen = 'play';
  if (name === 'explore') {
    // Chart two worlds for a populated log, then stop just off the ringed
    // giant, close enough that the planet fills the frame and the ship reads
    // against it — not adrift in empty space.
    const aurelia = planetNamed(game, 'AURELIA');
    const brine = planetNamed(game, 'BRINE');
    const halcyon = planetNamed(game, 'HALCYON');
    flyTo(game, aurelia.x + 260, aurelia.y, 40);
    scanBody(game, aurelia);
    flyTo(game, brine.x - 260, brine.y, 40);
    scanBody(game, brine);
    state.res.fuel = 100;
    flyTo(game, halcyon.x - halcyon.radius - 150, halcyon.y - 60, 45);
    state.screen = 'play';
    return 'play';
  }
  if (name === 'scan') {
    // Chart one world, then catch a second scan mid-pulse.
    const aurelia = planetNamed(game, 'AURELIA');
    const brine = planetNamed(game, 'BRINE');
    flyTo(game, aurelia.x + 260, aurelia.y, 40);
    scanBody(game, aurelia);
    flyTo(game, brine.x - 260, brine.y, 40);
    game.tryStartScan(brine);
    const steps = Math.round(1.5 / STEP);
    for (let i = 0; i < steps; i += 1) game.step(STEP);
    state.screen = 'play';
    return 'play';
  }
  if (name === 'discovery') {
    // A full log: three worlds and one anomaly charted, the last discovery's
    // banner still on screen — and a world in the frame behind it, so the
    // frame shows the game, not just the banner.
    const aurelia = planetNamed(game, 'AURELIA');
    const brine = planetNamed(game, 'BRINE');
    const glace = planetNamed(game, 'GLACE');
    const anomaly = state.world.anomalies[0];
    flyTo(game, aurelia.x + 260, aurelia.y, 40);
    scanBody(game, aurelia);
    flyTo(game, brine.x - 260, brine.y, 40);
    scanBody(game, brine);
    flyTo(game, glace.x + 260, glace.y, 40);
    scanBody(game, glace);
    flyTo(game, anomaly.x + 200, anomaly.y, 40);
    scanBody(game, anomaly);
    const bannerTitle = state.banner ? state.banner.title : null;
    const bannerSub = state.banner ? state.banner.sub : null;
    // Fly to the nearest world so the banner hangs over a planet, then put
    // the discovery banner back up (the flight outlasts its 3.6 s).
    const nearest = nearestUnscannedPlanet(state.world, anomaly.x, anomaly.y)
      ?? state.world.planets[0];
    flyTo(game, nearest.x - nearest.radius - 200, nearest.y, 45);
    if (bannerTitle) game.showBanner(bannerTitle, bannerSub);
    state.screen = 'play';
    return 'play';
  }
  // Title: the ship at anchor by Lantern Station, a few seconds of drift.
  for (let i = 0; i < Math.round(4 / STEP); i += 1) game.step(STEP);
  state.screen = 'title';
  return 'title';
}
