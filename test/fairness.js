// آیا ربات مزیت دارد؟  node test/fairness.js [تعداد بازی]
const E = require('../public/engine.js');
const assert = require('assert'), ri = (n) => Math.floor(Math.random() * n), pick = (a) => a[ri(a.length)];
const uniform = () => E.randomLayout(ri);
{ // درستی ذره‌بین در برابر نمونه‌گیری مستقیم
  const L = uniform(), v = Array(25).fill(null); for (const j of [0, 7]) v[j] = L[j] ? { t: L[j] } : { t: 0, n: E.clue(L, j) };
  const bomb = Array(25).fill(0); let tot = 0;
  for (let q = 0; q < 3e6; q++) { const M = uniform(); if ([0, 7].every(j => M[j] === L[j] && (L[j] || E.clue(M, j) === v[j].n))) { tot++; M.forEach((x, j) => bomb[j] += x === 2); } }
  const l = E.lens(v), err = Math.max(...v.map((o, j) => o ? 0 : Math.abs(l.risk[j] - bomb[j] / tot)));
  console.log(`lens vs sampling: max error ${err.toFixed(3)} on ${tot} samples`); assert(err < 5 / Math.sqrt(tot) + .01);
}
const shut = (v) => v.map((o, i) => o ? -1 : i).filter(i => i >= 0);
// هر بازیکن: (view, ctx) => شمارهٔ خانه یا -1 برای فرار
const ev = (k) => () => (v, c) => { // ربات‌های حریص با جسارت‌های مختلف: فقط یک قدم جلو را می‌بینند
  const l = E.lens(v, c.peek), s = shut(v), val = s.map(i => { const p = l.risk[i], g = l.some[i] - p; return k * (g * 5 + (1 - l.some[i])) - p * c.bag; }), m = Math.max(...val);
  return m > 0 ? pick(s.filter((_, j) => val[j] > m - 1e-9)) : -1; };
const P = {
  lens: () => (v, c) => { const a = E.advise(v, c); return a.use ? { use: a.use, i: a.target } : a.go ? pick(a.best) : -1; },
  noTools: () => (v, c) => { const a = E.advise(v, { ...c, tools: null }); return a.go ? pick(a.best) : -1; },
  greedy: ev(1), bold: ev(1.6), shy: ev(.6),
  casual: () => (v, c) => c.bag >= 7 ? -1 : pick(shut(v)), // آدم عجول: شانسی
  careful: () => (v, c) => { // آدم دقیق بدون ذره‌بین: کیسهٔ خالی => سراغ عدد بزرگ؛ کیسهٔ پر => کنار عدد کوچک
    const s = shut(v), sc = s.map(i => { const n = E.near[i].filter(j => v[j] && v[j].n !== undefined).map(j => v[j].n / E.near[j].length); return n.length ? n.reduce((a, b) => a + b) / n.length : .4; });
    if (c.bag >= 6 && Math.min(...sc) > .15) return -1; const want = c.bag < 3 ? Math.max(...sc) : Math.min(...sc); return pick(s.filter((_, k) => sc[k] === want)); },
};
function match(pa, pb, la, lb, rounds) {
  const g = E.newGame(rounds), p = { a: pa, b: pb }; E.hide(g, 'a', la()); E.hide(g, 'b', lb()); let opens = 0, lead = null;
  while (g.phase !== 'end') {
    if (E.isFinal(g) && lead === null) lead = g.score.a === g.score.b ? '' : g.score.a > g.score.b ? 'a' : 'b';
    const f = E.starter(g);
    for (const s of [f, E.opp(f)]) while (!g.done[s]) { const i = p[s](g.open[E.opp(s)], E.context(g, s)); if (i.use) { if (!(i.use === 'shield' ? E.arm(g, s) : E.xray(g, s, i.i))) throw Error('bad tool'); } else if (i < 0) E.bank(g, s); else { E.open(g, s, i); opens++; } }
    E.nextRound(g);
  }
  return { lead, w: g.winner, opens, busts: g.busts.a + g.busts.b, sc: g.score.a + g.score.b, rounds: g.round };
}
function duel(x, y, rounds, n, la = uniform, lb = uniform) {
  let w = 0, o = 0, b = 0, sc = 0, d = 0, r = 0, cb = 0, cn = 0;
  for (let i = 0; i < n; i++) { const m = i % 2 ? match(P[x](), P[y](), la, lb, rounds) : match(P[y](), P[x](), lb, la, rounds); const me = i % 2 ? 'a' : 'b';
    w += m.w === 'draw' ? .5 : +(m.w === me); d += m.w === 'draw'; o += m.opens; b += m.busts; sc += m.sc; r += m.rounds; if (m.lead) { cn++; cb += m.w !== m.lead; } }
  console.log(`r${rounds} ${x.padEnd(8)} vs ${y.padEnd(8)} ${(100 * w / n).toFixed(1)}%  draw ${(100*d/n).toFixed(1)}%  opens/turn ${(o / r / 2).toFixed(1)}  bust/turn ${(b / r / 2).toFixed(2)}  score ${(sc / n / 2).toFixed(1)}  comeback ${(100 * cb / cn).toFixed(0)}%`);
}
const n = +process.argv[2] || 2000;
for (const r of E.ROUNDS) for (const [x, y] of [['lens','lens'],['noTools','lens'],['greedy','lens'],['bold','lens'],['shy','lens'],['careful','lens'],['casual','lens'],['casual','careful']]) duel(x, y, r, n);
