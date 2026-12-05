// STARFALL CHART — the star system: one seeded generator builds the whole map the
// player surveys: a star, seven chartable worlds, a refuelling station and five
// anomalies. Nothing here draws; planets.js owns the pictures.
import { ANOMALY_COUNT, WORLD, WORLDS_TO_CHART } from './config.js';
import { intRange, mulberry32, pick, range } from './random.js';

// Original worlds, each with a survey flavour, a palette and what it yields.
// `ice` worlds refine fuel when scanned; `exotic` is the exotic matter a scan finds.
const WORLD_DEFS = [
  {
    name: 'AURELIA', type: 'Ember world', blurb: 'basalt plains under a thin orange sky',
    base: '#c65a2e', light: '#ff9a4d', dark: '#5e2410', band: '#8a3d1e',
    radius: 74, exotic: 14, ice: 0, ring: false,
  },
  {
    name: 'BRINE', type: 'Ocean world', blurb: 'one unbroken sea, storm cells the size of continents',
    base: '#1e6f9e', light: '#5cc8e8', dark: '#0a2f4d', band: '#2f8fb8',
    radius: 88, exotic: 12, ice: 0, ring: false,
  },
  {
    name: 'CINDER', type: 'Volcanic world', blurb: 'lava rivers glow through the night side',
    base: '#7a1f1f', light: '#ff7a3c', dark: '#2a0a0a', band: '#a83226',
    radius: 62, exotic: 16, ice: 0, ring: false,
  },
  {
    name: 'GLACE', type: 'Ice world', blurb: 'frozen methane seas; ice here refines into fuel',
    base: '#bcd9e8', light: '#ffffff', dark: '#5f87a3', band: '#8fb8cf',
    radius: 70, exotic: 10, ice: 1, ring: false,
  },
  {
    name: 'THISTLE', type: 'Jungle world', blurb: 'a green canopy that hums on the long-range band',
    base: '#2e7d46', light: '#7fd67a', dark: '#123f22', band: '#4da65e',
    radius: 82, exotic: 15, ice: 0, ring: false,
  },
  {
    name: 'HALCYON', type: 'Ringed gas giant', blurb: 'bands of ammonia cloud; its rings hide rich ore',
    base: '#c9a86a', light: '#f2d89a', dark: '#6e5226', band: '#a8823f',
    radius: 118, exotic: 18, ice: 0, ring: true,
  },
  {
    name: 'HOLLOW', type: 'Barren moon', blurb: 'cratered grey rock, quiet except for one old beacon',
    base: '#8d8d94', light: '#d5d5dc', dark: '#3f3f46', band: '#6d6d75',
    radius: 48, exotic: 8, ice: 0, ring: false,
  },
];

const ANOMALY_KINDS = [
  { kind: 'Derelict freighter', exotic: 16, credits: 60, blurb: 'a cold hull, cargo manifest still intact' },
  { kind: 'Comet nucleus', exotic: 14, credits: 40, blurb: 'ancient ice, rich in exotic isotopes' },
  { kind: 'Signal buoy', exotic: 12, credits: 50, blurb: 'a repeating pulse in no known language' },
  { kind: 'Asteroid vault', exotic: 18, credits: 70, blurb: 'a hollowed rock, somebody mined it first' },
  { kind: 'Nebula wisp', exotic: 10, credits: 30, blurb: 'charged dust that sings on the scanner' },
];

/** Build the whole survey map from `seed`. Same seed, same system. */
export function generateWorld(seed) {
  const rng = mulberry32(seed);
  const planets = WORLD_DEFS.slice(0, WORLDS_TO_CHART).map((def, index) => {
    // Spread the worlds across the map with seeded jitter, kept apart and away
    // from the edges so the minimap and the camera both stay readable.
    const column = index % 4;
    const row = Math.floor(index / 4);
    const x = 520 + column * 1060 + range(rng, -160, 160);
    const y = 480 + row * 1150 + range(rng, -180, 180);
    return {
      id: index,
      name: def.name,
      type: def.type,
      blurb: def.blurb,
      x: Math.min(WORLD.width - 260, Math.max(260, x)),
      y: Math.min(WORLD.height - 260, Math.max(260, y)),
      radius: def.radius,
      base: def.base,
      light: def.light,
      dark: def.dark,
      band: def.band,
      ring: def.ring,
      exotic: def.exotic,
      ice: def.ice,
      scanned: false,
      fuelClaimed: false,
      seed: intRange(rng, 1, 99999),
    };
  });

  const anomalies = [];
  for (let i = 0; i < ANOMALY_COUNT; i += 1) {
    const kind = ANOMALY_KINDS[i % ANOMALY_KINDS.length];
    let x = 0;
    let y = 0;
    let clear = false;
    while (!clear) {
      x = range(rng, 300, WORLD.width - 300);
      y = range(rng, 300, WORLD.height - 300);
      clear = planets.every((p) => Math.hypot(p.x - x, p.y - y) > p.radius + 320);
    }
    anomalies.push({
      id: i,
      kind: kind.kind,
      blurb: kind.blurb,
      x,
      y,
      radius: 26,
      exotic: kind.exotic,
      credits: kind.credits,
      scanned: false,
      phase: range(rng, 0, Math.PI * 2),
    });
  }

  return {
    seed,
    star: { x: WORLD.width / 2, y: WORLD.height / 2, radius: 150 },
    planets,
    anomalies,
    station: {
      name: 'LANTERN STATION',
      x: WORLD.width / 2,
      y: 300,
      radius: 54,
    },
    bounds: { width: WORLD.width, height: WORLD.height },
  };
}

/** The nearest unscanned planet to a point, or null when all are charted. */
export function nearestUnscannedPlanet(world, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of world.planets) {
    if (planet.scanned) continue;
    const dist = Math.hypot(planet.x - x, planet.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = planet;
    }
  }
  return best;
}

/**
 * Choose the next route: the unscanned world with the best exotic matter per
 * unit of fuel, so a route is a decision about fuel, not just distance. A leg
 * costs the burn to get there (about 5.5 fuel per second at top speed) plus
 * the 3-second scan. When every world is charted, the anomalies are the
 * candidates. Returns the target, its kind, the leg's fuel cost, the exotic
 * it pays and the distance — or null when nothing is left to survey.
 */
export function chooseRoute(world, x, y, fuel) {
  const candidates = [];
  for (const planet of world.planets) {
    if (!planet.scanned) candidates.push({ target: planet, kind: 'planet', exotic: planet.exotic });
  }
  if (candidates.length === 0) {
    for (const anomaly of world.anomalies) {
      if (!anomaly.scanned) candidates.push({ target: anomaly, kind: 'anomaly', exotic: anomaly.exotic });
    }
  }
  let best = null;
  for (const c of candidates) {
    const distance = Math.hypot(c.target.x - x, c.target.y - y);
    const fuelCost = Math.ceil((distance / 340) * 5.5) + 4;
    const value = c.exotic / Math.max(1, fuelCost);
    if (!best || value > best.value || (value === best.value && distance < best.distance)) {
      best = { target: c.target, kind: c.kind, distance, fuelCost, exotic: c.exotic, value };
    }
  }
  return best;
}

/**
 * Unlock the next destination after a discovery: the best route from here,
 * with a one-line reason the log can print. A discovery does not just bank
 * exotic matter — it opens the next leg of the survey. Returns null when the
 * survey has nothing left to find.
 */
export function unlockDestination(world, x, y, fuel) {
  const route = chooseRoute(world, x, y, fuel);
  if (!route) return null;
  const name = route.target.name ?? route.target.kind;
  return {
    ...route,
    // Short enough to fit the discovery log's panel without truncating.
    message: `Unlocked: ${name} is next — ${route.exotic} exotic, ~${route.fuelCost} fuel.`,
  };
}

/** The planet or anomaly under a world point, within its scan radius. */
export function targetAt(world, x, y) {
  for (const planet of world.planets) {
    if (Math.hypot(planet.x - x, planet.y - y) <= planet.radius + 26) return { kind: 'planet', body: planet };
  }
  for (const anomaly of world.anomalies) {
    if (Math.hypot(anomaly.x - x, anomaly.y - y) <= anomaly.radius + 34) return { kind: 'anomaly', body: anomaly };
  }
  return null;
}

/** Pick a world name nobody has used yet — kept for future survey content. */
export function unusedWorldName(world) {
  const used = new Set(world.planets.map((p) => p.name));
  const spare = ['VESTA', 'ORPHEUS', 'TALLOW', 'MERIDIAN'];
  return pick(mulberry32(world.seed + 31), spare.filter((n) => !used.has(n)));
}
