# NEON DRIFT VAULT

Pilot a neon drift-skiff through waves of geometric sentinels. Shoot them or
dash through them, chain near misses, and let the cores they drop ripen —
50, 100, 200, 400 points — before they destabilise and vanish.

Run `node serve.ts` with Node 22.18+ and open http://localhost:8080.

- Enter or click on the title screen to start.
- WASD or arrows to move. Aim with the mouse and hold the left button to shoot.
- Space or Shift to dash — dashing through a sentinel destroys it.
- P or Esc to pause. Enter, Space or click to restart after game over.

## Files

- `game/index.html` and `game/style.css` host and size the canvas.
- `game/src/` holds one module per job: loop (`main.js`), `input.js`,
  `player.js`, `sentinels.js`, `waves.js`, `collisions.js`, `scoring.js`,
  `render.js`, `hud.js`, `audio.js`, `random.js`, and `shots.js` — the
  deterministic screenshot fixtures listed in `shots.json`.
- `serve.ts` serves the game locally. `main.ts` packages the game and the
  captured `screenshots/` into a make.fun dossier.
