// Small synthesized sounds, no files.
// The music is in music.js and plays through the same context.
let ctx = null;

function tone(at, freq, length, volume, type = 'sine') {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(volume, at + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  o.connect(g).connect(ctx.destination);
  o.start(at);
  o.stop(at + length + 0.02);
}

// Porcelain rings a little out of tune with itself.
const clink = (at, f, v) => { tone(at, f, 0.35, v); tone(at, f * 2.76, 0.16, v * 0.45); tone(at, f * 0.25, 0.08, v * 1.6, 'triangle'); };

export const Sound = {
  on: true,
  get context() { return ctx; },
  // Browsers only allow sound to start from inside a tap.
  unlock() {
    try {
      ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
    } catch { /* the game works without sound */ }
  },
  play(name) {
    if (!this.on || !ctx) return;
    const t = ctx.currentTime + 0.01;
    if (name === 'cross') tone(t, 420, 0.06, 0.07, 'triangle');
    if (name === 'cup') clink(t, 1250, 0.09);
    if (name === 'lift') tone(t, 300, 0.09, 0.08, 'triangle');
    if (name === 'no') tone(t, 170, 0.14, 0.12, 'triangle');
    if (name === 'record') [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => clink(t + i * 0.1, 988 * 2 ** (s / 12), 0.07));
    if (name === 'won') [0, 4, 7, 12, 16].forEach((s, i) => clink(t + i * 0.13, 880 * 2 ** (s / 12), 0.07));
  },
};
