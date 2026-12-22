// Presentación de los jugadores: cada ficha sale al centro y vuela a su lugar.
import { suena, despertar } from './sonido.js?v=3';

export async function presentar({ jugadores, lugares, sala, u }) {
  const cuerpo = document.body;
  const caja = document.createElement('section');
  caja.id = 'intro';
  caja.setAttribute('aria-label', 'Presentación de los jugadores');
  caja.innerHTML = '<canvas class="nieve" aria-hidden="true"></canvas><div class="haz izq"></div><div class="haz der"></div><div class="brillo"></div><div class="tarima"></div><button class="boton" type="button">Saltar presentación</button>';
  const tarima = caja.querySelector('.tarima');
  cuerpo.append(caja);
  lugares.forEach((l) => l.b.classList.add('por-llegar'));

  const pararNieve = nevar(caja.querySelector('.nieve'));

  let saltar;
  const salto = new Promise((_, no) => { saltar = () => no('saltar'); });
  salto.catch(() => {});
  const relojes = [];
  const pausa = (ms) => Promise.race([salto, new Promise((ok) => relojes.push(setTimeout(ok, ms)))]);
  caja.querySelector('button').onclick = () => { despertar(); saltar(); };

  const letrero = (html, cls = '') => {
    const d = document.createElement('div');
    d.className = 'letrero ' + cls;
    d.innerHTML = html;
    tarima.replaceChildren(d);
    d.animate([{ transform: 'scale(1.5)', opacity: 0, filter: 'blur(8px)' }, { transform: 'none', opacity: 1, filter: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.9,.3,1)' });
    return d;
  };

  try {
    await Promise.race([document.fonts.ready, pausa(1500)]);
    // Sin un toque el navegador no deja sonar: si hace falta, se pide antes de empezar.
    if (!(await despertar())) {
      const d = letrero('<button class="boton oro" type="button">Empezar</button><p>Con sonido se disfruta más</p>', 'entrada');
      const b = d.querySelector('button');
      b.focus({ focusVisible: false });
      await Promise.race([salto, new Promise((ok) => { b.onclick = () => despertar().then(ok); })]);
      tarima.replaceChildren();
    }
    await pausa(250);
    suena('bienvenida');
    // P-O-K-E-R: cinco cartas que se reparten y se voltean una por una.
    const b = letrero(`<small>Bienvenido al</small><p>Torneo anual<br>invernal de</p><div class="palabra" role="img" aria-label="poker">${[...'POKER'].map((x, i) => `<div class="carta tapada"><div class="dos-caras"><div class="cara${i % 2 ? ' r' : ''}"><b>${x}</b><svg aria-hidden="true"><use href="#p${[0, 1, 3, 2, 0][i]}"/></svg></div><div class="reverso"></div></div></div>`).join('')}</div>`, 'bienvenida');
    const cartas = [...b.querySelectorAll('.carta')];
    cartas.forEach((c, i) => c.animate([
      { transform: `translate(${(2 - i) * 110}%, 90vh) rotate(${(i - 2) * 70 + 180}deg)` }, { transform: 'none' },
    ], { duration: 620, delay: 450 + i * 110, easing: 'cubic-bezier(.15,.85,.3,1)', fill: 'backwards' }));
    await pausa(450);
    for (const _ of cartas) { suena('carta'); await pausa(110); }
    await pausa(520);
    for (const [i, c] of cartas.entries()) { c.classList.remove('tapada'); suena('letra', i); await pausa(200); }
    await pausa(350);
    suena('mano');
    cartas.forEach((c, i) => c.animate([{ translate: '0 0' }, { translate: '0 -16%' }, { translate: '0 0' }], { duration: 420, delay: i * 60, easing: 'ease-in-out' }));
    await pausa(1300);
    b.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(1.6)', opacity: 0, filter: 'blur(8px)' }], { duration: 300, easing: 'ease-in', fill: 'forwards' });
    await pausa(280);
    for (const [i, j] of jugadores.entries()) {
      const l = lugares[i], r = sala.getBoundingClientRect();
      caja.style.setProperty('--color', j.color);
      suena(j.anfitrion ? 'anfitrion' : 'jugador', i);
      const d = letrero(`<div class="hueco"></div><p>${j.nombre}</p><small>${j.apellido}</small>${j.anfitrion ? '<em>El anfitrión</em>' : ''}`, 'jugador');
      const hueco = d.querySelector('.hueco');
      const lado = hueco.offsetWidth;
      // La posición se mide sin la animación del letrero.
      const t = tarima.getBoundingClientRect();
      const x = t.left + t.width / 2, y = t.top + d.offsetTop + hueco.offsetTop + lado / 2;
      const ficha = l.b.querySelector('.disco').cloneNode(true);
      ficha.classList.add('estrella');
      ficha.style.cssText = `--color:${j.color};--c:${lado}px;--u:${(lado / 58).toFixed(3)};left:${x - lado / 2}px;top:${y - lado / 2}px`;
      caja.append(ficha);
      ficha.animate([{ transform: 'scale(0) rotate(-260deg)' }, { transform: 'scale(1.12) rotate(12deg)', offset: 0.7 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
      await pausa(i === 0 ? 1050 : 880);
      const dx = r.left + l.x - x, dy = r.top + l.y - y;
      suena('vuelo');
      const vuelo = ficha.animate([
        { transform: 'none' },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 50}px) scale(${(0.5 + (58 * u()) / lado / 2).toFixed(3)}) rotate(180deg)`, offset: 0.5 },
        { transform: `translate(${dx}px, ${dy}px) scale(${((58 * u()) / lado).toFixed(3)}) rotate(360deg)` },
      ], { duration: 360, easing: 'ease-in-out', fill: 'forwards' });
      relojes.push(setTimeout(() => {
        vuelo.cancel(); ficha.remove(); suena('ficha');
        l.b.classList.remove('por-llegar');
        l.b.animate([{ scale: 1.25 }, { scale: 1 }], { duration: 220, easing: 'ease-out' });
      }, 350));
      await pausa(170);
    }
    await pausa(250);
    caja.style.setProperty('--color', '#f5b83d');
    suena('redoble');
    letrero(`<p>Entran ${['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'][jugadores.length] || jugadores.length}.<br>Queda uno.</p>`, 'titular');
    await pausa(1250);
    suena('aplausos');
    await pausa(450);
  } catch (e) {
    if (e !== 'saltar') throw e;
  } finally {
    relojes.forEach(clearTimeout);
    pararNieve();
    caja.remove();
    lugares.forEach((l) => l.b.classList.remove('por-llegar'));
    cuerpo.classList.remove('intro');
  }
}

function nevar(cv) {
  const c = cv.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 2);
  const W = innerWidth, H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  c.scale(dpr, dpr);
  c.fillStyle = '#eaf2ff';
  // z: profundidad. Los copos cercanos son grandes y rápidos.
  const copos = Array.from({ length: Math.round(limite(W / 6, 70, 220)) }, () => ({ x: Math.random() * W, y: Math.random() * H, z: Math.random() ** 2, f: Math.random() * 7 }));
  let id = 0, antes = performance.now();
  const paso = (t) => {
    const dt = Math.min(0.05, (t - antes) / 1000); antes = t;
    c.clearRect(0, 0, W, H);
    for (const q of copos) {
      q.y += (35 + q.z * 110) * dt; q.x += Math.sin(t / 900 + q.f) * (8 + q.z * 22) * dt;
      if (q.y > H + 6) { q.y = -6; q.x = Math.random() * W; }
      c.globalAlpha = 0.35 + q.z * 0.55;
      c.beginPath(); c.arc(q.x, q.y, 1 + q.z * 3, 0, 7); c.fill();
    }
    id = requestAnimationFrame(paso);
  };
  id = requestAnimationFrame(paso);
  return () => cancelAnimationFrame(id);
}
const limite = (x, a, b) => Math.max(a, Math.min(b, x));
