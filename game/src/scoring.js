import { sound } from './audio.js';

const coreValues = [50, 100, 200, 400];
const ripenEvery = 3;
export const comboWindow = 3.6;
export const coreTier = core => Math.min(3, Math.floor(core.age / ripenEvery));
export const paddedScore = score => String(score).padStart(6, '0');

export function floatText(game, x, y, text, color, size = 18, life = 1.05) {
  game.floaters.push({ x, y, text, color, size, life, duration: life });
}

export function chain(game) {
  game.combo++;
  game.comboTime = comboWindow;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
}

export function rewardKill(game, enemy, dash) {
  const multi = game.sinceKill <= .52;
  if (dash) chain(game);
  if (multi) chain(game);
  const points = (enemy.points + (dash ? 100 : 0) + (multi ? 75 : 0)) * game.combo;
  game.score += points;
  game.sinceKill = 0;
  game.cores.push({ x: enemy.x, y: enemy.y, age: 0 });
  if (dash || multi) {
    floatText(game, enemy.x, enemy.y - 26, `${dash ? 'DASH CUT' : 'MULTI-KILL'} +${points}`, '#aafaff');
  } else {
    floatText(game, enemy.x, enemy.y - 22, `+${points}`, '#f0d7ff', 14, .65);
  }
}

export function rewardNearMiss(game, x, y) {
  chain(game);
  const points = 75 * game.combo;
  game.score += points;
  floatText(game, x, y - 26, `NEAR MISS +${points}`, '#ffe8a4', 20);
  sound('nearmiss');
}

export function collectCore(game, core) {
  const points = coreValues[coreTier(core)] * game.combo;
  game.score += points;
  if (game.combo > 1) game.comboTime = comboWindow;
  floatText(game, core.x, core.y - 13, `+${points}`, '#ffd267', 18);
  sound('pickup');
}

export function updateScoring(game, dt) {
  game.sinceKill += dt;
  game.comboTime = Math.max(0, game.comboTime - dt);
  if (!game.comboTime) game.combo = 1;
  for (const core of game.cores) core.age += dt;
  // Cores destabilise after 15s: ripen them for greed, then dive in or lose
  // them. Without expiry the optimal line would be risk-free harvesting.
  game.cores = game.cores.filter(core => core.age < 15);
  for (const floater of game.floaters) {
    floater.life -= dt;
    floater.y -= dt * 29;
  }
  game.floaters = game.floaters.filter(floater => floater.life > 0);
}

export function burst(game, x, y, color, count, speed) {
  for (let index = 0; index < count; index++) {
    const angle = game.effectsRandom() * Math.PI * 2;
    const force = speed * (.28 + game.effectsRandom() * .72);
    const life = .2 + game.effectsRandom() * .45;
    game.particles.push({
      x, y, vx: Math.cos(angle) * force, vy: Math.sin(angle) * force,
      color, life, duration: life, size: 1.5 + game.effectsRandom() * 2,
    });
  }
}

export function updateParticles(game, dt) {
  for (const particle of game.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
  }
  game.particles = game.particles.filter(particle => particle.life > 0);
}
