// موتور «دزد الماس» — مشترک بین مرورگر، سرور و تست‌ها
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Almas = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const W = 5, N = W * W, BOMBS = 5, GEMS = 5, GEM = 5, EMPTY = 1, KEYS = 5, BONUS = 3; // ارزش الماس و خانهٔ خالی به سکه؛ KEYS: بیشترین خانه در هر نوبت؛ BONUS: جایزهٔ سرقت کامل
  const ROUNDS = [3, 4, 5];
  const opp = (s) => (s === 'a' ? 'b' : 'a');
  const near = Array.from({ length: N }, (_, i) => {
    const r = [], x = i % W, y = (i / W) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
      if ((dx || dy) && x + dx >= 0 && x + dx < W && y + dy >= 0 && y + dy < W) r.push((y + dy) * W + x + dx);
    return r;
  });
  const count = (l, v) => l.filter(x => x === v).length;
  // چیدمان: آرایهٔ ۲۵تایی؛ 0 خالی، 1 الماس، 2 بمب
  const validLayout = (l) => Array.isArray(l) && l.length === N && l.every(x => x === 0 || x === 1 || x === 2) && count(l, 1) === GEMS && count(l, 2) === BOMBS;
  function secureInt(n) { const u = new Uint32Array(1), lim = 4294967296 - 4294967296 % n; do globalThis.crypto.getRandomValues(u); while (u[0] >= lim); return u[0] % n; }
  function randomLayout(int = secureInt) {
    const l = Array.from({ length: N }, (_, i) => (i < BOMBS ? 2 : i < BOMBS + GEMS ? 1 : 0));
    for (let i = N - 1; i > 0; i--) { const j = int(i + 1); [l[i], l[j]] = [l[j], l[i]]; }
    return l;
  }
  // عدد سرنخ: چند «چیز» (الماس یا بمب) در هشت خانهٔ اطراف هست — نوعش معلوم نیست
  const clue = (l, i) => near[i].filter(j => l[j] > 0).length;

  // ---------- جریان بازی. open.x = خانه‌های بازشدهٔ گاوصندوق x که حریفش باز کرده ----------
  // tools: هر نفر در کل بازی یک سپر و یک اشعهٔ ایکس دارد. peek.x = خانه‌های اسکن‌شدهٔ گاوصندوق x
  const both = (f) => ({ a: f(), b: f() });
  const newGame = (rounds = 4) => ({
    first: secureInt(2) ? 'a' : 'b', tools: both(() => ({ shield: true, xray: true })), armed: { a: false, b: false }, full: { a: false, b: false }, peek: both(() => Array(N).fill(null)),
    phase: 'hide', rounds, round: 1, layout: { a: null, b: null }, open: { a: Array(N).fill(null), b: Array(N).fill(null) },
    score: { a: 0, b: 0 }, bag: { a: 0, b: 0 }, used: { a: 0, b: 0 }, done: { a: null, b: null }, lost: { a: 0, b: 0 }, last: { a: null, b: null }, busts: { a: 0, b: 0 }, best: { a: 0, b: 0 }, winner: null
  });
  const isFinal = (g) => g.round >= g.rounds;
  const mult = (g) => (isFinal(g) ? 2 : 1); // راند طلایی: سکه‌ها دو برابر
  // روی یک دستگاه چه کسی اول می‌دزدد: یکی در میان؛ در راند طلایی کسی که جلوست اول می‌رود
  const starter = (g) => isFinal(g) && g.score.a !== g.score.b ? (g.score.a > g.score.b ? 'a' : 'b') : g.round % 2 ? g.first : opp(g.first);
  const safeLeft = (g, vault) => g.open[vault].filter(o => o && o.t !== 2).length < N - BOMBS;
  function hide(g, side, layout) {
    if (g.phase !== 'hide' || g.layout[side] || !validLayout(layout)) return false;
    g.layout[side] = layout.slice();
    if (g.layout.a && g.layout.b) g.phase = 'raid';
    return true;
  }
  function open(g, side, i) { // side دزد است
    const v = opp(side);
    if (g.phase !== 'raid' || g.done[side] || !Number.isInteger(i) || i < 0 || i >= N || g.open[v][i]) return false;
    const t = g.layout[v][i];
    g.open[v][i] = t ? { t } : { t, n: clue(g.layout[v], i) }; // فقط خانهٔ خالی عدد دارد
    g.last[v] = i; g.used[side]++;
    if (t === 2 && !g.armed[side]) { g.lost[side] = g.bag[side] * mult(g); g.bag[side] = 0; g.busts[side]++; g.done[side] = 'bust'; settle(g); return true; }
    if (t === 2) g.armed[side] = false; // سپر بمب را گرفت
    else g.bag[side] += t === 1 ? GEM : EMPTY;
    if (g.used[side] >= KEYS) { g.bag[side] += BONUS; g.full[side] = true; bank(g, side); }
    else if (!safeLeft(g, v)) bank(g, side);
    return true;
  }
  function arm(g, side) {
    if (g.phase !== 'raid' || g.done[side] || !g.tools[side].shield) return false;
    g.tools[side].shield = false; g.armed[side] = true; return true;
  }
  function xray(g, side, i) {
    const v = opp(side);
    if (g.phase !== 'raid' || g.done[side] || !g.tools[side].xray || !Number.isInteger(i) || i < 0 || i >= N || g.open[v][i]) return false;
    g.tools[side].xray = false; g.peek[v][i] = g.layout[v][i]; return true;
  }
  function bank(g, side) {
    if (g.phase !== 'raid' || g.done[side]) return false;
    const win = g.bag[side] * mult(g);
    g.score[side] += win; g.best[side] = Math.max(g.best[side], win); g.done[side] = 'bank'; settle(g);
    return true;
  }
  function settle(g) {
    if (!g.done.a || !g.done.b) return;
    const more = safeLeft(g, 'a') && safeLeft(g, 'b');
    if (g.round >= g.rounds && (g.score.a !== g.score.b || !more)) {
      g.phase = 'end'; const d = g.score.a - g.score.b || g.busts.b - g.busts.a; // تساوی: هر که کمتر منفجر شده
      g.winner = d > 0 ? 'a' : d < 0 ? 'b' : 'draw';
    } else g.phase = 'between';
  }
  function nextRound(g) {
    if (g.phase !== 'between') return false;
    g.phase = 'raid'; g.round++; g.armed = { a: false, b: false }; g.full = { a: false, b: false }; g.bag = { a: 0, b: 0 }; g.used = { a: 0, b: 0 }; g.done = { a: null, b: null }; g.lost = { a: 0, b: 0 }; g.last = { a: null, b: null };
    for (const s of ['a', 'b']) if (!safeLeft(g, opp(s))) bank(g, s);
    return true;
  }

  // ---------- ذره‌بین: احتمال دقیق با فرض چیدمان تصادفی ----------
  // چون عددها نوع را نمی‌گویند، اول احتمال «چیزی هست» حساب می‌شود و بعد سهم بمب از چیزهای باقی‌مانده.
  const C = Array.from({ length: N + 1 }, () => Array(N + 1).fill(0));
  for (let n = 0; n <= N; n++) { C[n][0] = 1; for (let k = 1; k <= n; k++) C[n][k] = C[n - 1][k - 1] + (C[n - 1][k] || 0); }
  function lens(view, peek = []) {
    const kn = (j) => view[j] ? view[j].t : peek[j] ?? null; // نوع خانه اگر معلوم باشد
    const all = view.map((_, j) => kn(j)), bombs = BOMBS - count(all, 2), gems = GEMS - count(all, 1), k = bombs + gems;
    const shut = []; view.forEach((o, i) => { if (all[i] === null) shut.push(i); });
    const cons = [];
    view.forEach((o, i) => { if (o && o.n !== undefined) { const c = near[i].filter(j => all[j] === null); if (c.length) cons.push({ c, need: o.n - near[i].filter(j => all[j] > 0).length, left: c.length }); } });
    // ترتیب خانه‌ها طوری که شرط‌ها زودتر بسته شوند
    const front = [...new Set(cons.flatMap(x => x.c))].sort((x, y) => x - y), inFront = new Set(front), rest = shut.filter(i => !inFront.has(i)), F = front.length;
    const of = front.map(i => cons.filter(x => x.c.includes(i)));
    // برنامه‌ریزی پویا: وضعیت = نیاز باقی‌ماندهٔ شرط‌ها + تعداد
    const memo = new Map();
    function go(i, m) { // برمی‌گرداند: [وزن کل، جمع «چیز»های خارج از مرز، وزن هر خانهٔ مرزی از i به بعد]
      if (m > k) return null;
      if (i === F) { if (k - m > rest.length) return null; const w = C[rest.length][k - m]; return [w, w * (k - m), []]; }
      const key = i + '|' + m + '|' + cons.map(x => x.left ? x.need : '').join();
      if (memo.has(key)) return memo.get(key);
      let out = null;
      for (let v = 0; v < 2; v++) {
        let ok = true;
        for (const x of of[i]) { x.need -= v; x.left--; if (x.need < 0 || x.need > x.left) ok = false; }
        const q = ok ? go(i + 1, m + v) : null;
        for (const x of of[i]) { x.need += v; x.left++; }
        if (q) { out = out || [0, 0, Array(F - i).fill(0)]; out[0] += q[0]; out[1] += q[1]; if (v) out[2][0] += q[0]; q[2].forEach((w, j) => { out[2][j + 1] += w; }); }
      }
      memo.set(key, out); return out;
    }
    const [total, restSum, hit] = go(0, 0), some = Array(N).fill(null);
    front.forEach((i, j) => { some[i] = hit[j] / total; });
    rest.forEach(i => { some[i] = restSum / total / rest.length; });
    const share = k ? bombs / k : 0, risk = some.map(p => p === null ? null : p * share);
    view.forEach((o, i) => { if (!o && all[i] !== null) { some[i] = all[i] ? 1 : 0; risk[i] = all[i] === 2 ? 1 : 0; } });
    return { some, risk, share, safe: view.filter(o => o && o.t !== 2).length < N - BOMBS ? 1 : 0 };
  }
  // پیشنهاد ذره‌بین: باز کردن، فرار، سپر یا اشعه، بر حسب شانس برد کل بازی
  function advise(view, ctx) {
    const l = lens(view, ctx.peek); if (!l.safe) return { ...l, go: false, best: [], use: null };
    const m = ctx.round >= ctx.rounds ? 2 : 1, later = Math.max(0, ctx.rounds - ctx.round);
    const sd = 7 * Math.sqrt((later ? 2 * (later - 1) + 8 : 0) + (ctx.final ? 0 : m * m)), base = ctx.mine - ctx.theirs - (ctx.final ? 0 : 7 * m);
    const util = (bag) => { const d = base + bag * m; return sd ? 1 / (1 + Math.exp(-1.7 * d / sd)) : d > 0 ? 1 : d < 0 ? 0 : .5; };
    // خانه‌های هم‌احتمال یک دسته‌اند
    const groups = new Map();
    view.forEach((o, i) => { if (!o) { const b = l.risk[i], g = l.some[i] - b, k = Math.round(b * 1000) + '_' + Math.round(g * 1000); if (!groups.has(k)) groups.set(k, { b, g, at: [], known: (ctx.peek || [])[i] != null }); groups.get(k).at.push(i); } });
    let ks = [...groups.values()].filter(x => x.b < 1).sort((x, y) => x.b + x.g - y.b - y.g);
    if (ks.length > 5) { const sure = ks.filter(x => x.known && x.g === 1).slice(0, 1), o = ks.filter(x => !sure.includes(x)); ks = [...new Set([0, .33, .67, 1].map(q => o[Math.round(q * (o.length - 1))]))].concat(sure); }
    const zero = util(0), memo = new Map(), dec = (c, k) => { const d = c.slice(); d[k]--; return d; };
    const value = (bag, left, cnt, k, sh) => { const { b, g } = ks[k], c = dec(cnt, k), e = 1 - b - g;
      return (b > 0 ? b * (sh ? f(bag, left - 1, c, false) : zero) : 0) + (g > 0 ? g * f(bag + GEM, left - 1, c, sh) : 0) + (e > 1e-9 ? e * f(bag + EMPTY, left - 1, c, sh) : 0); };
    function f(bag, left, cnt, sh) { if (left <= 0) return util(bag + BONUS); const key = bag + '|' + left + '|' + cnt + sh; let v = memo.get(key); if (v !== undefined) return v;
      v = util(bag); for (let k = 0; k < ks.length; k++) if (cnt[k] > 0) v = Math.max(v, value(bag, left, cnt, k, sh)); memo.set(key, v); return v; }
    const cnt = ks.map(x => Math.min(KEYS, x.at.length)), left = KEYS - ctx.used, stop = util(ctx.bag);
    let top = -1, bi = 0; ks.forEach((_, k) => { const v = value(ctx.bag, left, cnt, k, ctx.armed); if (v > top + 1e-12) { top = v; bi = k; } });
    const now = Math.max(top, ctx.used ? stop : 0); let use = null, target = -1;
    if (ctx.tools) { // ابزار وقتی می‌ارزد که سودش از ارزش نگه‌داشتنش بیشتر باشد
      const keep = Math.min(.05, .02 * later);
      let gain = keep + 1e-6;
      if (ctx.tools.shield && !ctx.armed) { const v = Math.max(...ks.map((_, k) => value(ctx.bag, left, cnt, k, true))) - now; if (v > gain) { gain = v; use = 'shield'; } }
      if (ctx.tools.xray) ks.forEach((x, k) => { if (x.known) return; const c = dec(cnt, k), stay = f(ctx.bag, left, c, ctx.armed), e = 1 - x.b - x.g;
        const v = x.b * stay + x.g * Math.max(stay, f(ctx.bag + GEM, left - 1, c, ctx.armed)) + e * Math.max(stay, f(ctx.bag + EMPTY, left - 1, c, ctx.armed)) - now; if (v > gain) { gain = v; use = 'xray'; target = x.at[0]; } });
    }
    return { ...l, go: top > stop + 1e-9 || !ctx.used, best: ks[bi].at, use, target };
  }
  const context = (g, side) => ({ peek: g.peek[opp(side)], tools: g.tools[side], armed: g.armed[side], bag: g.bag[side], mine: g.score[side], theirs: g.score[opp(side)], used: g.used[side], round: g.round, rounds: g.rounds, final: !!g.done[opp(side)] });
  return { W, N, BOMBS, GEMS, GEM, EMPTY, KEYS, BONUS, ROUNDS, opp, near, validLayout, randomLayout, secureInt, clue, newGame, hide, open, bank, nextRound, arm, xray, mult, isFinal, starter, safeLeft, lens, advise, context };
});
