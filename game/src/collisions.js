// Collision resolution, run once per simulation step after movement:
// swept-segment tests for bullets, the dash path and core pickups (so fast
// objects cannot tunnel), then contact tests that produce the death reason,
// and near-miss detection that pays out only once the player has left the
// danger band without touching anything.
import { arena, clamp } from './player.js';
import { createSentinel } from './sentinels.js';
import { burst, collectCore, rewardKill, rewardNearMiss } from './scoring.js';
import { sound } from './audio.js';

function segmentHit(x, y, x0, y0, x1, y1, radius) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared ? clamp(((x - x0) * dx + (y - y0) * dy) / lengthSquared, 0, 1) : 0;
  return Math.hypot(x - x0 - t * dx, y - y0 - t * dy) <= radius;
}

function destroy(game, enemy, dash, reinforcements) {
  enemy.dead = true;
  rewardKill(game, enemy, dash);
  burst(game, enemy.x, enemy.y, enemy.color, dash ? 19 : 12, dash ? 260 : 175);
  sound('explosion');
  if (enemy.kind !== 'splitter' || dash) return;
  // A shot-killed splitter breaks into two shards beside the wreck. They are
  // born in a 0.3 s grace window (non-lethal, translucent) so a kill at point
  // blank can never chain into an unavoidable death.
  for (const side of [-1, 1]) {
    const x = clamp(enemy.x - Math.sin(enemy.angle) * 16 * side, arena.left + 12, arena.right - 12);
    const y = clamp(enemy.y + Math.cos(enemy.angle) * 16 * side, arena.top + 12, arena.bottom - 12);
    const shard = createSentinel('small', x, y, game.random);
    shard.grace = .3;
    reinforcements.push(shard);
  }
}

function deathReason(hazard) {
  if (!hazard.name) return 'Shot by a Turret bolt';
  if (hazard.kind === 'splitter') return 'Caught by a Splitter';
  return `Rammed by a ${hazard.name}`;
}

function hazards(game) {
  return [...game.enemies, ...game.bolts];
}

// First lethal contact wins the death reason. Hazards in their spawn grace
// window are non-lethal and skipped entirely.
function contactReason(game) {
  const { player } = game;
  for (const hazard of hazards(game)) {
    if (hazard.grace > 0) continue;
    const distance = Math.hypot(player.x - hazard.x, player.y - hazard.y);
    if (distance <= player.radius + hazard.radius) return deathReason(hazard);
  }
  return undefined;
}

// Near miss: entering the 24 px band around a hazard arms it; leaving the
// band alive pays 75 x combo (see scoring.rewardNearMiss). A 2.5 s cooldown
// per hazard stops a single orbit from farming the same sentinel forever.
const NEAR_BAND = 24;
const NEAR_COOLDOWN = 2.5;
function trackNearMisses(game) {
  const { player } = game;
  for (const hazard of hazards(game)) {
    const distance = Math.hypot(player.x - hazard.x, player.y - hazard.y);
    if (distance <= player.radius + hazard.radius + NEAR_BAND) {
      if (!hazard.nearReady) hazard.near = true;
    } else if (hazard.near) {
      hazard.near = false;
      hazard.nearReady = NEAR_COOLDOWN;
      rewardNearMiss(game, player.x, player.y);
    }
  }
}

export function resolveCollisions(game) {
  const { player } = game;
  const reinforcements = [];
  for (const bullet of game.bullets) {
    const enemy = game.enemies.find(candidate => !candidate.dead &&
      segmentHit(candidate.x, candidate.y, bullet.px, bullet.py, bullet.x, bullet.y, candidate.radius + 2));
    if (!enemy) continue;
    bullet.dead = true;
    destroy(game, enemy, false, reinforcements);
  }
  if (player.dash > 0) {
    for (const enemy of game.enemies) {
      if (!enemy.dead && segmentHit(enemy.x, enemy.y, player.previousX, player.previousY,
        player.x, player.y, enemy.radius + player.radius + 3)) {
        destroy(game, enemy, true, reinforcements);
      }
    }
  }
  game.bullets = game.bullets.filter(bullet => !bullet.dead);
  game.enemies = game.enemies.filter(enemy => !enemy.dead);

  let reason;
  if (player.dash === 0 && player.invulnerable === 0) {
    reason = contactReason(game);
    if (!reason) trackNearMisses(game);
  } else {
    for (const hazard of hazards(game)) hazard.near = false;
  }
  game.enemies.push(...reinforcements);
  if (reason) return reason;

  game.cores = game.cores.filter(core => {
    if (core.age < .27 || !segmentHit(core.x, core.y, player.previousX, player.previousY,
      player.x, player.y, 23)) return true;
    collectCore(game, core);
    return false;
  });
  return undefined;
}
