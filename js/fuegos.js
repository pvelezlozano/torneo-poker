// Fuegos artificiales en un lienzo sobre la mesa. Los cohetes salen del lugar del ganador.
import { suena } from './sonido.js?v=3';

let parar = null;
export function apagar() { parar?.(); parar = null; }

export function fuegos(caja, x0, y0, colores, segundos = 9) {
  apagar();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.createElement('canvas'), c = cv.getContext('2d');
  cv.className = 'fuegos';
  caja.append(cv);
  const r = caja.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  // El lienzo cubre toda la ventana, aunque la sala empiece más abajo.
  const W = innerWidth, H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  x0 += r.left; y0 += r.top;
  const azar = (a, b) => a + Math.random() * (b - a);
  const color = () => colores[Math.floor(Math.random() * colores.length)];
  const cohetes = [], chispas = [], g = 260;
  let vivo = true, id = 0, antes = performance.now(), t = 0, proximo = 0;

  const estallar = (x, y) => {
    suena('trueno');
    const a = color(), b = color(), n = Math.min(110, 60 + W / 16), v = Math.min(330, 170 + W / 8), aro = Math.random() < 0.35;
    for (let i = 0; i < n; i++) {
      const an = (i / n) * Math.PI * 2 + azar(-0.05, 0.05), f = v * (aro ? azar(0.9, 1) : Math.sqrt(Math.random()));
      const dura = azar(0.9, 1.7);
      chispas.push({ x, y, px: x, py: y, vx: Math.cos(an) * f, vy: Math.sin(an) * f, vida: dura, dura, color: i % 3 ? a : b, d: azar(1.6, 3) });
    }
  };
  const paso = (ahora) => {
    if (!vivo) return;
    const dt = Math.min(0.04, (ahora - antes) / 1000); antes = ahora; t += dt;
    if (t < segundos && t >= proximo) {
      const n = t < 0.1 ? 3 : Math.random() < 0.3 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const x = azar(W * 0.1, W * 0.9), y = azar(H * 0.1, H * 0.45), dura = azar(0.55, 0.85);
        cohetes.push({ x: x0, y: y0, ax: x0, ay: y0, bx: x, by: y, k: 0, dura, color: color() });
      }
      suena('cohete');
      proximo = t + azar(0.35, 0.8);
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.globalCompositeOperation = 'destination-out'; // deja estela y mantiene el fondo transparente
    c.fillStyle = `rgba(0,0,0,${1 - Math.pow(0.0025, dt)})`;
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';
    for (let i = cohetes.length; i--;) {
      const q = cohetes[i]; q.k += dt / q.dura;
      const e = 1 - (1 - Math.min(1, q.k)) ** 2, px = q.x, py = q.y;
      q.x = q.ax + (q.bx - q.ax) * e; q.y = q.ay + (q.by - q.ay) * e;
      c.strokeStyle = '#ffe2a0'; c.lineWidth = 2.5; c.globalAlpha = 1;
      c.beginPath(); c.moveTo(px, py); c.lineTo(q.x, q.y); c.stroke();
      if (q.k >= 1) { cohetes.splice(i, 1); estallar(q.x, q.y); }
    }
    for (let i = chispas.length; i--;) {
      const s = chispas[i]; s.vida -= dt;
      if (s.vida <= 0) { chispas.splice(i, 1); continue; }
      const f = Math.pow(0.2, dt); s.vx *= f; s.vy = s.vy * f + g * dt * 0.55;
      s.px = s.x; s.py = s.y; s.x += s.vx * dt; s.y += s.vy * dt;
      const k = s.vida / s.dura;
      c.globalAlpha = k < 0.35 && Math.random() < 0.4 ? 0.15 : Math.min(1, k * 1.8);
      c.strokeStyle = s.color; c.lineWidth = s.d;
      c.beginPath(); c.moveTo(s.px, s.py); c.lineTo(s.x, s.y); c.stroke();
    }
    c.globalAlpha = 1;
    if (t < segundos + 0.5 || cohetes.length || chispas.length) id = requestAnimationFrame(paso); else apagar();
  };
  parar = () => { vivo = false; cancelAnimationFrame(id); cv.remove(); };
  id = requestAnimationFrame(paso);
}
