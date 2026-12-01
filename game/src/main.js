// Game bootstrap and fixed-step loop. Owns the single mutable game state,
// wires input handlers to state transitions (start, pause, restart), advances
// the simulation at 120 Hz, and paints arena + HUD each animation frame.
// Screenshot fixtures (?shot=...) freeze the simulation and publish their
// staged state on window.__shotState for the capture harness.
import { bindInput } from './input.js';
import { createPlayer, updatePlayer } from './player.js';
import { startWave, updateWaves } from './waves.js';
import { updateSentinels } from './sentinels.js';
import { resolveCollisions } from './collisions.js';
import { burst, updateParticles, updateScoring } from './scoring.js';
import { drawArena } from './render.js';
import { drawHud } from './hud.js';
import { sound, toggleMute, unlockAudio } from './audio.js';
import { mulberry32 } from './random.js';
import { stageShot } from './shots.js';

const canvas = document.querySelector('#vault');
const ctx = canvas.getContext('2d', { alpha: false });
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const fixedSeed = params.has('seed') ? Number(params.get('seed')) >>> 0 : null;

function newGame(mode, seed) {
  return {
    mode,
    random: mulberry32(seed),
    effectsRandom: mulberry32(seed ^ 0x1254bfd1),
    time: 0, waveTime: 0, wave: 0, score: 0, lives: 3,
    combo: 1, bestCombo: 1, comboTime: 0, sinceKill: Infinity,
    banner: 0, bannerText: '', reason: '', breather: null, deathTime: 0,
    player: createPlayer(), enemies: [], bullets: [], bolts: [], cores: [],
    particles: [], floaters: [], schedule: [],
  };
}

function seedForRun() {
  return fixedSeed ?? Math.floor(Math.random() * 4294967296);
}

let game = newGame('title', shot ? fixedSeed ?? 1 : seedForRun());
stageShot(game, shot);

function restart() {
  game = newGame('playing', seedForRun());
  input.dash = false;
  startWave(game);
  sound('wave');
}

const input = bindInput(canvas, {
  gesture: unlockAudio,
  key(code) {
    if (code === 'KeyM') toggleMute();
    if ((code === 'Enter' || code === 'Space') &&
      (game.mode === 'title' || game.mode === 'gameover')) restart();
    if (game.shot || (code !== 'KeyP' && code !== 'Escape')) return;
    if (game.mode === 'playing') {
      game.mode = 'paused';
    } else if (game.mode === 'paused') {
      game.mode = 'playing';
      // A dash buffered while paused must not fire on resume.
      input.dash = false;
    }
  },
  click() {
    if (game.mode === 'title' || game.mode === 'gameover') {
      restart();
      return true;
    }
    return game.mode !== 'playing';
  },
  blur() {
    if (!game.shot && game.mode === 'playing') game.mode = 'paused';
  },
});

// Fair respawn: the run continues where it stopped, but never inside a live
// bolt or a crowd — bolts are cleared and nearby sentinels are pushed out to
// a 110 px radius before the new skiff materialises (with its own 1.25 s of
// invulnerability from createPlayer).
function respawn() {
  const { x, y } = game.player;
  game.bolts = [];
  for (const enemy of game.enemies) {
    const dx = enemy.x - x;
    const dy = enemy.y - y;
    const distance = Math.hypot(dx, dy);
    if (distance > 0 && distance < 110) {
      enemy.x += dx / distance * (110 - distance);
      enemy.y += dy / distance * (110 - distance);
    }
  }
  game.player = createPlayer(x, y);
  game.mode = 'playing';
}

// Death sequence: the dying pause plays out, then either the game-over
// panel (last life spent) or a fair respawn.
function updateDying(dt) {
  game.deathTime -= dt;
  if (game.deathTime > 0) return;
  if (game.lives === 0) {
    game.mode = 'gameover';
    sound('gameover');
  } else {
    respawn();
  }
  input.dash = false;
}

function onPlayerDeath(reason) {
  game.lives--;
  game.combo = 1;
  game.comboTime = 0;
  game.sinceKill = Infinity;
  game.reason = reason;
  game.mode = 'dying';
  game.deathTime = 1.15;
  game.player.trail.length = 0;
  burst(game, game.player.x, game.player.y, '#5bffe7', 43, 360);
  burst(game, game.player.x, game.player.y, '#fff9e5', 21, 225);
  sound('hit');
}

function update(dt) {
  if (game.mode === 'paused' || game.mode === 'gameover') return;
  game.time += dt;
  if (game.mode === 'title') return;
  updateParticles(game, dt);
  if (game.mode === 'dying') {
    updateDying(dt);
    return;
  }
  updateWaves(game, dt, () => sound('wave'));
  updateScoring(game, dt);
  updatePlayer(game, input, dt);
  updateSentinels(game, dt);
  const reason = resolveCollisions(game);
  if (reason) onPlayerDeath(reason);
}

function paint() {
  drawArena(ctx, game);
  drawHud(ctx, game);
}

const STEP = 1 / 120;
let previousTime = performance.now();
let accumulator = 0;
function frame(now) {
  const elapsed = Math.min(.085, Math.max(0, (now - previousTime) / 1000));
  previousTime = now;
  if (!game.shot) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      update(STEP);
      accumulator -= STEP;
    }
    paint();
  }
  requestAnimationFrame(frame);
}

paint();
if (game.shot) {
  const { shot: shotName, score, wave, lives, combo } = game;
  window.__shotState = { shot: shotName, score, wave, lives, combo };
  window.__shotReady = true;
}
requestAnimationFrame(frame);
