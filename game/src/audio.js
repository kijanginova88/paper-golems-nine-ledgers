// audio.js — tiny WebAudio synth: page rustles, candle chimes, no audio files.

let ctx = null;
let muted = false;
let musicTimer = null;

export function setMuted(value) {
  muted = value;
  if (muted) stopMusic();
}
export function isMuted() { return muted; }

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur = 0.15, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function rustle(dur = 0.12, gain = 0.05) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 2400;
  const g = ac.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start();
}

export function sfx(name) {
  if (muted) return;
  if (name === 'card') { rustle(); tone(520, 0.08, 'triangle', 0.04, 760); }
  else if (name === 'hit') { tone(180, 0.16, 'square', 0.05, 70); rustle(0.08, 0.07); }
  else if (name === 'block') tone(340, 0.14, 'triangle', 0.07, 240);
  else if (name === 'hurt') tone(140, 0.25, 'sawtooth', 0.05, 80);
  else if (name === 'coin') { tone(988, 0.1, 'sine', 0.06); tone(1319, 0.18, 'sine', 0.06, null, 0.08); }
  else if (name === 'win') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.07, null, i * 0.13));
  else if (name === 'lose') [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.07, null, i * 0.2));
  else if (name === 'turn') tone(440, 0.1, 'sine', 0.045, 554);
  else if (name === 'select') tone(660, 0.06, 'sine', 0.035);
}

// A slow candlelit arpeggio in D minor, generated note by note.
const SCALE = [293.66, 349.23, 440, 523.25, 587.33, 440, 349.23, 261.63];
export function startMusic() {
  if (muted || musicTimer) return;
  let step = 0;
  const tick = () => {
    if (muted) return;
    tone(SCALE[step % SCALE.length], 0.9, 'sine', 0.022);
    if (step % 4 === 0) tone(146.83, 1.8, 'triangle', 0.03);
    step += 1;
  };
  tick();
  musicTimer = setInterval(tick, 620);
}
export function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
}
