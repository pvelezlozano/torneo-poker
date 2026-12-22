// Motor de Texas Hold'em sin interfaz: evaluador, apuestas, botes laterales y bots.
// Carta: { r: 2..14, s: 0..3 } (0 espadas, 1 corazones, 2 diamantes, 3 tréboles)

export const FICHAS = 5000;
export const MANOS_POR_NIVEL = 5;
export const NIVELES = [
  [50, 100], [100, 200], [150, 300], [200, 400], [300, 600], [500, 1000],
  [800, 1600], [1200, 2400], [2000, 4000], [3000, 6000], [5000, 10000], [10000, 20000],
];
const UNIDAD = 50;

// ---------- Evaluador ----------
const cuenta = new Uint8Array(15);
const palos = new Uint8Array(4);

function cartaAltaDeEscalera(mask) {
  if (mask & (1 << 14)) mask |= 2; // el as también vale 1
  for (let h = 14; h >= 5; h--) {
    const m = 31 << (h - 4);
    if ((mask & m) === m) return h;
  }
  return 0;
}

// Devuelve un entero comparable. Acepta de 2 a 7 cartas.
export function puntuar(cartas) {
  cuenta.fill(0); palos.fill(0);
  let mask = 0;
  for (const c of cartas) { cuenta[c.r]++; palos[c.s]++; mask |= 1 << c.r; }
  const arma = (cat, ks) => {
    let v = cat;
    for (let i = 0; i < 5; i++) v = v * 15 + (ks[i] || 0);
    return v;
  };
  const flor = palos.findIndex((n) => n >= 5);
  if (flor >= 0) {
    let fm = 0; const rs = [];
    for (const c of cartas) if (c.s === flor) { fm |= 1 << c.r; rs.push(c.r); }
    const e = cartaAltaDeEscalera(fm);
    if (e) return arma(8, [e]);
    cuenta.flor = rs.sort((a, b) => b - a).slice(0, 5);
  }
  const cuatro = [], tres = [], dos = [], uno = [];
  for (let r = 14; r >= 2; r--) {
    if (cuenta[r] === 4) cuatro.push(r);
    else if (cuenta[r] === 3) tres.push(r);
    else if (cuenta[r] === 2) dos.push(r);
    else if (cuenta[r] === 1) uno.push(r);
  }
  const resto = (fuera, n) => {
    const out = [];
    for (let r = 14; r >= 2 && out.length < n; r--) if (cuenta[r] && !fuera.includes(r)) out.push(r);
    return out;
  };
  if (cuatro.length) return arma(7, [cuatro[0], ...resto([cuatro[0]], 1)]);
  if (tres.length && (tres.length > 1 || dos.length)) {
    return arma(6, [tres[0], Math.max(tres[1] || 0, dos[0] || 0)]);
  }
  if (flor >= 0) return arma(5, cuenta.flor);
  const esc = cartaAltaDeEscalera(mask);
  if (esc) return arma(4, [esc]);
  if (tres.length) return arma(3, [tres[0], ...resto([tres[0]], 2)]);
  if (dos.length > 1) return arma(2, [dos[0], dos[1], ...resto([dos[0], dos[1]], 1)]);
  if (dos.length) return arma(1, [dos[0], ...resto([dos[0]], 3)]);
  return arma(0, uno.slice(0, 5));
}

const PLURAL = { 14: 'ases', 13: 'reyes', 12: 'reinas', 11: 'jotas', 10: 'dieces', 9: 'nueves', 8: 'ochos', 7: 'sietes', 6: 'seises', 5: 'cincos', 4: 'cuatros', 3: 'treses', 2: 'doses' };
const AL = { 14: 'al as', 13: 'al rey', 12: 'a la reina', 11: 'a la jota', 10: 'al diez', 9: 'al nueve', 8: 'al ocho', 7: 'al siete', 6: 'al seis', 5: 'al cinco' };
const UNA = { 14: 'as', 13: 'rey', 12: 'reina', 11: 'jota', 10: 'diez', 9: 'nueve', 8: 'ocho', 7: 'siete', 6: 'seis', 5: 'cinco', 4: 'cuatro', 3: 'tres', 2: 'dos' };

export function nombrar(v) {
  const k = [];
  for (let i = 0; i < 5; i++) { k.unshift(v % 15); v = Math.floor(v / 15); }
  switch (v) {
    case 8: return k[0] === 14 ? 'Flor imperial' : `Escalera de color ${AL[k[0]]}`;
    case 7: return `Póker de ${PLURAL[k[0]]}`;
    case 6: return `Full de ${PLURAL[k[0]]} con ${PLURAL[k[1]]}`;
    case 5: return `Color ${AL[k[0]]}`;
    case 4: return `Escalera ${AL[k[0]]}`;
    case 3: return `Tercia de ${PLURAL[k[0]]}`;
    case 2: return `Dos pares, ${PLURAL[k[0]]} y ${PLURAL[k[1]]}`;
    case 1: return `Par de ${PLURAL[k[0]]}`;
    default: return `Carta alta, ${UNA[k[0]]}`;
  }
}

// Las cinco cartas que forman la mejor mano (para resaltarlas).
export function mejoresCinco(cartas) {
  if (cartas.length <= 5) return cartas;
  const meta = puntuar(cartas);
  const n = cartas.length;
  for (let m = 0; m < 1 << n; m++) {
    const sub = cartas.filter((_, i) => m & (1 << i));
    if (sub.length === 5 && puntuar(sub) === meta) return sub;
  }
  return cartas;
}

export function baraja() {
  const b = [];
  for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) b.push({ r, s });
  return b;
}

export function barajar(b, rng = Math.random) {
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

// Probabilidad de ganar contra `rivales`: un número (manos al azar) o una lista de manos ya abiertas.
// Un empate cuenta como la parte del bote que toca.
export function equidad(mano, mesa, rivales, n = 160, rng = Math.random) {
  const abiertas = Array.isArray(rivales) ? rivales : null;
  if (abiertas) rivales = abiertas.length;
  const vistas = new Set([...mano, ...mesa, ...(abiertas || []).flat()].map((c) => c.r * 4 + c.s));
  const resto = baraja().filter((c) => !vistas.has(c.r * 4 + c.s));
  const faltan = 5 - mesa.length;
  const pide = faltan + (abiertas ? 0 : rivales * 2);
  let gana = 0;
  for (let t = 0; t < n; t++) {
    for (let i = 0; i < pide; i++) {
      const j = i + Math.floor(rng() * (resto.length - i));
      [resto[i], resto[j]] = [resto[j], resto[i]];
    }
    const comun = mesa.concat(resto.slice(0, faltan));
    const yo = puntuar(mano.concat(comun));
    let empates = 1, pierdo = false;
    for (let o = 0; o < rivales && !pierdo; o++) {
      const k = faltan + o * 2;
      const el = puntuar(abiertas ? [...abiertas[o], ...comun] : [resto[k], resto[k + 1], ...comun]);
      if (el > yo) pierdo = true; else if (el === yo) empates++;
    }
    if (!pierdo) gana += 1 / empates;
  }
  return gana / n;
}

// ---------- Bots ----------
// El estilo se sortea en cada partida: no representa cómo juega nadie en la vida real.
export const ESTILOS = [
  { cautela: 0.05, agresion: 0.35, farol: 0.04 },
  { cautela: 0.0, agresion: 0.6, farol: 0.1 },
  { cautela: -0.06, agresion: 0.3, farol: 0.05 },
  { cautela: -0.02, agresion: 0.8, farol: 0.17 },
];

export function decidirBot(p, g, legal, rng = Math.random) {
  const e = p.estilo;
  const vivos = g.enMano().length - 1;
  const pre = g.mesa.length === 0;
  const dentro = g.enMano().filter((q) => q !== p && q.apuesta >= g.apuestaActual).length;
  const rivales = pre ? Math.max(1, Math.min(3, dentro + (g.subidas ? 0 : 1))) : Math.min(vivos, 4);
  let eq = equidad(p.cartas, g.mesa, rivales, 160, rng);
  eq -= Math.min(0.2, g.subidas * (pre ? 0.05 : 0.04));
  const bote = g.boteTotal();
  const base = 1 / (rivales + 1);
  const fuerte = eq / base;
  const a = (f) => {
    const crudo = g.apuestaActual + Math.max(g.minSubida, Math.round((bote * f) / UNIDAD) * UNIDAD);
    let to = Math.max(legal.minA, Math.min(legal.maxA, crudo));
    if (to > legal.maxA * 0.7) to = legal.maxA; // casi todo adentro: mejor el resto completo
    return { tipo: 'subir', a: to };
  };
  const tam = 0.45 + rng() * 0.5;
  if (legal.pagar === 0) {
    if (legal.puedeSubir) {
      if (fuerte > 1.45 && rng() < 0.35 + e.agresion * 0.6) return a(tam);
      if (!pre && rng() < e.farol) return a(0.5);
    }
    return { tipo: 'pagar' };
  }
  const precio = legal.pagar / (bote + legal.pagar);
  const riesgo = legal.pagar / (p.fichas + p.apuesta);
  const pide = precio + e.cautela + riesgo * 0.14;
  if (legal.puedeSubir && g.subidas < 4) {
    if (fuerte > 1.75 && eq > pide + 0.08 && rng() < 0.2 + e.agresion * 0.6) return a(tam);
    if (riesgo < 0.12 && rng() < e.farol * 0.5) return a(0.6);
  }
  // Con pocas ciegas ya no hay espacio para esperar.
  const corto = p.fichas < g.ciegas[1] * 6;
  if (corto && pre && legal.puedeSubir && eq > base * 1.2) return { tipo: 'subir', a: legal.maxA };
  return eq > pide - (corto ? 0.08 : 0) ? { tipo: 'pagar' } : { tipo: 'retirar' };
}

// ---------- Partida ----------
export class Partida {
  // ganchos: funciones async opcionales que la interfaz usa para animar y preguntar.
  constructor({ n, humano = -1, ganchos = {}, rng = Math.random, recompras = 1 }) {
    this.rng = rng;
    this.g = ganchos;
    this.js = Array.from({ length: n }, (_, i) => ({
      i, humano: i === humano, fichas: FICHAS, recompras, fuera: false, lugar: 0,
      cartas: [], apuesta: 0, puesto: 0, retirado: true, actuo: false,
      estilo: ESTILOS[Math.floor(rng() * ESTILOS.length)],
    }));
    this.boton = Math.floor(rng() * n);
    this.mano = 0; this.mesa = []; this.apuestaActual = 0; this.minSubida = 0; this.subidas = 0;
    this.ciegas = NIVELES[0];
  }
  async avisa(ev, ...x) { return this.g[ev] ? this.g[ev](...x) : undefined; }
  vivos() { return this.js.filter((p) => !p.fuera); }
  enMano() { return this.js.filter((p) => !p.fuera && !p.retirado); }
  boteTotal() { return this.js.reduce((t, p) => t + p.puesto, 0); }
  siguiente(i, ok) {
    const n = this.js.length;
    for (let k = 1; k <= n; k++) { const p = this.js[(i + k) % n]; if (ok(p)) return p; }
    return null;
  }
  pon(p, cant) {
    const c = Math.min(cant, p.fichas);
    p.fichas -= c; p.apuesta += c; p.puesto += c;
    return c;
  }

  async jugar() {
    while (this.vivos().length > 1) await this.jugarMano();
    const g = this.vivos()[0]; g.lugar = 1;
    await this.avisa('final', g);
    return g;
  }

  async jugarMano() {
    this.mano++;
    this.ciegas = NIVELES[Math.min(NIVELES.length - 1, Math.floor((this.mano - 1) / MANOS_POR_NIVEL))];
    const vivo = (p) => !p.fuera;
    for (const p of this.js) {
      Object.assign(p, { cartas: [], apuesta: 0, puesto: 0, retirado: p.fuera, actuo: false, inicio: p.fichas });
    }
    this.mesa = [];
    this.boton = this.siguiente(this.boton, vivo).i;
    const duelo = this.vivos().length === 2;
    const sb = duelo ? this.js[this.boton] : this.siguiente(this.boton, vivo);
    const bb = this.siguiente(sb.i, vivo);
    const mazo = barajar(baraja(), this.rng);
    await this.avisa('inicioMano');
    this.pon(sb, this.ciegas[0]); await this.avisa('ciega', sb);
    this.pon(bb, this.ciegas[1]); await this.avisa('ciega', bb);
    for (let v = 0; v < 2; v++) {
      let p = sb;
      do { p.cartas.push(mazo.pop()); p = this.siguiente(p.i, vivo); } while (p !== sb);
    }
    await this.avisa('repartir', sb);

    this.apuestaActual = this.ciegas[1];
    await this.ronda(bb.i);
    let abierto = false;
    for (const cuantas of [3, 1, 1]) {
      if (this.enMano().length === 1) break;
      if (!abierto && this.enMano().filter((p) => p.fichas > 0).length <= 1) {
        abierto = true;
        await this.avisa('abrir', this.enMano());
      }
      const nuevas = mazo.splice(-cuantas);
      this.mesa.push(...nuevas);
      await this.avisa('calle', nuevas);
      this.apuestaActual = 0;
      await this.ronda(this.boton);
    }
    await this.repartirBotes(abierto);
    await this.eliminar();
    await this.avisa('finMano');
  }

  // Ronda de apuestas; empieza a la izquierda de `desde`.
  async ronda(desde) {
    this.minSubida = this.ciegas[1];
    this.subidas = 0;
    for (const p of this.js) p.actuo = false;
    let i = desde;
    for (;;) {
      if (this.enMano().length === 1) break;
      const puede = (p) => !p.fuera && !p.retirado && p.fichas > 0;
      const activos = this.js.filter(puede);
      if (activos.length === 0) break;
      // Uno solo con fichas y nada que igualar: no hay contra quién apostar.
      if (activos.length === 1 && activos[0].apuesta >= Math.max(...this.enMano().map((p) => p.apuesta))) break;
      const p = this.siguiente(i, (q) => puede(q) && (!q.actuo || q.apuesta < this.apuestaActual));
      if (!p) break;
      const legal = this.legales(p);
      await this.avisa('turno', p);
      let ac = p.humano ? await this.avisa('preguntar', p, legal) : null;
      if (!ac) ac = decidirBot(p, this, legal, this.rng);
      this.aplicar(p, ac, legal);
      await this.avisa('accion', p, ac);
      i = p.i;
    }
    // Lo que nadie igualó regresa a su dueño.
    const ord = [...this.js].sort((a, b) => b.apuesta - a.apuesta);
    const sobra = ord[0].apuesta - ord[1].apuesta;
    if (sobra > 0) {
      ord[0].fichas += sobra; ord[0].apuesta -= sobra; ord[0].puesto -= sobra;
      await this.avisa('devolver', ord[0], sobra);
    }
    await this.avisa('juntar');
    for (const p of this.js) p.apuesta = 0;
  }

  legales(p) {
    const pagar = Math.min(Math.max(0, this.apuestaActual - p.apuesta), p.fichas);
    const maxA = p.apuesta + p.fichas;
    const conQuien = this.enMano().some((q) => q !== p && q.fichas > 0);
    const puedeSubir = !p.actuo && maxA > this.apuestaActual && conQuien;
    return { pagar, maxA, minA: Math.min(maxA, this.apuestaActual + this.minSubida), puedeSubir };
  }

  aplicar(p, ac, legal) {
    if (ac.tipo === 'subir' && !legal.puedeSubir) ac.tipo = 'pagar';
    if (ac.tipo === 'retirar') { p.retirado = true; p.actuo = true; return; }
    if (ac.tipo === 'pagar') {
      ac.cant = this.pon(p, legal.pagar);
    } else {
      const to = Math.max(legal.minA, Math.min(legal.maxA, ac.a));
      ac.abre = this.apuestaActual === 0;
      this.pon(p, to - p.apuesta);
      const inc = to - this.apuestaActual;
      if (inc >= this.minSubida) { // sólo una subida completa reabre la acción
        this.minSubida = inc;
        for (const q of this.js) if (q !== p) q.actuo = false;
      }
      this.apuestaActual = to; ac.a = to; this.subidas++;
    }
    ac.resto = p.fichas === 0 && (ac.tipo === 'subir' || ac.cant > 0);
    p.actuo = true;
  }

  botes() {
    const montos = [...new Set(this.enMano().map((p) => p.puesto))].sort((a, b) => a - b);
    const out = []; let prev = 0;
    for (const m of montos) {
      const total = this.js.reduce((t, p) => t + Math.max(0, Math.min(p.puesto, m) - prev), 0);
      if (total) out.push({ total, con: this.enMano().filter((p) => p.puesto >= m) });
      prev = m;
    }
    // Fichas de retirados por encima del último nivel.
    const extra = this.js.reduce((t, p) => t + Math.max(0, p.puesto - prev), 0);
    if (extra && out.length) out[out.length - 1].total += extra;
    return out;
  }

  async repartirBotes(abierto) {
    const quedan = this.enMano();
    if (quedan.length === 1) {
      const total = this.boteTotal();
      quedan[0].fichas += total;
      await this.avisa('premio', { ganadores: quedan, total, pagos: [[quedan[0], total]], final: true });
      return;
    }
    if (!abierto) await this.avisa('abrir', quedan);
    const pts = new Map(quedan.map((p) => [p, puntuar([...p.cartas, ...this.mesa])]));
    const botes = this.botes().reverse(); // primero los laterales
    for (const [k, b] of botes.entries()) {
      const max = Math.max(...b.con.map((p) => pts.get(p)));
      const n = this.js.length;
      const gan = b.con.filter((p) => pts.get(p) === max)
        .sort((x, y) => ((x.i - this.boton - 1 + n) % n) - ((y.i - this.boton - 1 + n) % n));
      const parte = Math.floor(b.total / gan.length / UNIDAD) * UNIDAD;
      const pagos = gan.map((p, i) => [p, parte + (i === 0 ? b.total - parte * gan.length : 0)]);
      for (const [p, c] of pagos) p.fichas += c;
      await this.avisa('premio', {
        ganadores: gan, total: b.total, pagos, lateral: k < botes.length - 1, final: k === botes.length - 1,
        mano: nombrar(max), cinco: gan.map((p) => mejoresCinco([...p.cartas, ...this.mesa])),
      });
    }
  }

  async eliminar() {
    // Si caen varios en la misma mano, queda mejor quien empezó con más fichas.
    const caen = this.vivos().filter((p) => p.fichas === 0).sort((a, b) => a.inicio - b.inicio);
    for (const p of caen) {
      if (p.recompras > 0) {
        const si = p.humano ? await this.avisa('recompra', p) : this.rng() < 0.85;
        if (si) { p.recompras--; p.fichas = FICHAS; await this.avisa('recompro', p); continue; }
      }
      p.lugar = this.vivos().length;
      p.fuera = true; p.retirado = true;
      await this.avisa('eliminado', p);
    }
  }
}
