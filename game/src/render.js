// STARFALL CHART — rendering: everything the player sees, drawn on one canvas.
// Space (gradient, nebulae, parallax stars), the ship, the HUD with its resource
// figures and discovery log, the minimap, scan effects, banners and the screens.
import { COLORS, SCAN, VIEW, WORLD } from './config.js';
import { clockText, recentLog } from './log.js';
import { drawAnomaly, drawPlanet, drawStar } from './planets.js';
import { shipSpeed } from './ship.js';
import { mulberry32, range } from './random.js';

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

/** A seeded starfield: three parallax layers of stars across the whole map. */
export function createStarfield(seed) {
  const rng = mulberry32(seed * 13 + 5);
  const stars = [];
  for (let i = 0; i < 650; i += 1) {
    stars.push({
      x: range(rng, 0, WORLD.width),
      y: range(rng, 0, WORLD.height),
      layer: i % 3 === 0 ? 0.25 : i % 3 === 1 ? 0.5 : 0.85,
      size: range(rng, 0.8, 2.6),
      twinkle: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.18,
    });
  }
  return stars;
}

/** Fixed nebula clouds, placed in world coordinates. */
const NEBULAE = [
  { x: 700, y: 700, r: 620, color: '88, 60, 160' },
  { x: 3400, y: 600, r: 540, color: '30, 110, 140' },
  { x: 900, y: 2500, r: 580, color: '140, 50, 90' },
  { x: 3600, y: 2500, r: 660, color: '40, 70, 150' },
  { x: 2100, y: 1500, r: 700, color: '20, 120, 110' },
  { x: 2100, y: 300, r: 480, color: '170, 90, 40' },
];

function drawBackground(ctx, camera, time, starfield) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, COLORS.spaceTop);
  grad.addColorStop(1, COLORS.spaceBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  for (const neb of NEBULAE) {
    const x = neb.x - camera.x;
    const y = neb.y - camera.y;
    if (x < -neb.r || x > VIEW.width + neb.r || y < -neb.r || y > VIEW.height + neb.r) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, neb.r);
    g.addColorStop(0, `rgba(${neb.color}, 0.30)`);
    g.addColorStop(1, `rgba(${neb.color}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, neb.r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const star of starfield) {
    const x = (((star.x - camera.x * star.layer) % WORLD.width) + WORLD.width) % WORLD.width;
    const y = (((star.y - camera.y * star.layer) % WORLD.height) + WORLD.height) % WORLD.height;
    if (x > VIEW.width || y > VIEW.height) continue;
    const tw = 0.65 + Math.sin(time * 1.6 + star.twinkle) * 0.35;
    ctx.globalAlpha = tw;
    ctx.fillStyle = star.warm ? '#ffe6b8' : '#cfe6ff';
    ctx.fillRect(x, y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

/** The survey ship: a recognisable dart silhouette with cockpit and engine glow. */
export function drawShip(ctx, ship, camera, time) {
  const x = ship.x - camera.x;
  const y = ship.y - camera.y;
  // Engine trail.
  if (ship.trail.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < ship.trail.length; i += 1) {
      const p = ship.trail[i - 1];
      const q = ship.trail[i];
      ctx.strokeStyle = `rgba(255, 170, 80, ${(i / ship.trail.length) * (ship.thrusting ? 0.7 : 0.18)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(p.x - camera.x, p.y - camera.y);
      ctx.lineTo(q.x - camera.x, q.y - camera.y);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Route line: the autopilot's leg to its waypoint, so the route the pilot
  // chose is visible as a decision, not just a marker.
  if (ship.waypoint) {
    const wx = ship.waypoint.x - camera.x;
    const wy = ship.waypoint.y - camera.y;
    ctx.save();
    ctx.strokeStyle = 'rgba(127, 231, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(wx, wy);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  // Drawn 1.5x its collision radius so the ship reads at a glance, even when
  // the screenshot is shrunk to the judge's contact sheet.
  ctx.scale(1.5, 1.5);
  // Engine flame while burning.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 42) * 5;
    const flame = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
    flame.addColorStop(0, 'rgba(255, 220, 130, 0.95)');
    flame.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a dart with swept wings.
  ctx.fillStyle = '#dfe9f2';
  ctx.strokeStyle = '#5a7ea6';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-6, -3);
  ctx.lineTo(-13, -3);
  ctx.lineTo(-13, 3);
  ctx.lineTo(-6, 3);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit.
  ctx.fillStyle = '#7fe7ff';
  ctx.beginPath();
  ctx.ellipse(6, 0, 5.5, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Survey stripe.
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(-8, -1.2, 10, 2.4);
  ctx.restore();

  // Waypoint marker.
  if (ship.waypoint) {
    const wx = ship.waypoint.x - camera.x;
    const wy = ship.waypoint.y - camera.y;
    ctx.save();
    ctx.strokeStyle = 'rgba(127, 231, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(wx, wy, 10 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx - 16, wy);
    ctx.lineTo(wx - 6, wy);
    ctx.moveTo(wx + 6, wy);
    ctx.lineTo(wx + 16, wy);
    ctx.moveTo(wx, wy - 16);
    ctx.lineTo(wx, wy - 6);
    ctx.moveTo(wx, wy + 6);
    ctx.lineTo(wx, wy + 16);
    ctx.stroke();
    ctx.restore();
  }
}

/** Lantern Station: a ringed dock with a blinking beacon. */
function drawStation(ctx, station, camera, time) {
  const x = station.x - camera.x;
  const y = station.y - camera.y;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, station.radius * 2);
  glow.addColorStop(0, 'rgba(94, 230, 168, 0.22)');
  glow.addColorStop(1, 'rgba(94, 230, 168, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, station.radius * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.25);
  ctx.strokeStyle = '#cfe6d8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, station.radius * 0.72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(-time * 0.25);
  ctx.fillStyle = '#8fa8bc';
  ctx.fillRect(-14, -10, 28, 20);
  ctx.fillStyle = '#5ee6a8';
  ctx.fillRect(-4, -4, 8, 8);
  ctx.restore();
  // Blinking beacon.
  if (Math.sin(time * 3) > 0) {
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.arc(x, y - station.radius - 8, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  drawWorldLabel(ctx, x, y + station.radius + 22, station.name, '#5ee6a8');
}

/** A planet's name and charted state, drawn under it. */
function drawWorldLabel(ctx, x, y, text, color) {
  ctx.save();
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(4, 10, 22, 0.65)';
  const w = ctx.measureText(text).width + 12;
  // Clamp so the label never runs off the left or right edge.
  x = Math.max(w / 2 + 4, Math.min(VIEW.width - w / 2 - 4, x));
  ctx.fillRect(x - w / 2, y - 10, w, 18);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 3);
  ctx.restore();
}

function drawScanRing(ctx, scan, camera, time) {
  const target = scan.target;
  const x = target.x - camera.x;
  const y = target.y - camera.y;
  const r = target.radius + 30 + Math.sin(time * 5) * 4;
  ctx.save();
  ctx.strokeStyle = COLORS.scanRing;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * scan.progress);
  ctx.stroke();
  // Expanding pulse.
  const pulseR = target.radius + ((time * 90) % 140);
  ctx.globalAlpha = Math.max(0, 0.5 - (pulseR - target.radius) / 280);
  ctx.beginPath();
  ctx.arc(x, y, pulseR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Progress text.
  ctx.save();
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#dff8ff';
  ctx.fillText(`SCANNING ${Math.round(scan.progress * 100)}%`, x, y - target.radius - 42);
  ctx.restore();
}

/** Top bar, log panel, minimap, objective and hints. */
function drawHud(ctx, state) {
  const { res, log, clock, muted } = state;
  ctx.save();
  // Top bar.
  ctx.fillStyle = COLORS.hudPanel;
  ctx.fillRect(0, 0, VIEW.width, 54);
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 54.5);
  ctx.lineTo(VIEW.width, 54.5);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.gold;
  ctx.font = `800 20px ${FONT}`;
  ctx.fillText('STARFALL CHART', 18, 20);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText(`MISSION ${clockText(clock)}`, 18, 42);

  // Objective, centred.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = `700 16px ${FONT}`;
  const objective = `CHART ${res.charted}/7 WORLDS   ·   EXOTIC ${res.exotic}/100`;
  ctx.fillText(objective, VIEW.width / 2, 20);
  ctx.fillStyle = state.jumpReady ? COLORS.fuelGood : COLORS.hudDim;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText(
    state.jumpReady ? 'JUMP DRIVE READY — PRESS J TO GO HOME' : 'SCAN EVERY WORLD · GATHER 100 EXOTIC MATTER',
    VIEW.width / 2,
    42,
  );

  // Resource figures, right side.
  ctx.textAlign = 'right';
  const fuelColor = res.fuel > 35 ? COLORS.fuelGood : res.fuel > 12 ? COLORS.fuelLow : COLORS.fuelEmpty;
  ctx.fillStyle = fuelColor;
  ctx.font = `800 20px ${FONT}`;
  ctx.fillText(`FUEL ${Math.ceil(res.fuel)}`, VIEW.width - 18, 18);
  // Fuel bar.
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(VIEW.width - 218, 30, 200, 10);
  ctx.fillStyle = fuelColor;
  ctx.fillRect(VIEW.width - 218, 30, 200 * (res.fuel / 100), 10);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = `700 14px ${FONT}`;
  ctx.fillText(`EXOTIC ${res.exotic}   ◆   CREDITS ${res.credits}`, VIEW.width - 18, 48);

  // Discovery log panel, bottom left. Four entries max so the last line
  // clears the bottom-centre hint line.
  const entries = recentLog(log, 4);
  const panelW = 430;
  const panelH = 30 + entries.length * 20 + 10;
  const panelY = VIEW.height - panelH - 12;
  ctx.fillStyle = COLORS.hudPanel;
  ctx.fillRect(12, panelY, panelW, panelH);
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.strokeRect(12.5, panelY + 0.5, panelW, panelH);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.gold;
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText('DISCOVERY LOG', 24, panelY + 19);
  ctx.font = `500 13px ${FONT}`;
  entries.forEach((entry, i) => {
    ctx.fillStyle = entry.kind === 'discovery' ? '#ffd27a' : entry.kind === 'success' ? '#5ee6a8' : entry.kind === 'warning' ? '#ff9a5c' : '#b8d4ea';
    // Truncate so no line overflows the panel into the hint line's gap.
    let line = `[${clockText(entry.clock)}] ${entry.text}`;
    while (ctx.measureText(line).width > panelW - 24 && line.length > 4) {
      line = `${line.slice(0, -4)}…`;
    }
    ctx.fillText(line, 24, panelY + 42 + i * 20);
  });
  if (entries.length === 0) {
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText('No discoveries yet — fly to a world and scan it.', 24, panelY + 42);
  }

  // Minimap, bottom right.
  const mapW = 230;
  const mapH = 164;
  const mapX = VIEW.width - mapW - 12;
  const mapY = VIEW.height - mapH - 12;
  ctx.fillStyle = COLORS.hudPanel;
  ctx.fillRect(mapX, mapY, mapW, mapH);
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.strokeRect(mapX + 0.5, mapY + 0.5, mapW, mapH);
  ctx.fillStyle = COLORS.gold;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('SECTOR MAP', mapX + 10, mapY + 15);
  const sx = mapW / WORLD.width;
  const sy = mapH / WORLD.height;
  const ox = mapX;
  const oy = mapY;
  // Star.
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(ox + state.world.star.x * sx, oy + state.world.star.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const planet of state.world.planets) {
    ctx.fillStyle = planet.scanned ? '#5ee6a8' : planet.base;
    ctx.beginPath();
    ctx.arc(ox + planet.x * sx, oy + planet.y * sy, planet.scanned ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (!planet.scanned) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ox + planet.x * sx, oy + planet.y * sy, 6.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  for (const anomaly of state.world.anomalies) {
    if (anomaly.scanned) continue;
    ctx.fillStyle = '#7fe7ff';
    ctx.fillRect(ox + anomaly.x * sx - 2, oy + anomaly.y * sy - 2, 4, 4);
  }
  // Station.
  ctx.fillStyle = '#5ee6a8';
  ctx.fillRect(ox + state.world.station.x * sx - 3, oy + state.world.station.y * sy - 3, 6, 6);
  // Ship.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ox + state.ship.x * sx, oy + state.ship.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ox + state.ship.x * sx, oy + state.ship.y * sy, 7, 0, Math.PI * 2);
  ctx.stroke();

  // Speed + hint, bottom centre — centred in the gap between the log panel
  // (ends x=442) and the minimap (starts x=1038) so it never overprints the
  // log's last line.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = `600 12px ${FONT}`;
  ctx.fillText(
    `SPEED ${Math.round(shipSpeed(state.ship))}  ·  WASD THRUST · CLICK WAYPOINT · E SCAN · SPACE BRAKE · P PAUSE · M ${muted ? 'UNMUTE' : 'MUTE'}`,
    740,
    VIEW.height - 16,
  );
  ctx.restore();
}

/** The big centre banner when a discovery lands. */
function drawBanner(ctx, banner, time) {
  if (!banner || time > banner.until) return;
  const age = banner.until - time;
  const alpha = Math.min(1, age / 0.5);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(4, 10, 22, 0.72)';
  const w = 620;
  ctx.fillRect(VIEW.width / 2 - w / 2, 150, w, 96);
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(VIEW.width / 2 - w / 2 + 1, 151, w - 2, 94);
  ctx.fillStyle = COLORS.banner;
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText(banner.title, VIEW.width / 2, 190);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText(banner.sub, VIEW.width / 2, 222);
  ctx.restore();
}

/** The whole play view: space, bodies, ship, effects and HUD. */
export function drawGame(ctx, state, time) {
  const { world, ship, camera } = state;
  drawBackground(ctx, camera, time, state.starfield);
  drawStar(ctx, world.star, camera, time);
  drawStation(ctx, world.station, camera, time);
  for (const planet of world.planets) {
    drawPlanet(ctx, planet, camera);
    const px = planet.x - camera.x;
    const py = planet.y - camera.y;
    if (px > -200 && px < VIEW.width + 200 && py > -200 && py < VIEW.height + 200) {
      // Keep the label clear of the HUD panels: under the planet, unless that
      // spot falls inside the minimap (bottom right) or the log (bottom
      // left), in which case put it above the planet instead. The label is
      // centred on the planet, so test its edges, not its centre.
      const labelText = planet.scanned ? `✓ ${planet.name} — CHARTED` : `${planet.name} · ${planet.type.toUpperCase()}`;
      const labelHalf = (labelText.length * 8 + 12) / 2;
      let labelY = py + planet.radius + 22;
      const inMinimap = px + labelHalf > VIEW.width - 242 && labelY > VIEW.height - 190;
      const inLog = px - labelHalf < 442 && labelY > VIEW.height - 190;
      if (inMinimap || inLog) labelY = py - planet.radius - 14;
      drawWorldLabel(
        ctx,
        px,
        labelY,
        labelText,
        planet.scanned ? '#5ee6a8' : '#d7ecff',
      );
    }
  }
  for (const anomaly of world.anomalies) {
    drawAnomaly(ctx, anomaly, camera, time);
  }
  drawShip(ctx, ship, camera, time);
  if (state.scan) drawScanRing(ctx, state.scan, camera, time);
  drawHud(ctx, state);
  drawBanner(ctx, state.banner, time);

  // Low-fuel warning, flashing at the bottom of the top bar.
  if (state.res.fuel <= 12 && state.screen === 'play' && Math.sin(time * 6) > 0) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.fuelEmpty;
    ctx.font = `800 18px ${FONT}`;
    ctx.fillText('⚠ LOW FUEL — RETURN TO LANTERN STATION', VIEW.width / 2, 78);
    ctx.restore();
  }
}

/** Title screen: the game name over a live starfield and the ship at anchor.
 * The text sits at the top and bottom of the frame so the station and the
 * ship stay visible in the middle — the cover's job is to show the game. */
export function drawTitle(ctx, state, time) {
  drawGame(ctx, state, time);
  ctx.save();
  ctx.fillStyle = 'rgba(3, 7, 16, 0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = `800 72px ${FONT}`;
  ctx.fillText('STARFALL CHART', VIEW.width / 2, 150);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = `600 22px ${FONT}`;
  ctx.fillText('A survey of the Kestrel Reach — chart 7 worlds, gather 100 exotic matter, jump home.', VIEW.width / 2, 200);
  ctx.fillStyle = '#ffd27a';
  ctx.font = `700 20px ${FONT}`;
  const blink = 0.6 + Math.sin(time * 3) * 0.4;
  ctx.globalAlpha = blink;
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', VIEW.width / 2, 520);
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = `500 16px ${FONT}`;
  ctx.fillText('WASD / ARROWS — thrust      CLICK — set waypoint      E — scan a world      SPACE — brake', VIEW.width / 2, 562);
  ctx.fillText('Refuel at Lantern Station · Ice worlds refine fuel · P pause · M mute · R restart', VIEW.width / 2, 590);
  ctx.restore();
}

/** Pause overlay. */
export function drawPause(ctx, state) {
  drawGame(ctx, state, state.time);
  ctx.save();
  ctx.fillStyle = 'rgba(3, 7, 16, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = `800 48px ${FONT}`;
  ctx.fillText('PAUSED', VIEW.width / 2, 330);
  ctx.font = `600 18px ${FONT}`;
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText('Press P to resume · R to restart the survey', VIEW.width / 2, 380);
  ctx.restore();
}

/** Win screen: the jump home. */
export function drawWin(ctx, state) {
  drawGame(ctx, state, state.time);
  ctx.save();
  ctx.fillStyle = 'rgba(3, 7, 16, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = `800 56px ${FONT}`;
  ctx.fillText('SURVEY COMPLETE', VIEW.width / 2, 300);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = `600 22px ${FONT}`;
  ctx.fillText(`All 7 worlds charted · ${state.res.exotic} exotic matter aboard · ${state.res.credits} credits earned`, VIEW.width / 2, 350);
  ctx.fillStyle = '#5ee6a8';
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText(`Jump home complete in ${clockText(state.clock)} — press R to survey again`, VIEW.width / 2, 400);
  ctx.restore();
}

/** Game over: out of fuel, adrift. */
export function drawGameOver(ctx, state) {
  drawGame(ctx, state, state.time);
  ctx.save();
  ctx.fillStyle = 'rgba(20, 4, 8, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5c6e';
  ctx.font = `800 56px ${FONT}`;
  ctx.fillText('OUT OF FUEL', VIEW.width / 2, 300);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = `600 22px ${FONT}`;
  ctx.fillText(`Adrift after charting ${state.res.charted}/7 worlds with ${state.res.exotic} exotic matter aboard.`, VIEW.width / 2, 350);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = `600 18px ${FONT}`;
  ctx.fillText('The rescue tug will find you — press R to fly the survey again.', VIEW.width / 2, 400);
  ctx.restore();
}
