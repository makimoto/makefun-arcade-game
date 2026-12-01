// The five sentinel kinds and their movement. Chasers home in, shards (split
// splitter fragments) home faster, splitters lumber, orbiters hold a ring
// around the player and lunge periodically, turrets stay fixed and fire
// bolts. Every kind shares a soft separation force so packs spread out
// instead of stacking into a single blob.
import { arena, clamp } from './player.js';

export const types = {
  chaser: { name: 'Chaser', radius: 16, color: '#ff4cae', points: 120 },
  orbiter: { name: 'Orbiter', radius: 19, color: '#b591ff', points: 190 },
  splitter: { name: 'Splitter', radius: 23, color: '#ff71d5', points: 260 },
  turret: { name: 'Turret', radius: 20, color: '#ff715e', points: 220 },
  small: { name: 'Splitter shard', radius: 10, color: '#ff68ba', points: 65 },
};

export function createSentinel(kind, x, y, random) {
  return {
    ...types[kind], kind, x, y,
    angle: random() * Math.PI * 2, age: 0, grace: 0,
    phase: random() * 2.5, direction: random() < .5 ? -1 : 1,
    reload: .7 + random() * 1.1, near: false, nearReady: 0,
  };
}

const FORWARD_SPEED = { chaser: 117, small: 154, splitter: 73, orbiter: 0 };

export function updateSentinels(game, dt) {
  const { player, wave } = game;
  const speedScale = 1 + Math.min(wave - 1, 18) * .036;
  for (const enemy of game.enemies) {
    enemy.age += dt;
    enemy.grace = Math.max(0, (enemy.grace ?? 0) - dt);
    enemy.nearReady = Math.max(0, enemy.nearReady - dt);
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const distance = Math.hypot(dx, dy) || 1;
    const ux = dx / distance;
    const uy = dy / distance;
    enemy.angle = Math.atan2(dy, dx);
    if (enemy.kind === 'turret') {
      enemy.reload -= dt;
      if (enemy.reload <= 0) {
        const x = enemy.x + ux * 24;
        const y = enemy.y + uy * 24;
        game.bolts.push({ x, y, vx: ux * 205, vy: uy * 205, life: 4, radius: 6, near: false });
        enemy.reload = Math.max(.83, 1.95 - wave * .075);
      }
      continue;
    }
    let forward = FORWARD_SPEED[enemy.kind];
    let tangent = 0;
    if (enemy.kind === 'orbiter') {
      const lunging = (enemy.age + enemy.phase) % 3.6 > 3;
      forward = lunging ? 232 : clamp((distance - 124) * 2.5, -110, 140);
      tangent = lunging ? 15 : 128 * enemy.direction;
    }
    let separationX = 0;
    let separationY = 0;
    for (const other of game.enemies) {
      if (enemy === other) continue;
      const sx = enemy.x - other.x;
      const sy = enemy.y - other.y;
      const gap = Math.hypot(sx, sy);
      const margin = enemy.radius + other.radius + 7;
      if (gap > 0 && gap < margin) {
        const push = (margin - gap) * 3 / gap;
        separationX += sx * push;
        separationY += sy * push;
      }
    }
    enemy.x = clamp(enemy.x + ((ux * forward - uy * tangent) * speedScale + separationX) * dt,
      arena.left + enemy.radius, arena.right - enemy.radius);
    enemy.y = clamp(enemy.y + ((uy * forward + ux * tangent) * speedScale + separationY) * dt,
      arena.top + enemy.radius, arena.bottom - enemy.radius);
  }
  for (const bolt of game.bolts) {
    bolt.x += bolt.vx * dt;
    bolt.y += bolt.vy * dt;
    bolt.life -= dt;
  }
  game.bolts = game.bolts.filter(bolt => bolt.life > 0 &&
    bolt.x > arena.left - 8 && bolt.x < arena.right + 8 &&
    bolt.y > arena.top - 8 && bolt.y < arena.bottom + 8);
}
