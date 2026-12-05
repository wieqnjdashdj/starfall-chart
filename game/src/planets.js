// STARFALL CHART — procedural planet art: every world is drawn in code, once,
// onto an offscreen canvas (bands, craters, glow, rings), then stamped each frame.
// No image files, no network: the art is the code.
import { mulberry32, range } from './random.js';

/** Cached sprites, keyed by planet id, so each world is painted exactly once. */
const spriteCache = new Map();

/** Paint one planet to an offscreen canvas and cache it. */
export function planetSprite(planet) {
  const cached = spriteCache.get(planet.id);
  if (cached) return cached;
  const r = planet.radius;
  const pad = planet.ring ? Math.round(r * 1.9) : Math.round(r * 1.25);
  const size = pad * 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const rng = mulberry32(planet.seed);

  // Atmosphere halo.
  const halo = ctx.createRadialGradient(cx, cy, r * 0.85, cx, cy, r * 1.22);
  halo.addColorStop(0, planet.light + '55');
  halo.addColorStop(1, planet.light + '00');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.22, 0, Math.PI * 2);
  ctx.fill();

  // The disc itself: base colour, then horizontal bands, then craters.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const body = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r * 1.05);
  body.addColorStop(0, planet.light);
  body.addColorStop(0.55, planet.base);
  body.addColorStop(1, planet.dark);
  ctx.fillStyle = body;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Bands: wavy horizontal stripes in the band colour.
  ctx.globalAlpha = 0.35;
  for (let i = 0; i < 7; i += 1) {
    const by = cy - r + (i + 0.5) * ((r * 2) / 7) + range(rng, -6, 6);
    const bh = range(rng, r * 0.08, r * 0.2);
    ctx.fillStyle = i % 2 === 0 ? planet.band : planet.dark;
    ctx.beginPath();
    ctx.ellipse(cx, by, r, bh, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Craters: darker pits with a lit rim, scattered on the lit side.
  const craters = planet.type === 'Barren moon' ? 14 : 5;
  for (let i = 0; i < craters; i += 1) {
    const a = range(rng, 0, Math.PI * 2);
    const d = range(rng, 0, r * 0.8);
    const px = cx + Math.cos(a) * d;
    const py = cy + Math.sin(a) * d;
    const cr = range(rng, r * 0.04, r * 0.13);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.arc(px, py, cr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px, py, cr, Math.PI * 0.9, Math.PI * 1.7);
    ctx.stroke();
  }

  // Night side: a soft shadow so the world reads as a sphere.
  const night = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  night.addColorStop(0, 'rgba(0,0,0,0)');
  night.addColorStop(0.62, 'rgba(0,0,0,0)');
  night.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = night;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();

  // Rings, drawn around the disc for the gas giant.
  if (planet.ring) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.42);
    ctx.scale(1, 0.26);
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(0, 0, r * (1.25 + i * 0.22), 0, Math.PI * 2);
      ctx.strokeStyle = i === 1 ? 'rgba(242,216,154,0.85)' : 'rgba(201,168,106,0.5)';
      ctx.lineWidth = r * 0.09;
      ctx.stroke();
    }
    ctx.restore();
  }

  const sprite = { canvas, pad };
  spriteCache.set(planet.id, sprite);
  return sprite;
}

/** Stamp a planet's cached sprite at its world position. */
export function drawPlanet(ctx, planet, camera) {
  const sprite = planetSprite(planet);
  const x = planet.x - camera.x;
  const y = planet.y - camera.y;
  ctx.drawImage(sprite.canvas, x - sprite.pad, y - sprite.pad);
}

/** Draw the survey star at the middle of the map: a bright core with rays. */
export function drawStar(ctx, star, camera, time) {
  const x = star.x - camera.x;
  const y = star.y - camera.y;
  const pulse = 1 + Math.sin(time * 0.8) * 0.03;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, star.radius * 2.4 * pulse);
  glow.addColorStop(0, 'rgba(255, 236, 170, 0.9)');
  glow.addColorStop(0.25, 'rgba(255, 180, 80, 0.45)');
  glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, star.radius * 2.4 * pulse, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(x, y, 0, x, y, star.radius);
  core.addColorStop(0, '#fff6d8');
  core.addColorStop(0.6, '#ffd76a');
  core.addColorStop(1, '#ff9a2e');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, y, star.radius * pulse, 0, Math.PI * 2);
  ctx.fill();
}

/** Draw one anomaly: a pulsing diamond marker with a soft glow. */
export function drawAnomaly(ctx, anomaly, camera, time) {
  const x = anomaly.x - camera.x;
  const y = anomaly.y - camera.y;
  const pulse = 0.75 + Math.sin(time * 2 + anomaly.phase) * 0.25;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, anomaly.radius * 2.2);
  glow.addColorStop(0, `rgba(127, 231, 255, ${0.5 * pulse})`);
  glow.addColorStop(1, 'rgba(127, 231, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, anomaly.radius * 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = anomaly.scanned ? '#5ee6a8' : '#7fe7ff';
  ctx.lineWidth = 2;
  const s = anomaly.radius * 0.7;
  ctx.strokeRect(-s / 2, -s / 2, s, s);
  ctx.restore();
  ctx.fillStyle = '#dff8ff';
  ctx.beginPath();
  ctx.arc(x, y, 3, 0, Math.PI * 2);
  ctx.fill();
}
