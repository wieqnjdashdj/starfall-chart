// STARFALL CHART — synthesised sound: every effect is a WebAudio oscillator,
// so the game needs no audio files and stays silent until the player interacts.
export function createAudio() {
  return {
    ctx: null,
    muted: false,
    thrustOsc: null,
    thrustGain: null,
  };
}

/** Create the audio context on first user gesture (browsers require one). */
export function ensureAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    audio.ctx = new Ctor();
  } catch {
    audio.ctx = null;
  }
}

/** Toggle mute; returns the new muted state. */
export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.muted) stopThrust(audio);
  return audio.muted;
}

function tone(audio, freq, dur, type, volume, slideTo) {
  if (!audio.ctx || audio.muted) return;
  const now = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain);
  gain.connect(audio.ctx.destination);
  osc.start(now);
  osc.stop(now + dur);
}

/** Short UI click. */
export function playClick(audio) {
  tone(audio, 660, 0.07, 'square', 0.06);
}

/** The scan's answering ping: low, then high. */
export function playScanPing(audio) {
  tone(audio, 420, 0.18, 'sine', 0.12, 880);
}

/** A discovery lands: a small rising arpeggio. */
export function playDiscovery(audio) {
  tone(audio, 523, 0.14, 'triangle', 0.14);
  setTimeout(() => tone(audio, 659, 0.14, 'triangle', 0.14), 110);
  setTimeout(() => tone(audio, 784, 0.28, 'triangle', 0.16), 220);
}

/** The jump drive warming up: a long rising sweep. */
export function playJump(audio) {
  tone(audio, 180, 1.1, 'sawtooth', 0.08, 1400);
  tone(audio, 90, 1.1, 'sine', 0.1, 700);
}

/** A low warning when fuel runs dry. */
export function playWarning(audio) {
  tone(audio, 220, 0.3, 'square', 0.08, 160);
}

/** Start the engine hum while thrusting; idempotent. */
export function startThrust(audio) {
  if (!audio.ctx || audio.muted || audio.thrustOsc) return;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(55, audio.ctx.currentTime);
  gain.gain.setValueAtTime(0.045, audio.ctx.currentTime);
  osc.connect(gain);
  gain.connect(audio.ctx.destination);
  osc.start();
  audio.thrustOsc = osc;
  audio.thrustGain = gain;
}

/** Stop the engine hum. */
export function stopThrust(audio) {
  if (!audio.thrustOsc) return;
  try {
    audio.thrustOsc.stop();
  } catch {
    // Already stopped; nothing to do.
  }
  audio.thrustOsc = null;
  audio.thrustGain = null;
}
