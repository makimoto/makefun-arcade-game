import { createPlayer } from './player.js';
import { createSentinel } from './sentinels.js';
import { burst, floatText } from './scoring.js';

// Deterministic staged scenes for screenshots. Cross-shot story is monotonic:
// cover W3 (3 lives) -> wave W4 banner, turrets arrive (2 lives) -> combo W5
// (1 life) -> game over in W6 (0 lives), score rising throughout.
// Every projectile in a scene sits on the ray that fired it: player bullets on
// the player's aim ray, turret bolts on the line from a live turret's barrel.
const poses = {
  cover: [
    ['chaser', 300, 229], ['orbiter', 623, 222], ['splitter', 748, 324],
    ['orbiter', 836, 252], ['chaser', 336, 433], ['chaser', 599, 449],
    ['orbiter', 221, 356], ['small', 692, 383], ['small', 675, 408],
  ],
  wave: [
    ['splitter', 207, 224], ['splitter', 762, 445], ['splitter', 703, 203],
    ['chaser', 293, 277], ['chaser', 670, 450], ['chaser', 254, 440],
    ['orbiter', 716, 299], ['orbiter', 332, 442], ['orbiter', 551, 216],
    ['turret', 73, 218], ['turret', 887, 424], ['chaser', 804, 256],
    ['small', 806, 384], ['small', 823, 414],
  ],
  combo: [
    ['chaser', 447, 318], ['chaser', 454, 380], ['orbiter', 532, 320],
    ['splitter', 566, 389], ['small', 499, 405], ['orbiter', 315, 409],
    ['turret', 887, 218], ['chaser', 700, 343], ['splitter', 241, 273],
  ],
  end: [
    ['splitter', 838, 428], ['chaser', 148, 196], ['orbiter', 836, 176],
    ['turret', 73, 424], ['chaser', 150, 452], ['orbiter', 238, 150],
  ],
};

// Player bullets per scene, placed on the player's own aim ray.
const bulletsFor = {
  cover: [[534, 323], [563, 303], [592, 284]],
  wave: [[534, 397], [563, 377], [592, 358]],
  combo: [[520, 314], [543, 283]],
  end: [],
};
// Turret bolts per scene, placed on the firing turret's barrel ray.
const boltsFor = {
  cover: [],
  wave: [{ x: 810, y: 426, vx: -195, vy: -4 }, { x: 762, y: 427, vx: -195, vy: -4 }],
  combo: [{ x: 810, y: 242, vx: -195, vy: 62 }, { x: 760, y: 257, vx: -195, vy: 62 }],
  end: [],
};
// Spawn gates flashing per scene (each scene differs).
const gatesFor = { cover: [0], wave: [3, 9], combo: [4], end: [] };

export function stageShot(game, name) {
  const shot = name === 'gameover' ? 'end' : name;
  const stats = {
    cover: { wave: 3, score: 12340, lives: 3, combo: 8 },
    wave: { wave: 4, score: 28750, lives: 2, combo: 5 },
    combo: { wave: 5, score: 41620, lives: 1, combo: 16 },
    end: { wave: 6, score: 58430, lives: 0, combo: 1 },
  };
  if (!Object.hasOwn(stats, shot)) return false;
  Object.assign(game, stats[shot], {
    shot: name,
    mode: shot === 'end' ? 'gameover' : 'playing',
    bestCombo: shot === 'end' ? 18 : stats[shot].combo,
    time: 12.42, waveTime: 2.1, comboTime: 2.75,
    banner: shot === 'wave' ? .72 : 0,
    bannerText: shot === 'wave' ? 'GATE TURRETS ACTIVE' : '',
    reason: shot === 'end' ? 'Caught by a Splitter' : '',
  });
  const player = createPlayer(shot === 'combo' ? 487 : 501, shot === 'wave' ? 417 : 345);
  game.player = player;
  player.angle = -.59;
  player.invulnerable = 0;
  game.enemies = poses[shot].map(([kind, x, y]) => {
    const enemy = createSentinel(kind, x, y, game.random);
    enemy.angle = Math.atan2(player.y - y, player.x - x);
    return enemy;
  });
  const corePositions = shot === 'combo'
    ? [[383, 364, 9.2], [621, 301, 5.5], [620, 457, 2]]
    : shot === 'end'
      ? [[150, 500, 9.4], [838, 500, 4]]
      : [[365, 372, 9.5], [627, 380, 4], [420, 236, 7], [763, 480, 1]];
  game.cores = corePositions.map(([x, y, age]) => ({ x, y, age }));
  const aim = shot === 'combo' ? { vx: 448, vy: -626 } : { vx: 640, vy: -428 };
  game.bullets = bulletsFor[shot].map(([x, y]) => ({ x, y, px: x, py: y, ...aim }));
  game.bolts = boltsFor[shot].map(bolt => ({ ...bolt, life: 4, radius: 6, near: false }));
  game.schedule = gatesFor[shot].map(gate => ({ gate, at: 2.36 }));
  if (shot === 'cover') {
    player.dash = .08;
    player.dashReady = .88;
    for (let i = 0; i < 19; i++) {
      player.trail.push({ x: 397 + i * 5.55, y: 409 - i * 3.43 + Math.sin(i / 5) * 7, life: .04 + i * .012 });
    }
    burst(game, 399, 412, '#ff4cae', 18, 200);
    game.particles.forEach(particle => {
      particle.x += particle.vx * .17;
      particle.y += particle.vy * .17;
    });
    floatText(game, 361, 413, 'DASH CUT +1760', '#aafaff', 16);
  }
  if (shot === 'combo') {
    player.dashReady = .55;
    player.angle = -.95;
    floatText(game, 466, 240, 'NEAR MISS +1200', '#ffe8a4', 25);
  }
  return true;
}
