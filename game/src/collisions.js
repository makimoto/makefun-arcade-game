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
  for (const side of [-1, 1]) {
    const x = clamp(enemy.x - Math.sin(enemy.angle) * 16 * side, arena.left + 12, arena.right - 12);
    const y = clamp(enemy.y + Math.cos(enemy.angle) * 16 * side, arena.top + 12, arena.bottom - 12);
    const shard = createSentinel('small', x, y, game.random);
    shard.grace = .3;
    reinforcements.push(shard);
  }
}

export function resolveCollisions(game) {
  const { player } = game;
  const reinforcements = [];
  for (const bullet of game.bullets) {
    const enemy = game.enemies.find(enemy => !enemy.dead &&
      segmentHit(enemy.x, enemy.y, bullet.px, bullet.py, bullet.x, bullet.y, enemy.radius + 2));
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
    // Award a close pass only after leaving the danger band without contact.
    for (const hazard of [...game.enemies, ...game.bolts]) {
      if (hazard.grace > 0) continue;
      const distance = Math.hypot(player.x - hazard.x, player.y - hazard.y);
      const contact = player.radius + hazard.radius;
      if (distance <= contact) {
        reason = hazard.name
          ? hazard.kind === 'splitter' ? 'Caught by a Splitter' : `Rammed by a ${hazard.name}`
          : 'Shot by a Turret bolt';
        break;
      }
    }
    if (!reason) {
      for (const hazard of [...game.enemies, ...game.bolts]) {
        const distance = Math.hypot(player.x - hazard.x, player.y - hazard.y);
        if (distance <= player.radius + hazard.radius + 24) {
          if (!hazard.nearReady) hazard.near = true;
        } else if (hazard.near) {
          hazard.near = false;
          hazard.nearReady = 2.5;
          rewardNearMiss(game, player.x, player.y);
        }
      }
    }
  } else {
    for (const hazard of [...game.enemies, ...game.bolts]) hazard.near = false;
  }
  game.enemies.push(...reinforcements);
  if (reason) return reason;

  game.cores = game.cores.filter(core => {
    if (core.age < .27 || !segmentHit(core.x, core.y, player.previousX, player.previousY,
      player.x, player.y, 23)) return true;
    collectCore(game, core);
    return false;
  });
}
