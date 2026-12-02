// The player's drift-skiff: inertial movement with an exponential blend
// toward the input direction, a 960 px/s dash on a 1.05 s cooldown, mouse
// aim, and a 770 px/s shot every 0.13 s while firing. Also owns the shared
// arena bounds and the clamp helper used across modules.
import { sound } from './audio.js';

export const arena = { left: 44, right: 916, top: 105, bottom: 546 };
export const dashCooldown = 1.05;
export const dashDuration = .17;
export const clamp = (n, min, max) => Math.max(min, Math.min(n, max));

export function createPlayer(x = 480, y = 326) {
  return {
    x, y, previousX: x, previousY: y, vx: 0, vy: 0, angle: -Math.PI / 2,
    radius: 10, dash: 0, dashReady: 0, invulnerable: 1.25, fireDelay: 0, trail: [],
  };
}

const CRUISE_SPEED = 274;
const DASH_SPEED = 960;
const BULLET_SPEED = 770;
const FIRE_INTERVAL = .13;
const TRAIL_LIFE = .28;

function startDash(player, mx, my) {
  const angle = mx || my ? Math.atan2(my, mx) : player.angle;
  player.vx = Math.cos(angle) * DASH_SPEED;
  player.vy = Math.sin(angle) * DASH_SPEED;
  player.dash = dashDuration;
  player.dashReady = dashCooldown;
  sound('dash');
}

function fireBullet(game, player) {
  const dx = Math.cos(player.angle);
  const dy = Math.sin(player.angle);
  // Spawn clear of the key-dart's nose (hull tip at 24 px, scaled in render).
  const x = player.x + dx * 29;
  const y = player.y + dy * 29;
  game.bullets.push({ x, y, px: x, py: y, vx: dx * BULLET_SPEED, vy: dy * BULLET_SPEED, life: .95 });
  player.fireDelay = FIRE_INTERVAL;
  sound('shoot');
}

function advanceBullets(game, dt) {
  const alive = [];
  for (const bullet of game.bullets) {
    bullet.px = bullet.x;
    bullet.py = bullet.y;
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
    const inside = bullet.x >= arena.left && bullet.x <= arena.right &&
      bullet.y >= arena.top && bullet.y <= arena.bottom;
    if (bullet.life > 0 && inside) alive.push(bullet);
  }
  game.bullets = alive;
}

export function updatePlayer(game, input, dt) {
  const player = game.player;
  const [mx, my] = input.movement();
  const length = Math.hypot(mx, my) || 1;
  player.angle = Math.atan2(input.y - player.y, input.x - player.x);
  player.previousX = player.x;
  player.previousY = player.y;
  player.dashReady = Math.max(0, player.dashReady - dt);
  player.invulnerable = Math.max(0, player.invulnerable - dt);
  const wasDashing = player.dash > 0;
  player.dash = Math.max(0, player.dash - dt);
  // A dash must not become a death trap on its exit frame: the skiff is still
  // carrying dash momentum, so it keeps a short exit window of invulnerability.
  if (wasDashing && player.dash === 0) {
    player.invulnerable = Math.max(player.invulnerable, .12);
  }
  if (input.dash && player.dashReady === 0) startDash(player, mx, my);
  input.dash = false;

  if (player.dash <= 0) {
    // Exponential blend toward the input velocity: snappy at 9/s while a
    // direction is held, softer 6/s drift-out when released.
    const blend = 1 - Math.exp(-dt * (mx || my ? 9 : 6));
    player.vx += (mx * CRUISE_SPEED / length - player.vx) * blend;
    player.vy += (my * CRUISE_SPEED / length - player.vy) * blend;
  }
  const nextX = player.x + player.vx * dt;
  const nextY = player.y + player.vy * dt;
  player.x = clamp(nextX, arena.left + 12, arena.right - 12);
  player.y = clamp(nextY, arena.top + 12, arena.bottom - 12);
  if (player.x !== nextX) player.vx = 0;
  if (player.y !== nextY) player.vy = 0;

  player.trail = player.trail.filter(point => (point.life -= dt) > 0);
  if (player.dash > 0) {
    player.trail.push({ x: player.x, y: player.y, life: TRAIL_LIFE });
  }

  player.fireDelay -= dt;
  if (input.firing && player.fireDelay <= 0) fireBullet(game, player);
  advanceBullets(game, dt);
}
