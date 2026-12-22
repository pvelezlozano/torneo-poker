// Juega un torneo completo al azar y guarda una foto de la mesa en cada momento importante.
import { Partida } from './motor.js?v=2';

export async function simular(n, recompras) {
  const fotos = [];
  let P, dichos = {}, buenas = null, mano = '';
  const foto = (tipo, peso, extra = {}) => fotos.push({
    tipo, peso, num: P.mano, ciegas: P.ciegas, boton: P.boton, mesa: [...P.mesa], dichos: { ...dichos }, buenas, mano,
    bote: P.js.reduce((t, p) => t + p.puesto - p.apuesta, 0),
    js: P.js.map((p) => ({ fichas: p.fichas, apuesta: p.apuesta, cartas: p.cartas, retirado: p.retirado, fuera: p.fuera, lugar: p.lugar })),
    ...extra,
  });
  P = new Partida({
    n, recompras,
    ganchos: {
      inicioMano() { dichos = {}; buenas = null; mano = ''; },
      repartir() { foto('repartir', 2); },
      accion(p, ac) {
        if (ac.tipo === 'retirar') { delete dichos[p.i]; return; }
        if (ac.resto) dichos[p.i] = ['All in', 'fuerte'];
        else if (ac.tipo === 'subir') dichos[p.i] = [ac.abre ? 'Apuesto' : 'Subo', 'bueno'];
        else return;
        foto('apuesta', 1.5);
      },
      juntar() { for (const i in dichos) if (dichos[i][0] !== 'All in') delete dichos[i]; },
      calle() { foto('calle', 2); },
      premio({ ganadores, pagos, final, mano: nombre, cinco }) {
        if (cinco) buenas = new Set([...(buenas || []), ...cinco.flat()]);
        mano = nombre || '';
        for (const i in dichos) if (!dichos[i][0].startsWith('Gana')) delete dichos[i];
        for (const [p] of pagos) dichos[p.i] = ['Gana', 'bueno'];
        if (final) foto('premio', 5, { bote: 0, ganadores: ganadores.map((p) => p.i) });
      },
      recompro(p) { dichos = { [p.i]: ['Recompra', 'bueno'] }; foto('recompra', 4, { bote: 0, quien: p.i }); },
      eliminado(p) { dichos = { [p.i]: [`Fuera en lugar ${p.lugar}`, 'fuerte'] }; foto('eliminado', 5, { bote: 0, quien: p.i }); },
    },
  });
  const g = await P.jugar();
  dichos = {}; buenas = null; mano = ''; P.mesa = [];
  P.js.forEach((p) => { p.cartas = []; p.apuesta = 0; p.puesto = 0; });
  foto('final', 1, { ganador: g.i });
  return { fotos, manos: P.mano, ganador: g.i };
}

// Área apilada: qué parte de las fichas tenía cada quien en cada foto.
export function historia(fotos, jugadores) {
  const W = 1000, H = 100, k = fotos.length - 1, n = jugadores.length;
  // Durante una mano se usa el resultado de la anterior, para que el bote no parezca pérdida.
  const puntos = [[0, fotos[0].js.map((p) => p.fichas + p.apuesta)]];
  fotos.forEach((f, i) => {
    if (['premio', 'recompra', 'eliminado', 'final'].includes(f.tipo)) puntos.push([i, f.js.map((p) => p.fichas)]);
  });
  const filas = puntos.map(([i, v]) => {
    const t = v.reduce((a, b) => a + b, 0); let s = 0;
    return [(i / k) * W, [0, ...v.map((x) => ((s += x) / t) * H)]];
  });
  let out = '';
  for (let j = 0; j < n; j++) {
    const a = filas.map(([x, y]) => `${x.toFixed(1)} ${y[j].toFixed(2)}`);
    const b = filas.map(([x, y]) => `${x.toFixed(1)} ${y[j + 1].toFixed(2)}`).reverse();
    out += `<path fill="${jugadores[j].color}" d="M${a.join('L')}L${b.join('L')}Z"/>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${out}</svg>`;
}
