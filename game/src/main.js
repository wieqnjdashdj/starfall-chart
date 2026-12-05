// STARFALL CHART — boot and the game loop: owns the state, steps the simulation,
// turns clicks and keys into scans and waypoints, and hands drawing to render.js.
import { FUEL_ICE_BONUS, FUEL_IDLE_DRAIN, FUEL_SCAN_DRAIN, FUEL_STATION_RATE, FUEL_THRUST_DRAIN, SCAN, SEED_DEFAULT, VIEW, WORLD } from './config.js';
import { createAudio, ensureAudio, playClick, playDiscovery, playJump, playScanPing, playWarning, startThrust, stopThrust, toggleMute } from './audio.js';
import { createInput, takeClicks } from './input.js';
import { addLog, clockText, createLog } from './log.js';
import { chooseRoute, generateWorld, targetAt, unlockDestination } from './world.js';
import { chartOne, createResources, drainFuel, gainCredits, gainExotic, jumpReady, addFuel } from './resources.js';
import { createShip, setStation, updateShip } from './ship.js';
import { createStarfield, drawGame, drawGameOver, drawPause, drawTitle, drawWin } from './render.js';
import { stageScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

/** Fit the 1280x720 canvas into the window, keeping its aspect. */
function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') ?? '', 10) || SEED_DEFAULT;
const scene = params.get('scene') || params.get('shot') || '';

/** The whole game state, in one place. */
function createState() {
  const world = generateWorld(seed);
  const ship = createShip(world);
  setStation(world.station.x, world.station.y);
  return {
    world,
    ship,
    res: createResources(),
    log: createLog(),
    starfield: createStarfield(seed),
    camera: { x: 0, y: 0 },
    screen: 'title',
    clock: 0,
    time: 0,
    scan: null, // {target, kind, progress}
    banner: null, // {title, sub, until}
    jumpReady: false,
    muted: false,
    frozen: false, // staged screenshot scenes stop the clock after staging
    warnedFuel: false,
    wasDocked: true,
  };
}

const audio = createAudio();
const input = createInput(canvas);
input.onFirstGesture = () => ensureAudio(audio);

const game = {
  state: createState(),

  /** Fresh survey: new world, new ship, empty log. */
  reset() {
    this.state = createState();
    addLog(this.state.log, 'info', 'Survey launched — Kestrel Reach, 7 worlds to chart.', 0);
  },

  /** Show a centre banner for a few seconds. */
  showBanner(title, sub) {
    this.state.banner = { title, sub, until: this.state.time + 3.6 };
  },

  /** Begin scanning `body` (a planet or anomaly) when the ship is in range. */
  tryStartScan(body) {
    const state = this.state;
    if (state.screen !== 'play' || state.scan) return false;
    const dist = Math.hypot(body.x - state.ship.x, body.y - state.ship.y);
    if (dist > SCAN.range) return false;
    if (body.scanned) return false;
    const kind = body.type ? 'planet' : 'anomaly';
    state.scan = { target: body, kind, progress: 0 };
    playScanPing(audio);
    addLog(state.log, 'info', `Scanning ${body.name ?? body.kind}…`, state.clock);
    return true;
  },

  /** Finish the active scan: chart the world, bank the find, log it, celebrate. */
  completeScan() {
    const state = this.state;
    const { target, kind } = state.scan;
    state.scan = null;
    target.scanned = true;
    gainExotic(state.res, target.exotic);
    gainCredits(state.res, kind === 'planet' ? 50 : target.credits);
    if (kind === 'planet') {
      chartOne(state.res);
      const fuelNote = target.ice && !target.fuelClaimed ? ` · +${FUEL_ICE_BONUS} fuel refined from ice` : '';
      if (target.ice && !target.fuelClaimed) {
        target.fuelClaimed = true;
        addFuel(state.res, FUEL_ICE_BONUS);
      }
      addLog(state.log, 'discovery', `${target.name} charted — ${target.type.toLowerCase()}, +${target.exotic} exotic matter${fuelNote}.`, state.clock);
      this.showBanner(`${target.name} CHARTED`, `${target.type} · +${target.exotic} exotic matter · ${target.blurb}`);
    } else {
      addLog(state.log, 'discovery', `${target.kind} surveyed — ${target.blurb}, +${target.exotic} exotic matter.`, state.clock);
      this.showBanner(`${target.kind.toUpperCase()} SURVEYED`, `+${target.exotic} exotic matter · +${target.credits} credits`);
    }
    playDiscovery(audio);
    state.jumpReady = jumpReady(state.res);
    // A discovery unlocks the next leg: the best route from here, so the
    // survey always has a next destination worth the fuel.
    const next = unlockDestination(state.world, state.ship.x, state.ship.y, state.res.fuel);
    if (next) addLog(state.log, 'info', next.message, state.clock);
    if (state.jumpReady) {
      addLog(state.log, 'success', 'Survey complete — jump drive ready. Press J to go home.', state.clock);
      this.showBanner('JUMP DRIVE READY', 'All 7 worlds charted · 100 exotic matter aboard — press J');
    }
  },

  /** One simulation step: ship, fuel, scan, clock and camera. */
  step(dt) {
    const state = this.state;
    if (state.screen !== 'play') {
      // The title screen still drifts the ship gently at anchor.
      if (state.screen === 'title') {
        state.time += dt;
        updateShip(state.ship, new Set(), dt);
        this.followCamera();
      }
      return;
    }
    state.time += dt;
    state.clock += dt;

    const burning = updateShip(state.ship, input.keys, dt);
    if (burning && state.res.fuel > 0) {
      drainFuel(state.res, FUEL_THRUST_DRAIN * dt);
      startThrust(audio);
    } else {
      stopThrust(audio);
    }
    drainFuel(state.res, FUEL_IDLE_DRAIN * dt);

    // Lantern Station refuels a docked ship, and says so once per docking.
    if (state.ship.docked) {
      if (!state.wasDocked) {
        addLog(state.log, 'info', 'Docked at Lantern Station — refuelling.', state.clock);
        playClick(audio);
      }
      addFuel(state.res, FUEL_STATION_RATE * dt);
    }
    state.wasDocked = state.ship.docked;

    // The active scan advances, and fails if the ship drifts out of range.
    if (state.scan) {
      const target = state.scan.target;
      const dist = Math.hypot(target.x - state.ship.x, target.y - state.ship.y);
      if (dist > SCAN.range + 60) {
        addLog(state.log, 'warning', `Scan of ${target.name ?? target.kind} lost — out of range.`, state.clock);
        state.scan = null;
      } else {
        state.scan.progress += dt / SCAN.seconds;
        drainFuel(state.res, FUEL_SCAN_DRAIN * dt);
        if (state.scan.progress >= 1) this.completeScan();
      }
    }

    // Out of fuel and barely moving: the survey ends adrift.
    if (state.res.fuel <= 0) {
      if (!state.warnedFuel) {
        state.warnedFuel = true;
        playWarning(audio);
        addLog(state.log, 'warning', 'Fuel exhausted — drifting.', state.clock);
      }
      const speed = Math.hypot(state.ship.vx, state.ship.vy);
      if (speed < 30) {
        state.screen = 'over';
        stopThrust(audio);
        announce('Game over — out of fuel.');
      }
    } else {
      state.warnedFuel = false;
    }

    this.followCamera();
  },

  /** Keep the camera centred on the ship, clamped to the map. */
  followCamera() {
    const state = this.state;
    state.camera.x = Math.max(0, Math.min(WORLD.width - VIEW.width, state.ship.x - VIEW.width / 2));
    state.camera.y = Math.max(0, Math.min(WORLD.height - VIEW.height, state.ship.y - VIEW.height / 2));
  },
};

game.reset();
game.followCamera();

// Debug hook for headless smoke tests (and nothing else): the live game object.
window.__starfall = game;

/** Announce a screen change for screen readers. */
function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

/** Handle one click: a body starts a scan, empty space sets a waypoint. */
function handleClick(click) {
  const state = game.state;
  const rect = canvas.getBoundingClientRect();
  const scaleX = VIEW.width / rect.width;
  const scaleY = VIEW.height / rect.height;
  const cx = click.x * scaleX;
  const cy = click.y * scaleY;
  if (state.screen === 'title') {
    state.screen = 'play';
    announce('Survey started.');
    return;
  }
  if (state.screen !== 'play') return;
  const wx = state.camera.x + cx;
  const wy = state.camera.y + cy;
  const hit = targetAt(state.world, wx, wy);
  if (hit) {
    if (hit.body.scanned) {
      addLog(state.log, 'info', `${hit.body.name ?? hit.body.kind} already surveyed.`, state.clock);
      return;
    }
    if (game.tryStartScan(hit.body)) return;
    // Too far to scan: fly there first, then scan on arrival.
    state.ship.waypoint = { x: hit.body.x, y: hit.body.y };
    state.scanQueued = hit.body;
    addLog(state.log, 'info', `Waypoint set — flying to ${hit.body.name ?? hit.body.kind}.`, state.clock);
    return;
  }
  state.ship.waypoint = { x: wx, y: wy };
  state.scanQueued = null;
  playClick(audio);
}

/** Keys that act once per press, not while held. */
const pressedOnce = new Set();
function handleKeys() {
  const state = game.state;
  const once = (code) => {
    if (!input.keys.has(code)) {
      pressedOnce.delete(code);
      return false;
    }
    if (pressedOnce.has(code)) return false;
    pressedOnce.add(code);
    return true;
  };

  if (once('Enter') && state.screen === 'title') {
    state.screen = 'play';
    announce('Survey started.');
  }
  if (once('KeyP') && (state.screen === 'play' || state.screen === 'pause')) {
    state.screen = state.screen === 'play' ? 'pause' : 'play';
    announce(state.screen === 'pause' ? 'Paused.' : 'Resumed.');
  }
  if (once('KeyM')) {
    state.muted = toggleMute(audio);
    addLog(state.log, 'info', state.muted ? 'Sound muted.' : 'Sound on.', state.clock);
  }
  if (once('KeyR') && state.screen !== 'title') {
    game.reset();
    game.state.screen = 'play';
    announce('Survey restarted.');
  }
  if (once('KeyE') && state.screen === 'play') {
    // E flies the best route, not just the nearest world: the destination
    // with the most exotic matter per unit of fuel.
    const route = chooseRoute(state.world, state.ship.x, state.ship.y, state.res.fuel);
    const target = route ? route.target : null;
    const dist = target ? Math.hypot(target.x - state.ship.x, target.y - state.ship.y) : Infinity;
    if (target && dist <= SCAN.range) {
      game.tryStartScan(target);
    } else if (target) {
      state.ship.waypoint = { x: target.x, y: target.y };
      state.scanQueued = target;
      addLog(state.log, 'info', `Route: ${target.name ?? target.kind} — ~${route.fuelCost} fuel, ${route.exotic} exotic.`, state.clock);
    } else {
      addLog(state.log, 'info', 'Every world is charted — check the anomalies.', state.clock);
    }
  }
  if (once('KeyJ') && state.screen === 'play' && state.jumpReady) {
    state.screen = 'win';
    playJump(audio);
    announce('Survey complete — jumping home.');
  }
}

// Staged screenshot scenes run the real simulation, then freeze the frame.
if (scene) {
  stageScene(scene, game);
  game.state.frozen = true;
  game.followCamera();
}

let last = performance.now();
/** The frame loop: step the simulation, then draw the current screen. */
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const state = game.state;
  if (!state.frozen) {
    handleKeys();
    for (const click of takeClicks(input)) handleClick(click);
    // A queued scan starts the moment the ship arrives in range.
    if (state.scanQueued && state.screen === 'play' && !state.scan) {
      game.tryStartScan(state.scanQueued);
      if (state.scan) state.scanQueued = null;
    }
    if (state.screen === 'play' || state.screen === 'title') game.step(dt);
  }
  if (state.screen === 'title') drawTitle(ctx, state, state.time);
  else if (state.screen === 'pause') drawPause(ctx, state);
  else if (state.screen === 'win') drawWin(ctx, state);
  else if (state.screen === 'over') drawGameOver(ctx, state);
  else drawGame(ctx, state, state.time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
