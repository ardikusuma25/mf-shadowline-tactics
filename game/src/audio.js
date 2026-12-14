// Procedural WebAudio: steps, sword, bow, splash, heal, phase gong.
// No audio files, no network. Created lazily on the first user gesture.

let ctx = null;
export function ensureAudio() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', gain = 0.12, slide = 0) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur);
}
function noise(dur, gain = 0.1, freq = 1200) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t);
}
export const sfx = {
  step:  () => tone(180, 0.07, 'triangle', 0.05),
  select:() => tone(660, 0.06, 'sine', 0.06),
  sword: () => { noise(0.14, 0.14, 2600); tone(320, 0.12, 'sawtooth', 0.05, -180); },
  bow:   () => { noise(0.1, 0.08, 3400); tone(880, 0.14, 'sine', 0.05, -420); },
  splash:() => noise(0.35, 0.16, 700),
  heal:  () => { tone(523, 0.16, 'sine', 0.08); setTimeout(() => tone(784, 0.2, 'sine', 0.08), 90); },
  gong:  () => { tone(196, 0.7, 'sine', 0.16); tone(294, 0.55, 'sine', 0.08); },
  kill:  () => { tone(140, 0.3, 'square', 0.08, -80); noise(0.2, 0.1, 500); },
  win:   () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.1), i * 130)),
  lose:  () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.1), i * 160)),
};
