// Canvas rendering for the vault arena: a pre-rendered backdrop (grid, seal
// dial, conduits, floor stencil), the ten spawn gates, cores, sentinels,
// projectiles, particles, the player's skiff and its dash trail, and the
// floating score text. Everything visual lives here; game logic never draws.
import { arena, clamp } from './player.js';
import { coreTier } from './scoring.js';
import { gates } from './waves.js';

const WIDTH = 960;
const HEIGHT = 600;
const CORE_COLORS = ['#c57b34', '#ed9e44', '#ffcb64', '#ffec9b'];
const CORE_LABELS = ['', '', '200', '400'];
let backdropCache;

// Polyline stroke through flat x/y pairs.
export function line(ctx, color, thickness, ...points) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.strokeStyle = color;
  ctx.lineWidth = thickness;
  ctx.stroke();
}

function shape(ctx, points, fill, stroke, strokeWidth = 1.5) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeWidth;
    ctx.stroke();
  }
}

function polygon(sides, radius, angle = 0) {
  const points = [];
  for (let i = 0; i < sides; i++) {
    const a = angle + Math.PI * 2 * i / sides;
    points.push([Math.cos(a) * radius, Math.sin(a) * radius]);
  }
  return points;
}

function ring(ctx, x, y, radius, color, thickness) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  if (thickness) {
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.stroke();
  } else {
    ctx.fillStyle = color;
    ctx.fill();
  }
}

// The backdrop is painted once into an offscreen canvas: a radial-lit grid
// floor, the central seal dial, conduit lines running from the dial to the
// gate corners, and the vault name stencilled into the floor. The stencil and
// conduits are what make the arena read as a vault rather than a bare grid.
function buildBackdrop() {
  const layer = document.createElement('canvas');
  layer.width = WIDTH;
  layer.height = HEIGHT;
  const ctx = layer.getContext('2d');
  ctx.fillStyle = '#0a0617';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const field = ctx.createRadialGradient(480, 308, 24, 480, 320, 499);
  field.addColorStop(0, '#20113a');
  field.addColorStop(.65, '#140a2d');
  field.addColorStop(1, '#0a061b');
  ctx.fillStyle = field;
  ctx.fillRect(arena.left, arena.top, arena.right - arena.left, arena.bottom - arena.top);
  for (let x = 60; x < arena.right; x += 28) {
    line(ctx, (x - 60) % 112 === 0 ? '#37244f' : '#2a1a42', .7, x, arena.top, x, arena.bottom);
  }
  for (let y = 116; y < arena.bottom; y += 28) {
    line(ctx, (y - 116) % 112 === 0 ? '#37244f' : '#2a1a42', .7, arena.left, y, arena.right, y);
  }
  const vignette = ctx.createRadialGradient(480, 325, 210, 480, 325, 515);
  vignette.addColorStop(0, '#0b062000');
  vignette.addColorStop(1, '#0b0620b8');
  ctx.fillStyle = vignette;
  ctx.fillRect(arena.left, arena.top, arena.right - arena.left, arena.bottom - arena.top);
  paintSeal(ctx);
  paintFrame(ctx);
  return layer;
}

// The central seal is a vault door, drawn at contact-sheet scale: three
// concentric dial rings in worn amber, twelve bolt ticks around the rim, a
// keyhole at the hub, and amber conduit spokes running out to the six frame
// gates. Amber-on-plum machinery is the arena's identity — it is what makes
// the floor read as a vault instead of a generic neon grid.
function paintSeal(ctx) {
  ring(ctx, 480, 326, 150, '#6e5222', 2);
  ring(ctx, 480, 326, 122, '#4d3a17', 1.5);
  ctx.setLineDash([3, 8]);
  ring(ctx, 480, 326, 136, '#57401c', 1);
  ctx.setLineDash([]);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    const c = Math.cos(a);
    const s = Math.sin(a);
    line(ctx, '#8a6a2a', 2.5, 480 + c * 140, 326 + s * 140, 480 + c * 148, 326 + s * 148);
  }
  ring(ctx, 480, 318, 11, '#8a6a2a', 2);
  shape(ctx, [[474, 324], [486, 324], [490, 344], [470, 344]], null, '#8a6a2a', 2);
  const spokes = [[218, 105], [740, 105], [218, 546], [740, 546], [44, 326], [916, 326]];
  for (const [gx, gy] of spokes) {
    line(ctx, '#3d2c12', 3, 480, 326, gx, gy);
    line(ctx, '#57401c', 1, 480, 326, gx, gy);
  }
}

// Floor stencil, dial cross-marks, the double frame with lit corners, and
// the ruler ticks around the arena edge.
function paintFrame(ctx) {
  ctx.save();
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.letterSpacing = '7px';
  ctx.fillStyle = '#d8b25c30';
  ctx.fillText('NEON DRIFT VAULT', 480, 524);
  ctx.restore();
  // Vault arcs in each arena corner, echoing the door dial — clipped to the
  // arena interior so they never bleed into the HUD margins.
  ctx.save();
  ctx.beginPath();
  ctx.rect(arena.left, arena.top, arena.right - arena.left, arena.bottom - arena.top);
  ctx.clip();
  for (const [cx, cy] of [[44, 105], [916, 105], [916, 546], [44, 546]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 54, 0, Math.PI * 2);
    ctx.strokeStyle = '#4d3a17';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 45, 0, Math.PI * 2);
    ctx.strokeStyle = '#3d2c12';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
  for (const x of [480 - 122, 480 + 122]) line(ctx, '#654185', 1, x - 7, 326, x + 7, 326);
  ctx.strokeStyle = '#402858';
  ctx.lineWidth = 1;
  ctx.strokeRect(37.5, 98.5, 885, 454);
  ctx.strokeStyle = '#684685';
  ctx.strokeRect(44.5, 105.5, 871, 440);
  for (const [x, y, sx, sy] of [[44, 105, 1, 1], [916, 105, -1, 1], [916, 546, -1, -1], [44, 546, 1, -1]]) {
    line(ctx, '#a778c6', 2, x, y + sy * 28, x, y, x + sx * 28, y);
    line(ctx, '#64437f', 1, x + sx * 8, y + sy * 19, x + sx * 8, y + sy * 8, x + sx * 19, y + sy * 8);
  }
  // Ruler ticks along the frame; the top-centre span is left clear so the
  // combo timer bar in the HUD never collides with a tick.
  for (let x = 56; x <= 905; x += 14) {
    if (x < 388 || x > 572) line(ctx, '#402c58', 1, x, 93, x, x % 4 ? 89 : 86);
    line(ctx, '#402c58', 1, x, 558, x, x % 4 ? 561 : 564);
  }
}

function drawGates(ctx, game) {
  gates.forEach(({ x, y, axis }, index) => {
    const warning = game.schedule.some(entry =>
      entry.gate === index && entry.at - game.waveTime < .7);
    ctx.save();
    ctx.translate(x, y);
    if (axis === 'v') ctx.rotate(Math.PI / 2);
    const color = warning ? '#ff71ce' : '#8d61cd';
    ctx.fillStyle = '#19102a';
    ctx.fillRect(-29, -7, 58, 14);
    if (warning) {
      ctx.globalAlpha = .14 + .08 * Math.sin(game.time * 27);
      ctx.fillStyle = color;
      ctx.fillRect(-28, -18, 56, 36);
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 12;
      ctx.shadowColor = color;
    }
    line(ctx, color, 2, -27, 4, -27, -4, -15, -4);
    line(ctx, color, 2, 27, -4, 27, 4, 15, 4);
    for (const offset of [-10, 0, 10]) line(ctx, color, 2, offset - 3, 4, offset + 3, -4);
    ctx.restore();
  });
}

// The player's skiff silhouette; also reused by the HUD for lives icons.
// The skiff is a vault key, not an arrowhead: a long hexagonal dart with a
// forked tail and the key's ring punched through the hull near the stern.
// The fork + ring silhouette is the game's signature shape — it reads
// instantly at thumbnail size and belongs to no other arena shooter.
const SKIFF_HULL = [
  [24, 0], [6, 6], [-8, 15], [-4, 5], [-18, 9], [-12, 0],
  [-18, -9], [-4, -5], [-8, -15], [6, -6],
];

export function drawShip(ctx, x, y, angle, scale = 1, color = '#65ffe6', filled = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  shape(ctx, SKIFF_HULL, filled ? '#124c60' : '#131025', color, 2);
  if (filled) {
    shape(ctx, [[15, 0], [5, 2.6], [7, 0], [5, -2.6]], '#edfffd', null);
    // The key ring sits fully inside the hull, clear of the stern notch.
    ring(ctx, -7.5, 0, 2.7, '#edfffd', 1.5);
  }
  ctx.restore();
}

function drawTrail(ctx, player) {
  if (!player.trail.length) return;
  const points = [...player.trail, { x: player.x, y: player.y, life: .28 }];
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const strength = clamp(a.life / .28, 0, 1);
    ctx.globalAlpha = strength * .36;
    line(ctx, '#208cc2', 9 + strength * 26, a.x, a.y, b.x, b.y);
    ctx.globalAlpha = strength * .65;
    line(ctx, '#30d8e0', 5 + strength * 10, a.x, a.y, b.x, b.y);
    ctx.globalAlpha = strength * .84;
    line(ctx, '#9bfff1', 2 + strength * 3, a.x, a.y, b.x, b.y);
  }
  ctx.restore();
}

function drawSentinel(ctx, enemy, time) {
  const { x, y, radius: r, kind, angle, color } = enemy;
  ctx.save();
  // Freshly spawned sentinels and splitter shards are in a non-lethal grace
  // window; they render translucent so the player can read that state.
  if (enemy.grace > 0) ctx.globalAlpha = .45;
  ctx.translate(x, y);
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  if (kind === 'chaser' || kind === 'small') {
    ctx.rotate(angle);
    shape(ctx, [[r, 0], [-r * .8, r * .76], [-r * .52, 0], [-r * .8, -r * .76]],
      '#781445', color, 2);
    line(ctx, '#ffc2e6', 1.5, -r * .39, -r * .27, r * .34, 0, -r * .39, r * .27);
  } else if (kind === 'orbiter') {
    ctx.rotate(angle + Math.PI * .25);
    shape(ctx, polygon(4, r), '#482472', color, 2);
    shape(ctx, polygon(4, r * .44), '#e6d2ff', null);
    ctx.shadowBlur = 0;
    ctx.rotate(time * 1.8);
    for (const side of [-1, 1]) line(ctx, color, 2, side * (r + 3), -4, side * (r + 3), 4);
  } else if (kind === 'splitter') {
    ctx.rotate(angle);
    shape(ctx, polygon(6, r), '#69194f', color, 2.4);
    ctx.shadowBlur = 0;
    shape(ctx, polygon(6, r * .7), '#49153c', '#d342a3', 1);
    line(ctx, '#ffd3ee', 2.5, -3, -10, 5, -2, -5, 3, 2, 10);
  } else {
    // Turret: fixed square body, barrel rotated toward the player.
    shape(ctx, [[-17, -17], [17, -17], [17, 17], [-17, 17]], '#652338', color, 2.4);
    ctx.shadowBlur = 0;
    ctx.rotate(angle);
    line(ctx, color, 8, 2, 0, 22, 0);
    line(ctx, '#ffcab2', 2, 4, 0, 22, 0);
    ring(ctx, 0, 0, 6, '#ffd7b6', 2);
  }
  ctx.restore();
}

function drawCore(ctx, core, time) {
  const tier = coreTier(core);
  const color = CORE_COLORS[tier];
  ctx.save();
  ctx.translate(core.x, core.y);
  // Cores destabilise at 15 s; from 12 s they blink as a last warning.
  if (core.age > 12 && Math.sin(time * 16 + core.x) > .1) ctx.globalAlpha = .3;
  const radius = 10 + tier * 1.45;
  ring(ctx, 0, 0, radius + 6 + Math.sin(time * 4 + core.x) * 1.5, '#a86642', 1);
  ctx.shadowBlur = 10 + tier * 3;
  ctx.shadowColor = color;
  shape(ctx, polygon(4, radius), '#643a2a', color, 1.8);
  shape(ctx, polygon(4, radius * .53), color, null);
  ctx.shadowBlur = 0;
  if (tier === 3) {
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + .4;
      line(ctx, color, 2, Math.cos(a) * (radius + 3), Math.sin(a) * (radius + 3),
        Math.cos(a) * (radius + 9), Math.sin(a) * (radius + 9));
    }
  }
  for (let i = 0; i <= tier; i++) {
    const x = (i - tier / 2) * 5;
    line(ctx, color, 1.7, x - 1, radius + 9, x + 1, radius + 9);
  }
  // Ripened cores carry their point value in the picture itself, so the
  // greed decision (dive now or let it ripen) is readable at a glance.
  if (CORE_LABELS[tier]) {
    ctx.font = '800 11px monospace';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#160b29';
    ctx.strokeText(CORE_LABELS[tier], 0, radius + 24);
    ctx.fillStyle = color;
    ctx.fillText(CORE_LABELS[tier], 0, radius + 24);
  }
  ctx.restore();
}

function drawProjectile(ctx, bullet, color, highlight, length, thickness) {
  const speed = Math.hypot(bullet.vx, bullet.vy);
  const dx = bullet.vx / speed * length;
  const dy = bullet.vy / speed * length;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalAlpha = .3;
  line(ctx, color, thickness + 6, bullet.x - dx, bullet.y - dy, bullet.x, bullet.y);
  ctx.globalAlpha = 1;
  line(ctx, color, thickness, bullet.x - dx * .75, bullet.y - dy * .75, bullet.x, bullet.y);
  line(ctx, highlight, thickness / 2, bullet.x - dx * .4, bullet.y - dy * .4, bullet.x, bullet.y);
  ctx.restore();
}

// Double gold chevron over the nearest lethal threat. Turret bolts count as
// threats: the marker must sit on whatever can kill the player next.
function drawThreatMarker(ctx, game) {
  if (game.mode !== 'playing') return;
  const { player } = game;
  let nearest = null;
  let nearestDistance = Infinity;
  for (const hazard of [...game.enemies, ...game.bolts]) {
    const distance = Math.hypot(player.x - hazard.x, player.y - hazard.y) - (hazard.radius ?? 6);
    if (distance < nearestDistance) {
      nearest = hazard;
      nearestDistance = distance;
    }
  }
  if (!nearest) return;
  const r = nearest.radius ?? 6;
  for (const [dy, half] of [[-13, 9], [-20, 13]]) {
    line(ctx, '#160b29', 5.5, nearest.x - half, nearest.y - r + dy + 7,
      nearest.x, nearest.y - r + dy, nearest.x + half, nearest.y - r + dy + 7);
    line(ctx, '#ffd76a', 3, nearest.x - half, nearest.y - r + dy + 7,
      nearest.x, nearest.y - r + dy, nearest.x + half, nearest.y - r + dy + 7);
  }
}

export function drawArena(ctx, game) {
  backdropCache ??= buildBackdrop();
  ctx.drawImage(backdropCache, 0, 0);
  drawGates(ctx, game);
  const { player, time } = game;
  ctx.save();
  ctx.beginPath();
  ctx.rect(arena.left + 1, arena.top + 1, arena.right - arena.left - 2, arena.bottom - arena.top - 2);
  ctx.clip();
  for (const core of game.cores) drawCore(ctx, core, time);
  drawTrail(ctx, player);
  for (const enemy of game.enemies) drawSentinel(ctx, enemy, time);
  drawThreatMarker(ctx, game);
  for (const bullet of game.bullets) drawProjectile(ctx, bullet, '#42f6fa', '#edfffd', 23, 3.5);
  for (const bolt of game.bolts) drawProjectile(ctx, bolt, '#ff654f', '#fff0ba', 16, 6);
  for (const particle of game.particles) {
    ctx.globalAlpha = particle.life / particle.duration;
    line(ctx, particle.color, particle.size, particle.x - particle.vx * .035,
      particle.y - particle.vy * .035, particle.x, particle.y);
  }
  ctx.globalAlpha = 1;
  if (game.mode === 'dying') {
    const age = 1 - game.deathTime / 1.15;
    if (age < .65) {
      ctx.globalAlpha = 1 - age / .65;
      ring(ctx, player.x, player.y, 13 + age * 185, '#72ffe8', 3);
      ring(ctx, player.x, player.y, 6 + age * 135, '#effffd', 1.5);
      ctx.globalAlpha = 1;
    }
  } else if (game.mode !== 'gameover') {
    if (player.invulnerable > 0) {
      ctx.globalAlpha = .68 + .32 * Math.sin(time * 23);
      ring(ctx, player.x, player.y, 27, '#7ffce9', 2.4);
      ctx.globalAlpha = 1;
    }
    ctx.shadowColor = '#2deaff';
    ctx.shadowBlur = player.dash > 0 ? 25 : 15;
    drawShip(ctx, player.x, player.y, player.angle, 1.14);
    ctx.shadowBlur = 0;
  }
  ctx.restore();

  drawFloaters(ctx, game);
}

// Floating score text, clamped inside the arena so a kill at the wall never
// pushes its points readout off the playfield.
function drawFloaters(ctx, game) {
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  for (const floater of game.floaters) {
    ctx.font = `800 ${floater.size}px system-ui, sans-serif`;
    ctx.globalAlpha = Math.min(1, floater.life / .35);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#160b29';
    const halfWidth = ctx.measureText(floater.text).width / 2 + 4;
    const x = clamp(floater.x, arena.left + halfWidth, arena.right - halfWidth);
    const y = clamp(floater.y, arena.top + 25, arena.bottom - 8);
    ctx.strokeText(floater.text, x, y);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, x, y);
  }
  ctx.globalAlpha = 1;
}
