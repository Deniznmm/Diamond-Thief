// موشن و صدا: ذره‌ها، انفجار، پرواز سکه، نوار اعلان، در گاوصندوق
const FX = (() => {
  const $ = i => document.getElementById(i), calm = matchMedia('(prefers-reduced-motion:reduce)');
  const cv = $('fx'), cx = cv.getContext('2d'), R = (a, b) => a + Math.random() * (b - a), any = a => a[Math.random() * a.length | 0];
  let ps = [], raf = 0, last = 0, ac, banT, doorT;
  const api = { mute: false };

  function loop(now) {
    const dt = Math.max(0, Math.min(.04, (now - last) / 1000)), d = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight; last = now;
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    cx.setTransform(d, 0, 0, d, 0, 0); cx.clearRect(0, 0, w, h);
    ps = ps.filter(p => { if (p.wait > 0) { p.wait -= dt; return true; } return (p.l -= dt) > 0 && p.y < h + 60; });
    for (const p of ps) {
      if (p.wait > 0) continue;
      const k = p.l / p.L;
      if (p.to) { const e = 1 - k, s = e * e * (3 - 2 * e); p.x = p.x0 + (p.to[0] - p.x0) * s; p.y = p.y0 + (p.to[1] - p.y0) * s - Math.sin(e * Math.PI) * 70; }
      else { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; }
      cx.save(); cx.globalAlpha = p.to ? 1 : Math.min(1, k * 2); cx.translate(p.x, p.y); cx.rotate(p.r); cx.fillStyle = p.c; const s = p.s;
      if (p.k === 'ring') { cx.strokeStyle = p.c; cx.lineWidth = 12 * k; cx.beginPath(); cx.arc(0, 0, (1 - k) * s, 0, 7); cx.stroke(); }
      else if (p.k === 'rect') cx.fillRect(-s / 2, -s * .8, s, s * 1.6);
      else if (p.k === 'gem') { cx.beginPath(); cx.moveTo(-s * .5, -s * .7); cx.lineTo(s * .5, -s * .7); cx.lineTo(s, -s * .1); cx.lineTo(0, s); cx.lineTo(-s, -s * .1); cx.fill(); cx.fillStyle = '#ffffffaa'; cx.fillRect(-s * .4, -s * .55, s * .5, s * .25); }
      else { cx.beginPath(); cx.arc(0, 0, p.k === 'smoke' ? s * 4 * (1.3 - k) : s, 0, 7); cx.fill(); if (p.k === 'coin') { cx.fillStyle = '#e8960c'; cx.beginPath(); cx.arc(0, 0, s * .5, 0, 7); cx.fill(); } }
      cx.restore();
    }
    if (ps.length) raf = requestAnimationFrame(loop); else { raf = 0; cx.clearRect(0, 0, w, h); }
  }
  function emit(a) {
    if (calm.matches) return;
    ps.push(...a.map(p => ({ vx: 0, vy: 0, g: 0, vr: 0, r: 0, wait: 0, L: p.l, ...p })));
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
  }
  api.clear = () => { ps = []; };
  api.mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  api.burst = (x, y, n, cs, k, sp, l = .8, g = 700) => emit(Array.from({ length: n }, () => { const a = R(0, 6.28), v = R(sp * .3, sp); return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * .25, g, k, c: any(cs), s: R(3, 8), l: R(l * .5, l), r: R(0, 6), vr: R(-9, 9) }; }));
  api.boom = (x, y) => {
    emit([{ x, y, k: 'ring', c: '#fff3b0', s: 190, l: .5 }, { x, y, k: 'ring', c: '#ff7a2e', s: 130, l: .7, wait: .06 }]);
    api.burst(x, y, 14, ['#5a5178', '#372a63', '#8d82ab'], 'smoke', 190, 1.1, -60); api.burst(x, y, 46, ['#ffc928', '#ff7a2e', '#ff3d3d', '#fff'], 'dot', 560);
    const w = $('wrap'); w.classList.remove('shake'); void w.offsetWidth; w.classList.add('shake');
    api.snd([180, 120, 90], 'sawtooth', .5); try { navigator.vibrate && navigator.vibrate([60, 40, 120]); } catch {}
  };
  api.fly = (from, to, n, k) => { if (!from || !to) return; const a = api.mid(from), b = api.mid(to); emit(Array.from({ length: n }, (_, i) => ({ x0: a[0] + R(-14, 14), y0: a[1] + R(-14, 14), x: -99, y: -99, to: b, k, c: k === 'gem' ? '#55d0ff' : '#ffc928', s: k === 'gem' ? 12 : 9, l: .55, wait: i * .05 }))); };
  api.party = () => {
    const w = innerWidth;
    emit(Array.from({ length: 110 }, () => ({ x: R(0, w), y: R(-260, -10), vx: R(-50, 50), vy: R(80, 240), g: 130, k: 'rect', c: any(['#ffc928', '#14c8e0', '#ff6a3d', '#fff', '#b48cff']), s: R(6, 12), l: 4, vr: R(-8, 8) })));
    for (let i = 0; i < 3; i++) setTimeout(() => api.burst(w * R(.2, .8), innerHeight * R(.2, .5), 34, ['#ffc928', '#fff', '#14c8e0'], 'dot', 430), 350 + i * 420);
  };
  api.banner = (a, b, gold) => { // a و b متن ساده‌اند
    const x = $('ban'), d = x.firstElementChild; x.className = ''; d.textContent = a; if (b) { const s = document.createElement('small'); s.textContent = b; d.append(s); }
    void x.offsetWidth; x.className = 'go' + (gold ? ' g' : ''); clearTimeout(banT); banT = setTimeout(() => { x.className = ''; }, 1400);
    api.snd(gold ? [523, 659, 784, 1047] : [330, 494]);
  };
  api.door = () => { const x = $('door'); x.className = ''; void x.offsetWidth; x.className = 'go'; clearTimeout(doorT); doorT = setTimeout(() => { x.className = ''; }, 950); api.snd([140, 160, 180, 300], 'square', .09); };
  api.count = (el, from, to, show) => {
    if (calm.matches) { el.textContent = show(to); return; }
    const t0 = performance.now(); el.textContent = show(from);
    requestAnimationFrame(function f(n) { const k = Math.min(1, Math.max(0, (n - t0 - 400) / 500)); el.textContent = show(Math.round(from + (to - from) * k)); if (k < 1 && el.isConnected) requestAnimationFrame(f); });
  };
  api.snd = (notes, type = 'triangle', len = .2) => {
    if (api.mute) return;
    try {
      ac = ac || new AudioContext(); ac.resume();
      notes.forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .08; o.type = type; o.frequency.setValueAtTime(f, t); if (type === 'sawtooth') o.frequency.exponentialRampToValueAtTime(30, t + len); g.gain.setValueAtTime(type === 'square' ? .05 : .15, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + .02); });
    } catch {}
  };
  return api;
})();
