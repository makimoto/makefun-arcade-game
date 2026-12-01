// Synthesised WebAudio effects — no audio assets. One oscillator sweep per
// event, created lazily on the first user gesture. Sounds are best-effort:
// if the browser has no usable context, tone() simply stays silent.
const SOUNDS = {
  shoot: ['triangle', 660, 220, .075, .038],
  explosion: ['sawtooth', 125, 38, .18, .046],
  pickup: ['sine', 490, 1250, .19, .12],
  dash: ['triangle', 110, 610, .16, .11],
  hit: ['sawtooth', 190, 32, .44, .12],
  nearmiss: ['sine', 880, 1560, .13, .07],
};

let context;
let muted = false;

// M toggles every sound at once; the HUD has no room for a state readout, so
// the toggle is silent-by-design feedback (the next shot either chirps or not).
export function toggleMute() {
  muted = !muted;
  return muted;
}

export function unlockAudio() {
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') context.resume().catch(() => {});
  } catch {
    // Audio is optional when the browser cannot provide an output context.
  }
}

function tone(waveform, from, to, duration, volume, delay = 0) {
  if (muted || context?.state !== 'running') return;
  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = waveform;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(.001, start + duration);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

// Two multi-tone cues: the wave chime rises, the game-over sting falls.
const SEQUENCES = {
  wave: [
    ['triangle', 330, 440, .17, .09, 0],
    ['triangle', 550, 660, .23, .1, .11],
  ],
  gameover: [
    ['sawtooth', 392, 196, .34, .08, 0],
    ['sawtooth', 262, 131, .44, .08, .16],
    ['triangle', 131, 65, .55, .09, .3],
  ],
};

export function sound(name) {
  if (SEQUENCES[name]) {
    for (const note of SEQUENCES[name]) tone(...note);
  } else if (SOUNDS[name]) {
    tone(...SOUNDS[name]);
  }
}
