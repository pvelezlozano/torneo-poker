// Sonidos sintetizados: no hay archivos de audio que descargar.
let ctx, salida, ruido, activo = true;

// Los navegadores sólo dejan sonar después de un toque. Devuelve si ya puede sonar.
export async function despertar() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  if (!ctx) {
    ctx = new AC();
    // Todo pasa por un compresor para que los golpes fuertes no truenen la bocina.
    salida = ctx.createDynamicsCompressor();
    salida.connect(ctx.destination);
    ruido = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') await Promise.race([ctx.resume().catch(() => {}), new Promise((ok) => setTimeout(ok, 350))]);
  return ctx.state === 'running';
}
export const alternar = () => (activo = !activo);

function soplo(cuando, dur, freq, q, vol) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = ruido; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, cuando); g.gain.exponentialRampToValueAtTime(0.0001, cuando + dur);
  s.connect(f).connect(g).connect(salida);
  s.start(cuando, Math.random() * 0.2, dur);
}
function nota(cuando, dur, freq, vol, tipo = 'sine') {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, cuando); g.gain.exponentialRampToValueAtTime(0.0001, cuando + dur);
  o.connect(g).connect(salida); o.start(cuando); o.stop(cuando + dur);
}
// Metales: dos sierras desafinadas por nota, con un filtro que se abre al atacar.
function metales(t, dur, notas, vol) {
  for (const n of notas) for (const d of [-7, 7]) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = n; o.detune.value = d;
    f.type = 'lowpass'; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(3400, t + 0.06); f.frequency.exponentialRampToValueAtTime(700, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03); g.gain.setValueAtTime(vol, t + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(salida); o.start(t); o.stop(t + dur);
  }
}
const bombo = (t, vol = 0.6) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.14); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45); o.connect(g).connect(salida); o.start(t); o.stop(t + 0.46); };
const platillo = (t, dur, vol) => { soplo(t, Math.min(dur, 0.29), 7000, 0.4, vol); soplo(t, Math.min(dur, 0.29), 4200, 0.6, vol * 0.6); };
const DO = 261.63, tono = (n) => DO * 2 ** (n / 12);
const ESCALA = [0, 2, 4, 5, 7, 9, 11, 12, 14]; // cada jugador entra un escalón más arriba
const S = {
  bienvenida: (t) => { // fanfarria
    [[0, 0.16, [0]], [0.17, 0.16, [0]], [0.34, 0.16, [0]], [0.51, 0.9, [0, 4, 7]]].forEach(([x, d, n]) => metales(t + x, d, n.map(tono), 0.07));
    bombo(t); bombo(t + 0.51); platillo(t + 0.51, 0.3, 0.35);
  },
  letra: (t, i) => { soplo(t, 0.09, 2600, 0.8, 0.3); metales(t + 0.05, 0.24, [tono([0, 4, 7, 12, 16][i])], 0.08); nota(t + 0.05, 0.4, tono([12, 16, 19, 24, 28][i]), 0.08, 'triangle'); },
  mano: (t) => { metales(t, 1.1, [0, 7, 12, 16].map(tono), 0.065); bombo(t); platillo(t, 0.3, 0.4); },
  jugador: (t, i) => {
    const b = ESCALA[i % ESCALA.length];
    bombo(t, 0.7); platillo(t, 0.3, 0.32);
    metales(t, 0.5, [b, b + 7, b + 12].map(tono), 0.06);
  },
  anfitrion: (t, i) => {
    const b = ESCALA[i % ESCALA.length];
    S.jugador(t, i);
    [0.16, 0.32, 0.48].forEach((x, k) => metales(t + x, k === 2 ? 0.6 : 0.15, [tono(b + [12, 16, 19][k])], 0.08));
  },
  vuelo: (t) => { for (let i = 0; i < 8; i++) soplo(t + i * 0.035, 0.08, 500 + i * 330, 1.4, 0.13); },
  aplausos: (t) => { for (let i = 0; i < 260; i++) { const x = Math.random() * 2.6; soplo(t + x, 0.025, 900 + Math.random() * 1600, 1.2, 0.2 * Math.min(1, x * 4) * (1 - x / 2.7)); } },
  carta: (t) => soplo(t, 0.09, 2600, 0.8, 0.35),
  ficha: (t) => { for (let i = 0; i < 3; i++) { const x = t + i * 0.045; soplo(x, 0.03, 5200, 6, 0.5); nota(x, 0.05, 3300 + Math.random() * 700, 0.045); } },
  toque: (t) => { for (const x of [0, 0.12]) { nota(t + x, 0.09, 130, 0.35); soplo(t + x, 0.03, 700, 1, 0.3); } },
  turno: (t) => { nota(t, 0.25, 659, 0.08); nota(t + 0.1, 0.35, 880, 0.08); },
  gana: (t) => [523, 659, 784, 1047].forEach((f, i) => nota(t + i * 0.09, 0.5, f, 0.09, 'triangle')),
  redoble: (t) => { for (let i = 0; i < 26; i++) soplo(t + i * 0.045, 0.05, 320 + i * 8, 1, 0.08 + i * 0.012); nota(t + 1.2, 0.6, 62, 0.4); soplo(t + 1.2, 0.5, 5200, 0.5, 0.25); },
  cohete: (t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(500, t); o.frequency.exponentialRampToValueAtTime(1500, t + 0.5); g.gain.setValueAtTime(0.018, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55); o.connect(g).connect(salida); o.start(t); o.stop(t + 0.56); },
  trueno: (t) => { nota(t, 0.35, 70, 0.3); soplo(t, 0.3, 420, 0.6, 0.45); for (let i = 0; i < 7; i++) soplo(t + 0.15 + Math.random() * 0.5, 0.02, 4500, 3, 0.18); },
  pierde: (t) => [392, 330, 262].forEach((f, i) => nota(t + i * 0.16, 0.45, f, 0.08, 'triangle')),
};
const ultimo = {};
export function suena(k, dato) {
  if (!activo || !ctx || ctx.state !== 'running') return;
  if (ctx.currentTime - (ultimo[k] ?? -1) < 0.06) return; // a 8x no se amontonan
  ultimo[k] = ctx.currentTime;
  S[k](ctx.currentTime + 0.01, dato);
}
