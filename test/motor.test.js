import assert from 'node:assert/strict';
import { puntuar, nombrar, mejoresCinco, Partida, FICHAS, equidad } from '../js/motor.js';

const R = { T: 10, J: 11, Q: 12, K: 13, A: 14 };
const c = (t) => t.split(' ').map((x) => ({ r: R[x[0]] || +x[0], s: 'shdc'.indexOf(x[1]) }));
const n = (t) => nombrar(puntuar(c(t)));

// Nombres de manos
assert.equal(n('As Ks Qs Js Ts 2d 3c'), 'Flor imperial');
assert.equal(n('As 2s 3s 4s 5s Kd Kc'), 'Escalera de color al cinco');
assert.equal(n('9s 9h 9d 9c Ks Kd 2c'), 'Póker de nueves');
assert.equal(n('9s 9h 9d Kc Ks Kd 2c'), 'Full de reyes con nueves');
assert.equal(n('9s 9h 9d Qc Qs Kd Kc'), 'Full de nueves con reyes');
assert.equal(n('As 9s 7s 4s 2s Kd Kc'), 'Color al as');
assert.equal(n('As 2h 3d 4c 5s 9d Kc'), 'Escalera al cinco');
assert.equal(n('Ts Jh Qd Kc As 2d 2c'), 'Escalera al as');
assert.equal(n('7s 7h 7d Kc 2s 4d 9c'), 'Tercia de sietes');
assert.equal(n('7s 7h Kd Kc 2s 2d 9c'), 'Dos pares, reyes y sietes');
assert.equal(n('Ks Kh'), 'Par de reyes');
assert.equal(n('As 9h 7d 4c 2s Jd Kc'), 'Carta alta, as');

// Comparaciones y desempates
const gana = (a, b) => assert.ok(puntuar(c(a)) > puntuar(c(b)), `${a} > ${b}`);
gana('As Ah Kd 4c 2s', 'Ad Ac Qd Jc Ts');
gana('7s 7h Kd Kc As 2d 2c', '7d 7c Kd Kc Qs 2d 2c');
gana('6s 2h 3d 4c 5s', 'As 2h 3d 4c 5s');
gana('2s 4s 6s 8s Ts', 'As Kh Qd Jc Ts');
assert.equal(puntuar(c('As Kh Qd Jc 9s 3d 2c')), puntuar(c('Ad Kc Qd Jc 9s 4d 2c')));
// dos pares con un tercer par: el desempate es la carta más alta, no el resto
assert.equal(puntuar(c('Ks Kh 9d 9c 5s 5d Ac')), puntuar(c('Ks Kh 9d 9c 2s 3d Ac')));
assert.equal(mejoresCinco(c('As Ks Qs Js Ts 2d 3c')).length, 5);
const aa = equidad(c('As Ah'), [], 1, 4000);
assert.ok(aa > 0.82 && aa < 0.88, `AA contra una mano al azar: ${aa}`);
// Contra manos abiertas
const ak = equidad(c('As Ah'), [], [c('Kd Kc')], 4000);
assert.ok(ak > 0.79 && ak < 0.85, `AA contra KK: ${ak}`);
assert.equal(equidad(c('As Ah'), c('Ad 7c 7s 2h 3d'), [c('Kd Kc')], 50), 1);
assert.equal(equidad(c('2s 3h'), c('Ad Kd Qd Jd Td'), [c('4s 4c')], 50), 0.5);

// Botes laterales
{
  const p = new Partida({ n: 4 });
  [[1000, 0], [3000, 0], [3000, 0], [500, 1]].forEach(([m, r], i) => Object.assign(p.js[i], { puesto: m, retirado: !!r }));
  assert.deepEqual(p.botes().map((b) => [b.total, b.con.map((q) => q.i)]), [[3500, [0, 1, 2]], [4000, [1, 2]]]);
}

// Torneos completos: las fichas nunca aparecen ni desaparecen
function rngDe(s) { return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; }; }
const N = +process.env.N || 150;
let manos = 0, vistas = 0, conFlop = 0, max = 0;
const desde = +process.env.DESDE || 0;
for (let s = desde; s < desde + N; s++) {
  let recompras = 0;
  const rng = rngDe(s);
  const g = new Partida({
    n: 9, humano: 0, rng,
    ganchos: {
      // humano de prueba: juega al azar para cubrir jugadas raras
      preguntar: (p, l) => {
        const x = rng();
        assert.ok(l.pagar >= 0 && l.pagar <= p.fichas && l.minA <= l.maxA);
        if (l.puedeSubir && x < 0.3) return { tipo: 'subir', a: l.minA + Math.floor((rng() * (l.maxA - l.minA)) / 50) * 50 };
        return x < 0.6 && l.pagar ? { tipo: 'retirar' } : { tipo: 'pagar' };
      },
      recompra: () => true,
      recompro: () => { recompras++; },
      calle: (x) => { if (x.length === 3) conFlop++; },
      finMano: () => {
        vistas++;
        const total = g.js.reduce((t, p) => t + p.fichas, 0);
        assert.equal(total, (9 + recompras) * FICHAS);
        assert.ok(g.js.every((p) => p.fichas >= 0 && p.fichas % 50 === 0));
      },
    },
  });
  const w = await g.jugar();
  assert.equal(w.fichas, (9 + recompras) * FICHAS);
  assert.deepEqual(g.js.map((p) => p.lugar).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.ok(recompras <= 9);
  manos += g.mano; max = Math.max(max, g.mano);
}
console.log(`ok: ${N} torneos, ${(manos / N).toFixed(1)} manos en promedio (máximo ${max}), ${Math.round((conFlop / vistas) * 100)}% llegan al flop`);

// Simulación: termina siempre con un ganador que tiene todas las fichas
const { simular } = await import('../js/simulacion.js');
const ganadores = new Set(); let fotosTot = 0;
for (let i = 0; i < 40; i++) {
  const { fotos, ganador } = await simular(9, 1);
  const u = fotos.at(-1);
  assert.equal(u.tipo, 'final');
  assert.deepEqual(u.js.map((p, k) => (p.fichas > 0 ? k : -1)).filter((k) => k >= 0), [ganador]);
  assert.equal(fotos.filter((f) => f.tipo === 'eliminado').length, 8);
  assert.ok(fotos.every((f) => f.js.reduce((t, p) => t + p.fichas + p.apuesta, f.bote) % 5000 === 0), 'fichas completas en cada foto');
  ganadores.add(ganador); fotosTot += fotos.length;
}
assert.ok(ganadores.size > 4, 'los resultados varían');
console.log(`ok: simulaciones con ${ganadores.size} ganadores distintos, ${Math.round(fotosTot / 40)} fotos en promedio`);
