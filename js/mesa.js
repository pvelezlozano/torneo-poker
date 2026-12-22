import { torneo, jugadores } from './torneo.js?v=3';
import { Partida, puntuar, nombrar, equidad, MANOS_POR_NIVEL } from './motor.js?v=3';
import { simular, historia } from './simulacion.js?v=3';
import { presentar } from './intro.js?v=3';
import { fuegos, apagar } from './fuegos.js?v=3';
import { despertar, alternar, suena } from './sonido.js?v=3';

const $ = (id) => document.getElementById(id);
const N = jugadores.length;
const num = (n) => n.toLocaleString('es-MX');
const pesos = (n) => '$' + num(n);
const al = (a) => a[Math.floor(Math.random() * a.length)];
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sala = $('sala'), mesaEl = $('mesa'), centro = $('centro'), comunes = $('comunes');
const lugaresEl = $('lugares'), capa = $('capa'), mando = $('mando');

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

// ---------- Cartas ----------
const LETRA = { 14: 'A', 13: 'K', 12: 'Q', 11: 'J' };
const PALO = ['espadas', 'corazones', 'diamantes', 'tréboles'];
const cara = (c, extra = '') => `<div class="cara${c.s === 1 || c.s === 2 ? ' r' : ''}"><span class="indice">${LETRA[c.r] || c.r}</span><svg class="palo" aria-hidden="true"><use href="#p${c.s}"/></svg>${extra}</div>`;
function carta(c, tapada = false) {
  const e = el('div', 'carta' + (tapada ? ' tapada' : ''), `<div class="dos-caras">${c ? cara(c) : ''}<div class="reverso"></div></div>`);
  e.carta = c;
  if (c && !tapada) { e.setAttribute('role', 'img'); e.setAttribute('aria-label', `${LETRA[c.r] || c.r} de ${PALO[c.s]}`); }
  return e;
}

// ---------- Invitación: las cinco cartas comunitarias ----------
const bolsa = torneo.entrada * N;
const invitacion = [
  { c: { r: 7, s: 0 }, dato: torneo.llegada, nota: 'Llegada', titulo: `Llega a las ${torneo.llegada}`,
    texto: [torneo.fecha, `Hay una hora para acomodarse: el torneo empieza a las ${torneo.inicio} en punto.`] },
  { c: { r: 8, s: 0 }, dato: torneo.inicio, nota: 'En punto', titulo: `El torneo empieza a las ${torneo.inicio}`,
    texto: [torneo.fecha, 'En punto. Es last man standing: se juega hasta que quede un solo jugador con fichas.'] },
  { c: { r: 5, s: 2 }, dato: pesos(torneo.entrada), nota: 'Entrada', titulo: `${pesos(torneo.entrada)} de entrada`,
    texto: [`Somos ${N} jugadores: la bolsa arranca en ${pesos(bolsa)}.`] },
  { c: { r: 14, s: 1 }, dato: 'Una', nota: 'Recompra', titulo: 'Una recompra',
    texto: [`Si te quedas sin fichas, puedes volver a entrar una vez. Si todos recompran por ${pesos(torneo.entrada)}, la bolsa llega a ${pesos(bolsa * 2)}.`] },
  { c: { r: 13, s: 3 }, dato: 'Casa de Héctor', nota: 'Ver mapa', largo: true, titulo: 'En casa de Héctor',
    texto: ['Cerrada Líbano, en Viñedos.'], mapa: true },
];

function abrirFicha(html) { $('ficha-c').innerHTML = html; $('ficha').showModal(); }
function ponerInvitacion() {
  comunes.replaceChildren(...invitacion.map((x) => {
    const b = el('button', 'carta invita tapada',
      `<div class="dos-caras">${cara(x.c, `<div class="dato${x.largo ? ' largo' : ''}">${x.dato}${x.nota ? `<small>${x.nota}</small>` : ''}</div>`)}<div class="reverso"></div></div>`);
    b.type = 'button';
    b.setAttribute('aria-label', x.titulo);
    b.onclick = () => abrirFicha(`<h2 id="ficha-t">${x.titulo}</h2>${x.texto.filter(Boolean).map((t) => `<p>${t}</p>`).join('')}${x.mapa ? `<a class="boton oro" href="${torneo.mapa}" target="_blank" rel="noopener">Abrir en Google Maps</a>` : ''}`);
    return b;
  }));
}

const EJEMPLOS = [
  ['Flor imperial', 'As Ks Qs Js Ts', 5], ['Escalera de color', '9h 8h 7h 6h 5h', 5], ['Póker', 'Qs Qh Qd Qc 4s', 4],
  ['Full', 'Ks Kh Kd 9c 9s', 5], ['Color', 'Ad Jd 8d 6d 2d', 5], ['Escalera', '8s 7h 6d 5c 4s', 5],
  ['Tercia', '7s 7h 7d Kc 2s', 3], ['Dos pares', 'Js Jh 5d 5c As', 4], ['Par', 'Ts Th Ad 6c 3s', 2], ['Carta alta', 'Ah Js 8d 5c 2s', 1],
];
function verManos() {
  const R = { T: 10, J: 11, Q: 12, K: 13, A: 14 };
  abrirFicha('<h2 id="ficha-t">Qué le gana a qué</h2><p>De la más fuerte a la más débil.</p><ol class="manos"></ol>');
  $('ficha-c').querySelector('ol').append(...EJEMPLOS.map(([n, t, k]) => {
    const li = el('li', '', n), s = el('span');
    s.append(...t.split(' ').map((x, i) => {
      const c = carta({ r: R[x[0]] || +x[0], s: 'shdc'.indexOf(x[1]) });
      if (i >= k) c.classList.add('extra');
      return c;
    }));
    li.append(s); return li;
  }));
}

// ---------- Lugares ----------
const lugares = jugadores.map((j, i) => {
  const b = el('button', 'lugar', `<div class="mano"></div><div class="disco"><i>${j.foto ? '' : j.nombre[0] + j.apellido[0]}</i></div><div class="placa"><b></b><span></span></div>`);
  b.type = 'button';
  b.style.setProperty('--color', j.color);
  if (j.foto) b.querySelector('i').style.backgroundImage = `url("${j.foto}")`;
  b.onclick = () => sentarse(i);
  lugaresEl.append(b);
  const ap = el('div', 'apuesta', '<i class="fichita"></i><span></span>');
  ap.style.setProperty('--color', j.color); ap.hidden = true;
  lugaresEl.append(ap);
  return { b, ap, mano: b.querySelector('.mano'), nombre: b.querySelector('b'), abajo: b.querySelector('.placa span'), x: 0, y: 0 };
});

// Punto sobre la orilla de la mesa a una distancia s del centro de abajo, en sentido del reloj.
function orilla(W, H, s) {
  const { PI, sin, cos } = Math;
  if (W >= H) {
    const r = H / 2, a = (W - H) / 2, L = 4 * a + 2 * PI * r;
    s = ((s % L) + L) % L;
    if (s < a) return [-s, r, 0, 1];
    if ((s -= a) < PI * r) return [-a - r * sin(s / r), r * cos(s / r), -sin(s / r), cos(s / r)];
    if ((s -= PI * r) < 2 * a) return [-a + s, -r, 0, -1];
    if ((s -= 2 * a) < PI * r) return [a + r * sin(s / r), -r * cos(s / r), sin(s / r), -cos(s / r)];
    return [a - (s - PI * r), r, 0, 1];
  }
  const r = W / 2, b = (H - W) / 2, L = 4 * b + 2 * PI * r, q = (PI * r) / 2;
  s = ((s % L) + L) % L;
  if (s < q) return [-r * sin(s / r), b + r * cos(s / r), -sin(s / r), cos(s / r)];
  if ((s -= q) < 2 * b) return [-r, b - s, -1, 0];
  if ((s -= 2 * b) < 2 * q) return [-r * cos(s / r), -b - r * sin(s / r), -cos(s / r), -sin(s / r)];
  if ((s -= 2 * q) < 2 * b) return [r, -b + s, 1, 0];
  s -= 2 * b;
  return [r * cos(s / r), b + r * sin(s / r), cos(s / r), sin(s / r)];
}

const limite = (x, a, b) => Math.max(a, Math.min(b, x));
let geo = null, giro = 2, cuadro = 0; // giro: qué jugador queda abajo (Héctor al abrir)

function medir() {
  const w = sala.clientWidth, h = sala.clientHeight, jugando = document.body.classList.contains('juego');
  const alta = w < h;
  let u, W, H;
  const arriba = jugando ? 58 : 38, abajo = 70;
  if (alta) {
    u = limite(Math.min(w / 390, h / 520), 0.78, 1.35);
    W = Math.min(w - 88 * u, 520);
    H = Math.min(h - (arriba + abajo) * u, W * 2);
  } else {
    u = limite(Math.min(h / 560, w / 900), 0.56, 1.3);
    H = h - (arriba + abajo) * u;
    W = Math.min(w - 130 * u, H * 2.5);
    H = Math.min(H, W / 1.7);
  }
  // En pantallas bajitas la invitación suelta primero los letreros secundarios.
  const corta = alta && h < 525, muyCorta = alta && h < 450;
  document.body.classList.toggle('corta', corta);
  document.body.classList.toggle('muy-corta', muyCorta);
  const sobra = h - H - (arriba + abajo) * u;
  const bw = jugando
    ? (alta ? Math.min((W - 108 * u) / 5.4, 62 * u) : Math.min(84 * u, H * 0.2))
    : (alta ? Math.min((W - 104 * u) / 3.2, (H - (corta ? 200 : 212) * u) / 2.95) : Math.min((W - 300 * u) / 5.4, (H - 210 * u) / 1.5, 140 * u));
  return { u, W, H, cx: w / 2, cy: arriba * u + sobra / 2 + H / 2, bw, alta };
}

function pintar(g, gi) {
  document.documentElement.style.setProperty('--u', g.u.toFixed(4));
  document.documentElement.style.setProperty('--bw', g.bw.toFixed(2) + 'px');
  mesaEl.style.width = g.W + 'px'; mesaEl.style.height = g.H + 'px';
  mesaEl.style.transform = `translate(${g.cx - g.W / 2}px, ${g.cy - g.H / 2}px)`;
  const jugando = document.body.classList.contains('juego');
  centro.style.left = g.cx + 'px';
  centro.style.top = g.cy - (jugando ? (g.alta ? g.H * 0.1 : g.H * 0.07) : g.alta ? -g.H * 0.045 : -10 * g.u) + 'px';
  comunes.style.width = jugando || !g.alta ? 'max-content' : g.bw * 3.3 + 'px';
  const m = 12 * g.u, W = g.W - m, H = g.H - m;
  const L = 2 * Math.abs(W - H) + Math.PI * Math.min(W, H);
  lugares.forEach((l, i) => {
    const [x, y, nx, ny] = orilla(W, H, ((i - gi) * L) / N);
    l.x = g.cx + x; l.y = g.cy + y;
    l.b.style.transform = `translate(${l.x}px, ${l.y}px)`;
    // Las apuestas van hacia adentro; más lejos donde estorban placa o cartas.
    const d = (62 + (ny < 0 ? -ny * 22 : ny * 8) + (i === yo ? 58 : 0) + (yo < 0 && ny > 0.2 ? 36 : 0)) * g.u;
    l.ax = l.x - nx * d; l.ay = l.y - ny * d;
    // En vertical, las cartas propias ocupan el espacio de los vecinos: su apuesta sube.
    const vecino = yo >= 0 && [1, N - 1].includes((i - yo + N) % N);
    if (g.alta && vecino) { l.ax = l.x - nx * 40 * g.u; l.ay = l.y - 66 * g.u; }
    l.ap.style.transform = `translate(${l.ax}px, ${l.ay}px)`;
  });
  const p = (g.alta ? 26 : 54) * g.u, sv = $('impreso');
  sv.innerHTML = `<rect x="${p}" y="${p}" width="${Math.max(0, g.W - 48 * g.u - 2 * p)}" height="${Math.max(0, g.H - 48 * g.u - 2 * p)}" rx="${g.W + g.H}"/>`;
}

function acomodar(giroNuevo = giro, ms = 0) {
  cancelAnimationFrame(cuadro);
  const a = geo, b = medir(), g0 = giro;
  let dg = giroNuevo - g0; // por el camino corto
  if (dg > N / 2) dg -= N; if (dg < -N / 2) dg += N;
  giro = giroNuevo; geo = b;
  if (!a || !ms || quieto || document.hidden) { pintar(b, giroNuevo); return Promise.resolve(); }
  return new Promise((ok) => {
    const t0 = performance.now();
    // Respaldo: si el navegador pausa los cuadros, la partida no se queda esperando.
    const fin = setTimeout(() => { cancelAnimationFrame(cuadro); pintar(b, giroNuevo); ok(); }, ms + 400);
    const paso = (t) => {
      const k = limite((t - t0) / ms, 0, 1), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      const m = { alta: b.alta };
      for (const c of ['u', 'W', 'H', 'cx', 'cy', 'bw']) m[c] = a[c] + (b[c] - a[c]) * e;
      pintar(m, g0 + dg * e);
      if (k < 1) cuadro = requestAnimationFrame(paso); else { clearTimeout(fin); ok(); }
    };
    cuadro = requestAnimationFrame(paso);
  });
}

// ---------- Tiempo ----------
let turnoDe = { viva: false }; // la partida en curso; al salir se marca muerta
let yo = -1, ritmo = 1, P = null;

function pausa(ms) {
  const t = turnoDe;
  return new Promise((ok, no) => {
    const id = setTimeout(() => { t.cortes.delete(no); ok(); }, ms / ritmo);
    t.cortes.add(no); t.relojes.add(id);
  });
}
function terminar() {
  if (!turnoDe.viva) return;
  turnoDe.viva = false;
  turnoDe.relojes.forEach(clearTimeout);
  turnoDe.cortes.forEach((no) => no('salir'));
}

// ---------- Animaciones ----------
const dur = (ms) => (quieto ? 1 : ms / ritmo);
function volar(desde, hasta, color, cuantas = 3) {
  suena('ficha');
  for (let i = 0; i < cuantas; i++) {
    const f = el('i', 'fichita');
    f.style.setProperty('--color', color);
    capa.append(f);
    const q = 10 * geo.u, d = () => (Math.random() - 0.5) * 16;
    const a = f.animate([
      { transform: `translate(${desde[0] - q}px, ${desde[1] - q}px)` },
      { transform: `translate(${hasta[0] - q + d()}px, ${hasta[1] - q + d()}px) rotate(200deg)` },
    ], { duration: dur(380), delay: dur(i * 45), easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'both' });
    a.onfinish = a.oncancel = () => f.remove();
  }
}
function caer(e, dx, dy, espera = 0) {
  e.animate([
    { transform: `translate(${dx}px, ${dy}px) rotate(160deg) scale(.7)`, opacity: 0 },
    { opacity: 1, offset: 0.25 }, { transform: 'none', opacity: 1 },
  ], { duration: dur(340), delay: dur(espera), easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
}
const puntoBote = () => {
  const r = $('bote').getBoundingClientRect(), s = sala.getBoundingClientRect();
  return [r.left + r.width / 2 - s.left, r.top + r.height / 2 - s.top];
};
const festejar = (i) => fuegos(sala, lugares[i].x, lugares[i].y, [jugadores[i].color, '#f5b83d', '#ff5a5f', '#5ad1ff', '#8dff9a', '#ff9ff3', '#ffffff']);

function decir(i, texto, cls = '') {
  callar(i);
  if (!texto) return;
  lugares[i].b.append(el('div', 'dicho ' + cls, texto));
}
const callar = (i) => lugares[i].b.querySelector('.dicho')?.remove();
const callarTodos = () => lugares.forEach((_, i) => callar(i));

// ---------- Pantallas ----------
function placas() {
  lugares.forEach((l, i) => {
    const j = jugadores[i];
    if (!P) {
      l.nombre.textContent = j.nombre; l.abajo.textContent = j.apellido;
      l.b.setAttribute('aria-label', `Jugar como ${j.nombre} ${j.apellido}`);
      return;
    }
    const p = P.js[i];
    l.nombre.textContent = j.corto;
    l.abajo.textContent = p.fuera ? `Lugar ${p.lugar}` : p.fichas ? num(p.fichas) : 'All in';
    l.b.classList.toggle('fuera', p.fuera);
    l.b.classList.toggle('retirado', p.retirado && !p.fuera);
    l.b.setAttribute('aria-label', `${j.nombre} ${j.apellido}, ${l.abajo.textContent}`);
    l.ap.hidden = !p.apuesta;
    if (p.apuesta) l.ap.lastChild.textContent = num(p.apuesta);
  });
  if (P) {
    const nivel = MANOS_POR_NIVEL - ((P.mano - 1) % MANOS_POR_NIVEL);
    $('marcador').innerHTML = `Ciegas <b>${num(P.ciegas[0])} / ${num(P.ciegas[1])}</b><br>Quedan ${P.vivos().length}<span class="l">. ${nivel === 1 ? 'Suben en la próxima mano' : `Suben en ${nivel} manos`}</span>`;
  }
}
function bote() {
  const enMesa = P.js.reduce((t, p) => t + p.apuesta, 0), t = P.boteTotal() - enMesa;
  $('bote').textContent = t ? `Bote ${num(t)}` : '';
}
function miMano() {
  const p = P?.js[yo];
  $('mi-mano').textContent = p && p.cartas.length && !p.retirado ? nombrar(puntuar([...p.cartas, ...P.mesa])) : '';
}
// Tu probabilidad de ganar la mano, con lo que se ve en la mesa.
let abiertas = false, claveProb = '';
function probabilidad() {
  const p = P?.js[yo], e = $('prob');
  if (!p || !p.cartas.length || p.retirado) { claveProb = ''; e.textContent = ''; return; }
  const rivales = P.enMano().filter((q) => q !== p);
  if (!rivales.length) { claveProb = ''; e.textContent = ''; return; }
  // Sólo se recalcula si algo cambió: así el número no brinca solo.
  const clave = [P.mano, P.mesa.length, rivales.map((q) => q.i), abiertas].join('|');
  if (clave === claveProb) return;
  claveProb = clave;
  const x = equidad(p.cartas, P.mesa, abiertas ? rivales.map((q) => q.cartas) : rivales.length, 5000) * 100;
  e.textContent = `${x > 0 && x < 1 ? 'Menos de 1' : x > 99 && x < 100 ? 'Más de 99' : Math.round(x)}% de ganar`;
}
function mensaje(html, ...botones) { mando.replaceChildren(...(html ? [el('p', '', html)] : []), ...botones); }
function boton(texto, cls, fn) {
  const b = el('button', 'boton ' + cls, texto);
  b.type = 'button'; b.onclick = fn; return b;
}

function limpiarMesa() {
  apagar();
  for (const l of lugares) {
    l.mano.replaceChildren();
    l.b.classList.remove('abierta', 'turno', 'retirado', 'fuera');
    l.b.querySelector('.boton-d')?.remove();
    l.ap.hidden = true;
  }
  callarTodos();
  comunes.replaceChildren();
}

async function invitar(primera) {
  terminar(); P = null; yo = -1; ritmo = 1;
  document.body.classList.remove('juego');
  limpiarMesa(); capa.replaceChildren();
  for (const id of ['bote', 'mi-mano', 'marcador', 'prob']) $(id).hidden = true;
  mando.hidden = true; mando.classList.remove('sim'); for (const e of document.querySelectorAll('.solo-invita')) e.hidden = false;
  lugares.forEach((l) => { l.b.classList.remove('yo'); l.b.disabled = false; });
  placas(); ponerInvitacion();
  acomodar(2, primera ? 0 : 700);
  const cs = [...comunes.children];
  if (quieto) { cs.forEach((c) => c.classList.remove('tapada')); return; }
  const base = primera ? 900 : 300;
  cs.forEach((c, i) => {
    caer(c, 0, -geo.H * 0.6, base + i * 130);
    // flop, turn y river
    setTimeout(() => c.classList.remove('tapada'), base + 700 + (i < 3 ? i * 90 : (i - 1) * 420));
  });
}

function empezar() {
  despertar();
  terminar();
  turnoDe = { viva: true, cortes: new Set(), relojes: new Set() };
  for (const e of document.querySelectorAll('.solo-invita')) e.hidden = true;
}

async function sentarse(i) {
  if (P) return;
  empezar();
  const mia = turnoDe;
  yo = i; ritmo = 1;
  P = new Partida({ n: N, humano: i, ganchos, recompras: torneo.recompras });
  document.body.classList.add('juego');
  limpiarMesa(); capa.replaceChildren();
  for (const id of ['bote', 'mi-mano', 'marcador']) { $(id).hidden = false; $(id).textContent = ''; }
  mando.hidden = false; mando.classList.remove('sim');
  $('prob').hidden = false; $('prob').textContent = '';
  lugares.forEach((l, k) => { l.b.classList.toggle('yo', k === i); l.b.disabled = true; });
  mensaje(`${jugadores[i].nombre}, todos empiezan con ${num(P.js[0].fichas)} fichas y una recompra.`);
  placas();
  try {
    await acomodar(i, 1000);
    if (!mia.viva) return;
    await pausa(700);
    await P.jugar();
  } catch (e) { if (e !== 'salir') throw e; }
}

// ---------- Lo que pasa en la partida ----------
const FRASES = {
  resto: ['All in', 'Va mi resto', 'Todo adentro'],
  retirar: ['No voy', 'Me voy'],
};

function preguntar(p, legal) {
  suena('turno');
  const t = turnoDe;
  return new Promise((ok, no) => {
    t.cortes.add(no);
    const listo = (ac) => { t.cortes.delete(no); mensaje(''); ok(ac); };
    const acciones = el('div', 'acciones');
    if (legal.pagar) acciones.append(boton('No voy', 'rojo', () => listo({ tipo: 'retirar' })));
    const todoPagar = legal.pagar && legal.pagar === p.fichas;
    acciones.append(boton(legal.pagar ? (todoPagar ? `All in ${num(legal.pagar)}` : `Pago ${num(legal.pagar)}`) : 'Paso', legal.puedeSubir ? '' : 'oro', () => listo({ tipo: 'pagar' })));
    mando.replaceChildren();
    if (legal.puedeSubir) {
      const subir = boton('', 'oro', () => listo({ tipo: 'subir', a: valor }));
      const r = Object.assign(el('input'), { type: 'range', min: legal.minA, max: legal.maxA, step: 50 });
      r.setAttribute('aria-label', 'Cuánto subir');
      let valor = legal.minA;
      const poner = (v) => {
        valor = limite(Math.round(v / 50) * 50, legal.minA, legal.maxA);
        r.value = valor;
        subir.textContent = valor === legal.maxA ? `All in ${num(valor)}` : `${P.apuestaActual ? 'Subo a' : 'Apuesto'} ${num(valor)}`;
      };
      r.oninput = () => poner(+r.value);
      const enBote = (f) => P.apuestaActual + (P.boteTotal() + legal.pagar) * f;
      const caja = el('div', 'subida');
      if (legal.maxA > legal.minA) {
        caja.append(r, boton('½ bote', '', () => poner(enBote(0.5))), boton('Bote', '', () => poner(enBote(1))), boton('Todo', '', () => poner(legal.maxA)));
        mando.append(caja);
      }
      poner(legal.minA);
      acciones.append(subir);
    }
    mando.append(acciones);
  });
}

const espera = () => {
  const p = P.js[yo];
  if (p.fuera) return;
  if (p.retirado) mensaje('Te saliste de esta mano. El resto va más rápido.');
  else mensaje('');
};

const ganchos = {
  async inicioMano() {
    limpiarMesa();
    abiertas = false; probabilidad();
    ritmo = P.js[yo].fuera ? 5 : 1;
    placas(); bote(); miMano(); if (!P.js[yo].fuera) mensaje('');
    lugares[P.boton].b.append(el('span', 'boton-d', 'D'));
    await pausa(300);
  },
  async ciega(p) {
    volar([lugares[p.i].x, lugares[p.i].y], [lugares[p.i].ax, lugares[p.i].ay], jugadores[p.i].color, 2);
    placas(); await pausa(260);
  },
  async repartir(sb) {
    for (let v = 0; v < 2; v++) {
      for (let k = 0; k < N; k++) {
        const p = P.js[(sb.i + k) % N];
        if (p.fuera) continue;
        const l = lugares[p.i], c = carta(p.cartas[v], true);
        l.mano.append(c);
        caer(c, geo.cx - l.x, geo.cy - l.y);
        suena('carta');
        await pausa(70);
      }
    }
    await pausa(280);
    if (!P.js[yo].fuera) [...lugares[yo].mano.children].forEach((c) => c.classList.remove('tapada'));
    miMano(); probabilidad();
    await pausa(350);
  },
  async turno(p) {
    lugares.forEach((l, i) => l.b.classList.toggle('turno', i === p.i));
    callar(p.i);
    if (!p.humano) await pausa(380 + Math.random() * 420);
  },
  preguntar,
  async accion(p, ac) {
    const l = lugares[p.i];
    l.b.classList.remove('turno');
    if (ac.tipo === 'retirar') {
      suena('carta');
      decir(p.i, al(FRASES.retirar));
      if (p.humano) { ritmo = 3; [...l.mano.children].forEach((c) => c.classList.add('pierde')); miMano(); }
      else {
        for (const c of [...l.mano.children]) {
          c.animate([{}, { transform: `translate(${(geo.cx - l.x) * 0.6}px, ${(geo.cy - l.y) * 0.6}px) rotate(120deg)`, opacity: 0 }], { duration: dur(300), easing: 'ease-in', fill: 'forwards' }).onfinish = () => c.remove();
        }
      }
    } else if (ac.tipo === 'pagar' && !ac.cant) {
      suena('toque'); decir(p.i, 'Paso');
    } else {
      volar([l.x, l.y], [l.ax, l.ay], jugadores[p.i].color, ac.tipo === 'subir' ? 5 : 3);
      if (ac.resto) decir(p.i, al(FRASES.resto), 'fuerte');
      else decir(p.i, ac.tipo === 'pagar' ? 'Pago' : `${ac.abre ? 'Apuesto' : 'Subo a'} ${num(ac.a)}`, ac.tipo === 'subir' ? 'bueno' : '');
    }
    placas(); probabilidad();
    if (p.humano) espera();
    await pausa(ac.resto ? 700 : 260);
  },
  async devolver(p) { placas(); },
  async juntar() {
    await pausa(350);
    const con = P.js.filter((p) => p.apuesta);
    for (const p of con) volar([lugares[p.i].ax, lugares[p.i].ay], puntoBote(), jugadores[p.i].color, 2);
    lugares.forEach((l) => { l.ap.hidden = true; });
    if (con.length) await pausa(420);
    $('bote').textContent = P.boteTotal() ? `Bote ${num(P.boteTotal())}` : '';
    P.js.forEach((p) => { if (p.fichas || p.retirado) callar(p.i); });
  },
  async calle(nuevas) {
    for (const c of nuevas) {
      const e = carta(c, true);
      comunes.append(e);
      caer(e, 0, -geo.H * 0.4);
      suena('carta');
      await pausa(130);
    }
    await pausa(220);
    [...comunes.children].forEach((e) => e.classList.remove('tapada'));
    miMano(); probabilidad();
    await pausa(650);
  },
  async abrir(ps) {
    callarTodos();
    for (const p of ps) {
      lugares[p.i].b.classList.add('abierta');
      [...lugares[p.i].mano.children].forEach((c) => c.classList.remove('tapada'));
    }
    abiertas = true;
    if (P.mesa.length < 5) probabilidad();
    suena('carta');
    await pausa(900);
  },
  async premio({ ganadores, total, pagos, lateral, mano, cinco }) {
    callarTodos();
    if (cinco) {
      const buenas = new Set(cinco.flat());
      for (const e of [...comunes.children]) { e.classList.toggle('gana', buenas.has(e.carta)); e.classList.toggle('pierde', !buenas.has(e.carta)); }
      for (const p of P.enMano()) for (const e of lugares[p.i].mano.children) {
        e.classList.toggle('gana', ganadores.includes(p) && buenas.has(e.carta));
        e.classList.toggle('pierde', !ganadores.includes(p));
      }
    }
    for (const [p, c] of pagos) {
      volar(puntoBote(), [lugares[p.i].x, lugares[p.i].y], jugadores[p.i].color, 6);
      decir(p.i, `${pagos.length > 1 ? 'Parten' : 'Gana'} ${num(c)}`, 'bueno');
    }
    const quien = ganadores.map((p) => jugadores[p.i].corto).join(' y ');
    const txt = `${quien} ${ganadores.length > 1 ? 'parten' : 'gana'} ${num(total)}${lateral ? ' del bote lateral' : ''}${mano ? `. ${mano}` : ''}`;
    $('mi-mano').textContent = mano || ''; $('prob').textContent = '';
    $('voz').textContent = txt;
    if (ganadores.some((p) => p.humano)) suena('gana');
    $('bote').textContent = '';
    placas();
    if (!P.js[yo].fuera) mensaje(txt + '.');
    // El desenlace se ve con calma aunque el resto vaya rápido.
    const r = ritmo; ritmo = Math.min(ritmo, 2.5);
    await pausa(mano ? 2600 : 1300);
    ritmo = r;
  },
  recompra(p) {
    suena('pierde');
    const t = turnoDe;
    return new Promise((ok, no) => {
      t.cortes.add(no);
      const listo = (v) => { t.cortes.delete(no); ok(v); };
      mensaje('Te quedaste sin fichas. Te queda una recompra.', boton('Recomprar', 'oro', () => listo(true)), boton('Ya no', '', () => listo(false)));
    });
  },
  async recompro(p) { volar([geo.cx, geo.cy], [lugares[p.i].x, lugares[p.i].y], jugadores[p.i].color, 6); decir(p.i, 'Recompro', 'bueno'); placas(); await pausa(800); },
  async eliminado(p) {
    placas();
    decir(p.i, `Fuera en lugar ${p.lugar}`, 'fuerte');
    if (p.humano) {
      suena('pierde');
      const quedan = P.vivos().length;
      if (quedan > 1) {
        mensaje(`Quedaste en lugar ${p.lugar} de ${N}. Quédate a ver quién gana.`, boton('Jugar otra', 'oro', otra), boton('Salir', '', () => invitar()));
      }
    }
    await pausa(1000);
  },
  async finMano() { await pausa(250); },
  async final(p) {
    limpiarMesa(); placas(); bote();
    const soy = p.humano, j = jugadores[p.i];
    $('mi-mano').textContent = '';
    comunes.replaceChildren(el('div', 'campeon', `<h2>${soy ? 'Ganaste' : `Ganó <br>${j.corto}`}</h2><p>Last man standing, en ${P.mano} manos.</p>`));
    lugares[p.i].b.classList.add('turno');
    $('bote').textContent = '';
    suena('gana');
    festejar(p.i);
    $('voz').textContent = soy ? 'Ganaste el torneo' : `Ganó ${j.corto}`;
    mensaje(soy ? 'Eres el último en pie. Ahora falta en la mesa de verdad.' : `Quedaste en lugar ${P.js[yo].lugar} de ${N}.`, boton('Jugar otra', 'oro', otra), boton('Ver la invitación', '', () => invitar()));
  },
};
function otra() { const i = yo; terminar(); P = null; sentarse(i); }

// ---------- Simulación con timelapse ----------
const SEGUNDOS = 50; // lo que dura el timelapse completo a 1x
const VELOCIDADES = [1, 2, 4, 8];
let velocidad = 1; // se conserva al simular otra
async function verSimulacion() {
  empezar();
  const mia = turnoDe;
  yo = -1; ritmo = 1;
  $('prob').hidden = true;
  const { fotos, manos } = await simular(N, torneo.recompras);
  if (!mia.viva) return;
  document.body.classList.add('juego');
  limpiarMesa(); capa.replaceChildren();
  for (const id of ['bote', 'mi-mano', 'marcador']) { $(id).hidden = false; $(id).textContent = ''; }
  lugares.forEach((l) => { l.b.classList.remove('yo'); l.b.disabled = true; });

  // Barra: la historia de las fichas, con un control deslizante encima.
  const tira = el('div', 'tira', historia(fotos, jugadores) + '<i class="aguja"></i>');
  const barra = Object.assign(el('input'), { type: 'range', min: 0, max: fotos.length - 1, step: 1, value: 0 });
  barra.setAttribute('aria-label', 'Momento del torneo');
  tira.append(barra);
  const jugar = boton('Pausar', '', () => { if (k >= fotos.length - 1) k = 0; corre(!corriendo); });
  mando.classList.add('sim'); mando.hidden = false;
  const rapido = boton('', 'veloz', () => { velocidad = VELOCIDADES[(VELOCIDADES.indexOf(velocidad) + 1) % VELOCIDADES.length]; rotular(); if (corriendo) { clearTimeout(reloj); sigue(); } });
  const rotular = () => { rapido.textContent = `${velocidad}x`; rapido.setAttribute('aria-label', `Velocidad ${velocidad}x`); };
  rotular();
  mando.replaceChildren(jugar, rapido, tira, boton('Simular otra', 'oro', () => { P = null; verSimulacion(); }));

  const total = fotos.reduce((t, f) => t + f.peso, 0);
  let k = 0, corriendo = false, reloj = 0;
  const poner = (i) => {
    apagar();
    k = i; barra.value = i;
    tira.style.setProperty('--k', i / (fotos.length - 1));
    barra.setAttribute('aria-valuetext', `Mano ${fotos[i].num} de ${manos}`);
    mostrarFoto(fotos[i], manos);
  };
  function corre(si) {
    corriendo = si; clearTimeout(reloj);
    jugar.textContent = si ? 'Pausar' : k >= fotos.length - 1 ? 'Ver de nuevo' : 'Seguir';
    if (si) { poner(k); sigue(); }
  }
  function sigue() {
    reloj = setTimeout(() => {
      if (!mia.viva) return;
      poner(k + 1);
      const f = fotos[k];
      if (f.tipo === 'premio') suena('ficha'); else if (f.tipo === 'calle' || f.tipo === 'repartir') suena('carta');
      if (k >= fotos.length - 1) { suena('gana'); festejar(f.ganador); $('voz').textContent = `Ganó ${jugadores[f.ganador].corto}`; corre(false); } else sigue();
    }, ((fotos[k].peso / total) * SEGUNDOS * 1000) / velocidad);
    mia.relojes.add(reloj);
  }
  barra.oninput = () => { const i = +barra.value; if (corriendo) { k = i; corre(false); } poner(i); jugar.textContent = i >= fotos.length - 1 ? 'Ver de nuevo' : 'Seguir'; };
  poner(0);
  await acomodar(2, 700);
  if (mia.viva && !corriendo && k === 0) corre(true);
}

function mostrarFoto(f, manos) {
  P = { ...f, vivos: () => f.js.filter((p) => !p.fuera), mano: f.num, boteTotal: () => f.bote };
  placas(); callarTodos();
  const marca = (e, dim) => {
    if (f.buenas) { e.classList.toggle('gana', !dim && f.buenas.has(e.carta)); e.classList.toggle('pierde', dim || !f.buenas.has(e.carta)); }
    return e;
  };
  lugares.forEach((l, i) => {
    const p = f.js[i], ve = p.cartas.length && !p.retirado && !p.fuera;
    l.b.classList.toggle('abierta', !!ve);
    l.b.classList.toggle('turno', f.ganador === i || !!f.ganadores?.includes(i));
    l.mano.replaceChildren(...(ve ? p.cartas.map((c) => marca(carta(c), !!f.ganadores && !f.ganadores.includes(i))) : []));
    l.b.querySelector('.boton-d')?.remove();
    if (f.boton === i && f.tipo !== 'final') l.b.append(el('span', 'boton-d', 'D'));
    if (f.dichos[i]) decir(i, ...f.dichos[i]);
  });
  if (f.tipo === 'final') {
    comunes.replaceChildren(el('div', 'campeon', `<h2>Ganó <br>${jugadores[f.ganador].corto}</h2><p>Last man standing, en ${manos} manos.</p>`));
  } else comunes.replaceChildren(...f.mesa.map((c) => marca(carta(c))));
  $('bote').textContent = f.bote ? `Bote ${num(f.bote)}` : '';
  $('mi-mano').textContent = f.mano;
  $('marcador').innerHTML = `Mano <b>${f.num}</b> de ${manos}<br>Quedan <b>${P.vivos().length}</b><span class="l">. Ciegas ${num(f.ciegas[0])} / ${num(f.ciegas[1])}</span>`;
}

// ---------- Arranque ----------
$('simular').onclick = verSimulacion;
$('ir').href = torneo.mapa;
$('ver-manos').onclick = verManos;
$('sonido').onclick = (e) => { despertar(); e.currentTarget.setAttribute('aria-pressed', alternar()); };
$('ficha').onclick = (e) => { if (e.target === $('ficha')) $('ficha').close(); };
const salir = boton('Salir', '', () => invitar());
salir.id = 'salir';
document.querySelector('nav').append(salir);
new ResizeObserver(() => { if (geo) acomodar(); }).observe(sala);

// Con #mesa al final del link se entra directo, sin presentación.
placas(); acomodar(2);
if (!quieto && location.hash !== '#mesa') await presentar({ jugadores, lugares, sala, u: () => geo.u });
document.body.classList.remove('intro');
if (!quieto) document.body.classList.add('prende');
invitar(true);
