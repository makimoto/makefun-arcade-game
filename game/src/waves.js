// Wave scheduling: ten spawn gates around the arena frame, a per-wave spawn
// schedule, and the escalation table. Escalation is deliberately readable —
// each of the first four waves introduces exactly one new sentinel kind, and
// the banner subtitle names the change, so a player (or a screenshot reader)
// can tell what just got harder.
//
// Difficulty budget, for the record:
// - Count grows by 2 per wave and caps at 34, so late waves are long but
//   never endless; the breather between waves is a fixed 2.5 s.
// - Spawn groups grow every other wave (2 -> 6) while the gap between
//   groups shrinks (1.65 s -> 0.76 s floor), which raises pressure without
//   ever teleporting a sentinel on top of the player.
// - Sentinel speed scaling lives in sentinels.js (+3.6% per wave, capped),
//   so this module owns *how many and when*, never *how fast*.
import { createSentinel } from './sentinels.js';

export const gates = [
  { x: 218, y: 105, axis: 'h', dx: 0, dy: 1 },
  { x: 480, y: 105, axis: 'h', dx: 0, dy: 1 },
  { x: 740, y: 105, axis: 'h', dx: 0, dy: 1 },
  { x: 916, y: 218, axis: 'v', dx: -1, dy: 0 },
  { x: 916, y: 424, axis: 'v', dx: -1, dy: 0 },
  { x: 740, y: 546, axis: 'h', dx: 0, dy: -1 },
  { x: 480, y: 546, axis: 'h', dx: 0, dy: -1 },
  { x: 218, y: 546, axis: 'h', dx: 0, dy: -1 },
  { x: 44, y: 424, axis: 'v', dx: 1, dy: 0 },
  { x: 44, y: 218, axis: 'v', dx: 1, dy: 0 },
];

const BANNER_TEXTS = {
  1: 'CHASERS INBOUND', 2: 'ORBITERS ONLINE', 3: 'SPLITTERS DEPLOYED',
  4: 'GATE TURRETS ACTIVE', 5: 'OVERDRIVE — FASTER SENTINELS',
};

function mixFor(wave) {
  const mix = ['chaser'];
  if (wave >= 2) mix.push('orbiter', 'chaser');
  if (wave >= 3) mix.push('splitter');
  if (wave >= 4) mix.push('turret');
  if (wave >= 5) mix.push('orbiter', 'splitter');
  return mix;
}

// Spawn plan for a wave: `count` sentinels in staggered groups, cycling the
// wave's kind mix and walking the gates with a stride of 3 so spawns spread
// around the frame instead of clumping at one gate.
function buildSchedule(game) {
  const count = Math.min(4 + game.wave * 2, 34);
  const group = Math.min(2 + Math.floor((game.wave - 1) / 2), 6);
  const mix = mixFor(game.wave);
  const offset = Math.floor(game.random() * gates.length);
  const groupGap = Math.max(.76, 1.65 - .09 * game.wave);
  const schedule = [];
  for (let index = 0; index < count; index++) {
    schedule.push({
      kind: mix[index % mix.length],
      gate: (offset + index * 3 + Math.floor(index / 10)) % gates.length,
      at: 1.15 + Math.floor(index / group) * groupGap + (index % group) * .11,
    });
  }
  return schedule;
}

export function startWave(game) {
  game.wave++;
  game.waveTime = 0;
  game.breather = null;
  game.banner = 1.85;
  game.bannerText = BANNER_TEXTS[game.wave] ?? 'DUAL-GATE SURGE';
  game.schedule = buildSchedule(game);
}

export function updateWaves(game, dt, onWave) {
  game.waveTime += dt;
  game.banner = Math.max(0, game.banner - dt);
  while (game.schedule.length && game.schedule[0].at <= game.waveTime) {
    const { gate, kind } = game.schedule.shift();
    const { x, y, dx, dy } = gates[gate];
    const spawned = createSentinel(kind, x + dx * 29, y + dy * 29, game.random);
    // Gate spawns are non-lethal for a quarter second while they materialise.
    spawned.grace = .25;
    game.enemies.push(spawned);
  }
  if (game.schedule.length || game.enemies.length) return;
  if (game.breather === null) {
    game.breather = 2.5;
    game.bolts.length = 0;
  }
  game.breather -= dt;
  if (game.breather <= 0) {
    startWave(game);
    onWave();
  }
}
