// Sonidos sintetizados: no hay archivos de audio que descargar.
let ctx, ruido, activo = true;

export function despertar() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!ctx) {
    ctx = new AC();
    ruido = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export const alternar = () => (activo = !activo);

function soplo(cuando, dur, freq, q, vol) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = ruido; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, cuando); g.gain.exponentialRampToValueAtTime(0.0001, cuando + dur);
  s.connect(f).connect(g).connect(ctx.destination);
  s.start(cuando, Math.random() * 0.2, dur);
}
function nota(cuando, dur, freq, vol, tipo = 'sine') {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, cuando); g.gain.exponentialRampToValueAtTime(0.0001, cuando + dur);
  o.connect(g).connect(ctx.destination); o.start(cuando); o.stop(cuando + dur);
}
const S = {
  carta: (t) => soplo(t, 0.09, 2600, 0.8, 0.35),
  ficha: (t) => { for (let i = 0; i < 3; i++) { const x = t + i * 0.045; soplo(x, 0.03, 5200, 6, 0.5); nota(x, 0.05, 3300 + Math.random() * 700, 0.045); } },
  toque: (t) => { for (const x of [0, 0.12]) { nota(t + x, 0.09, 130, 0.35); soplo(t + x, 0.03, 700, 1, 0.3); } },
  turno: (t) => { nota(t, 0.25, 659, 0.08); nota(t + 0.1, 0.35, 880, 0.08); },
  gana: (t) => [523, 659, 784, 1047].forEach((f, i) => nota(t + i * 0.09, 0.5, f, 0.09, 'triangle')),
  redoble: (t) => { for (let i = 0; i < 26; i++) soplo(t + i * 0.045, 0.05, 320 + i * 8, 1, 0.08 + i * 0.012); nota(t + 1.2, 0.6, 62, 0.4); soplo(t + 1.2, 0.5, 5200, 0.5, 0.25); },
  golpe: (t) => { nota(t, 0.4, 66, 0.4); soplo(t, 0.45, 6000, 0.5, 0.2); soplo(t, 0.08, 900, 0.8, 0.3); },
  cohete: (t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(500, t); o.frequency.exponentialRampToValueAtTime(1500, t + 0.5); g.gain.setValueAtTime(0.018, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.56); },
  trueno: (t) => { nota(t, 0.35, 70, 0.3); soplo(t, 0.3, 420, 0.6, 0.45); for (let i = 0; i < 7; i++) soplo(t + 0.15 + Math.random() * 0.5, 0.02, 4500, 3, 0.18); },
  pierde: (t) => [392, 330, 262].forEach((f, i) => nota(t + i * 0.16, 0.45, f, 0.08, 'triangle')),
};
const ultimo = {};
export function suena(k) {
  if (!activo || !ctx || ctx.state !== 'running') return;
  if (ctx.currentTime - (ultimo[k] ?? -1) < 0.06) return; // a 8x no se amontonan
  ultimo[k] = ctx.currentTime;
  S[k](ctx.currentTime + 0.01);
}
