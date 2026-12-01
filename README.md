# NEON DRIFT VAULT

Pilot a neon drift-skiff through waves of sentinels and let dropped cores ripen while you build a combo.

Run `node serve.ts` with Node 22.18+ and open http://localhost:8080.

- Enter or click on the title screen to start.
- WASD or arrows to move. Aim with the mouse and hold the left button to shoot.
- Space or Shift to dash. P or Esc to pause. Enter to restart after game over.

## Files

- `game/index.html` and `game/style.css` host and size the canvas.
- `game/src/` contains the game loop, input, gameplay, rendering, HUD, and synthesized audio.
- `shots.json` lists four deterministic scenes implemented in `game/src/shots.js`.
- `serve.ts` serves the game locally. `main.ts` packages the game and captured `screenshots/` into a make.fun dossier.
