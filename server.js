// سرور «دزد الماس» — بدون وابستگی. اجرا: node server.js
// داور فقط سرور است: چیدمان گاوصندوق هر کس تا پایان بازی برای حریفش فرستاده نمی‌شود.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const E = require('./public/engine.js');
const PORT = process.env.PORT || 3000;
const TURN_MS = +process.env.TURN_MS || 45000, HIDE_MS = +process.env.HIDE_MS || 90000, REVEAL_MS = +process.env.REVEAL_MS || 4500, MAX_ROOMS = 2000, IDLE_MS = 15 * 60e3;
const MAX_MISSES = 2; // دو راند پیاپی بی‌حرکت = باخت
const rooms = new Map();
const files = { '/': ['index.html', 'text/html'], '/index.html': ['index.html', 'text/html'], ...Object.fromEntries(['engine.js', 'i18n.js', 'fx.js', 'game.js'].map(f => ['/' + f, [f, 'text/javascript']])) };
for (const f of fs.readdirSync(path.join(__dirname, 'public/fonts'))) files['/fonts/' + f] = ['fonts/' + f, 'font/woff2'];
const waiting = new Map(); // تعداد راند -> کد اتاقی که در «بازی سریع» منتظر است
const other = (s) => (s === 'a' ? 'b' : 'a');
const token = () => crypto.randomBytes(24).toString('base64url');
const cleanName = (n, d) => (typeof n === 'string' && n.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 16)) || d;

function newCode() {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let c;
  do c = Array.from({ length: 5 }, () => abc[crypto.randomInt(abc.length)]).join(''); while (rooms.has(c));
  return c;
}
function view(r, side) {
  const g = r.g, end = g.phase === 'end', { layout, ...pub } = g;
  return {
    side, code: r.code, quick: r.quick, wins: r.wins, names: r.names, started: r.names.b !== null, game: r.game,
    g: { ...pub, layout: { a: side === 'a' || end ? layout.a : null, b: side === 'b' || end ? layout.b : null } },
    hidden: { a: !!layout.a, b: !!layout.b },
    online: { a: r.streams.a.size > 0, b: r.streams.b.size > 0 },
    taunt: r.taunt, rematch: r.rematch, forfeit: r.forfeit, left: r.deadline ? Math.max(0, r.deadline - Date.now()) : null, span: r.span
  };
}
function push(r) {
  r.touched = Date.now();
  for (const side of ['a', 'b']) { const line = JSON.stringify(view(r, side)) + '\n'; for (const s of r.streams[side]) s.write(line); }
}
function clock(r, ms, fn) { clearTimeout(r.timer); r.span = ms; r.deadline = Date.now() + ms; r.timer = setTimeout(fn, ms); }
function stop(r) { clearTimeout(r.timer); r.deadline = null; }
function startHide(r) { clock(r, HIDE_MS, () => { for (const s of ['a', 'b']) if (!r.g.layout[s]) E.hide(r.g, s, E.randomLayout()); after(r); push(r); }); }
function startRaid(r) { clock(r, TURN_MS, () => timeUp(r)); }
// پس از هر حرکت: اگر مرحله عوض شده، ساعت مرحلهٔ بعد را راه بینداز
function after(r) {
  const p = r.g.phase; if (p === r.phase) return; r.phase = p;
  if (p === 'raid') startRaid(r);
  else if (p === 'between') clock(r, REVEAL_MS, () => { E.nextRound(r.g); after(r); push(r); });
  else if (p === 'end') { stop(r); if (r.g.winner !== 'draw') r.wins[r.g.winner]++; r.rematch = { a: false, b: false }; }
}
function timeUp(r) {
  const idle = ['a', 'b'].filter(s => !r.g.used[s] && !r.g.done[s] && !r.g.armed[s]);
  for (const s of ['a', 'b']) r.misses[s] = idle.includes(s) ? r.misses[s] + 1 : 0;
  const out = idle.filter(s => r.misses[s] >= MAX_MISSES);
  if (out.length === 2) { stop(r); for (const s of ['a', 'b']) for (const x of r.streams[s]) x.end(); rooms.delete(r.code); return; }
  if (out.length) { r.g.phase = 'end'; r.g.winner = other(out[0]); r.forfeit = out[0]; }
  else for (const s of ['a', 'b']) E.bank(r.g, s); // وقت تمام شد: کیسه خودکار برداشته می‌شود
  after(r); push(r);
}
function reset(r) {
  r.g = E.newGame(r.g.rounds); r.phase = 'hide'; r.forfeit = null; r.misses = { a: 0, b: 0 }; r.rematch = { a: false, b: false }; r.game++;
  startHide(r); push(r);
}
class Bad extends Error { constructor(code, msg) { super(msg); this.code = code; } }
function auth(req) {
  const [code, t] = String(req.headers.authorization || '').replace(/^Bearer /, '').split('.');
  const r = rooms.get(code), side = r && t && ['a', 'b'].find(s => r.tokens[s] === t);
  if (!side) throw new Bad(401, 'closed');
  return { r, side };
}
const playing = (r, body) => { if (r.names.b === null || body.game !== r.game) throw new Bad(409, 'stale'); };
const api = {
  quick(_, body) {
    const rounds = E.ROUNDS.includes(body.rounds) ? body.rounds : 4, r = rooms.get(waiting.get(rounds));
    if (r && r.names.b === null && r.streams.a.size) { waiting.delete(rounds); return api.join(_, { code: r.code, name: body.name }); }
    const out = api.create(_, { ...body, rounds }); rooms.get(out.code).quick = true; waiting.set(rounds, out.code); return out;
  },
  create(_, body) {
    if (rooms.size >= MAX_ROOMS) throw new Bad(503, 'full');
    const code = newCode();
    const r = { code, names: { a: cleanName(body.name, ''), b: null }, tokens: { a: token(), b: null }, streams: { a: new Set(), b: new Set() },
      wins: { a: 0, b: 0 }, quick: false,
      g: E.newGame(E.ROUNDS.includes(body.rounds) ? body.rounds : 4), phase: 'hide', taunt: { a: null, b: null }, misses: { a: 0, b: 0 }, rematch: { a: false, b: false }, forfeit: null, game: 1, deadline: null, span: 0, touched: Date.now() };
    rooms.set(code, r);
    return { code, token: r.tokens.a };
  },
  join(_, body) {
    const r = rooms.get(String(body.code || '').trim().toUpperCase());
    if (!r) throw new Bad(404, 'nocode');
    if (r.names.b !== null) throw new Bad(409, 'taken');
    r.names.b = cleanName(body.name, ''); r.tokens.b = token();
    startHide(r); push(r);
    return { code: r.code, token: r.tokens.b };
  },
  hide(req, body) {
    const { r, side } = auth(req); playing(r, body);
    if (!E.hide(r.g, side, body.layout)) throw new Bad(400, 'bad');
    after(r); push(r); return { ok: true };
  },
  open(req, body) {
    const { r, side } = auth(req); playing(r, body);
    if (body.round !== r.g.round || !E.open(r.g, side, body.i)) throw new Bad(409, 'bad');
    r.misses[side] = 0; after(r); push(r); return { ok: true };
  },
  bank(req, body) {
    const { r, side } = auth(req); playing(r, body);
    if (body.round !== r.g.round || !r.g.used[side] || !E.bank(r.g, side)) throw new Bad(409, 'bad');
    after(r); push(r); return { ok: true };
  },
  arm(req, body) {
    const { r, side } = auth(req); playing(r, body);
    if (body.round !== r.g.round || !E.arm(r.g, side)) throw new Bad(409, 'bad');
    r.misses[side] = 0; push(r); return { ok: true };
  },
  xray(req, body) {
    const { r, side } = auth(req); playing(r, body);
    if (body.round !== r.g.round || !E.xray(r.g, side, body.i)) throw new Bad(409, 'bad');
    r.misses[side] = 0; push(r); return { ok: true };
  },
  taunt(req, body) { // فقط جمله‌های آماده؛ متن آزاد پذیرفته نمی‌شود
    const { r, side } = auth(req); playing(r, body);
    if (![0, 1, 2, 3].includes(body.k)) throw new Bad(400, 'bad');
    const old = r.taunt[side]; if (old && Date.now() - old.at < 1500) throw new Bad(429, 'fast');
    r.taunt[side] = { k: body.k, at: Date.now() }; push(r); return { ok: true };
  },
  rematch(req) {
    const { r, side } = auth(req);
    if (r.g.phase !== 'end') throw new Bad(409, 'bad');
    r.rematch[side] = true;
    if (r.rematch.a && r.rematch.b) reset(r); else push(r);
    return { ok: true };
  }
};
const readBody = (req) => new Promise((ok, no) => {
  let s = ''; req.setEncoding('utf8');
  req.on('data', d => { s += d; if (s.length > 1000) { no(new Bad(413, 'bad')); req.destroy(); } });
  req.on('end', () => { try { const v = JSON.parse(s || '{}'); ok(v && typeof v === 'object' ? v : {}); } catch { no(new Bad(400, 'bad')); } });
  req.on('error', no);
});
// محدودیت ساده برای جلوگیری از حدس‌زدن کد اتاق‌ها و سیل درخواست
const hits = new Map(); setInterval(() => hits.clear(), 10000).unref();
const server = http.createServer(async (req, res) => {
  const json = (c, o) => { if (res.headersSent || res.destroyed) return; res.writeHead(c, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
  try {
    const url = req.url.split('?')[0], ip = (process.env.TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',').pop().trim()) || req.socket.remoteAddress;
    if (req.method === 'GET' && files[url]) {
      const [f, t] = files[url];
      res.writeHead(200, { 'content-type': t.startsWith('font') ? t : t + '; charset=utf-8', 'x-content-type-options': 'nosniff', 'cache-control': 'no-cache' });
      return fs.createReadStream(path.join(__dirname, 'public', f)).pipe(res);
    }
    if (url === '/api/health') return json(200, { game: 'almas' });
    const n = (hits.get(ip) || 0) + 1; hits.set(ip, n); if (n > 80) throw new Bad(429, 'fast');
    if (req.method === 'GET' && url === '/api/stream') {
      const { r, side } = auth(req);
      res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
      r.streams[side].add(res); push(r);
      const beat = setInterval(() => res.write('\n'), 15000);
      res.on('close', () => { clearInterval(beat); r.streams[side].delete(res); if (rooms.has(r.code)) push(r); });
      return;
    }
    const name = url.replace('/api/', '');
    if (req.method === 'POST' && url.startsWith('/api/') && Object.hasOwn(api, name)) return json(200, api[name](req, await readBody(req)));
    json(404, { error: 'bad' });
  } catch (e) { if (!(e instanceof Bad)) console.error(e); json(e.code > 399 ? e.code : 500, { error: e instanceof Bad ? e.message : 'server' }); }
});
setInterval(() => { for (const [c, r] of rooms) if (Date.now() - r.touched > IDLE_MS) { clearTimeout(r.timer); for (const s of ['a', 'b']) for (const x of r.streams[s]) x.end(); rooms.delete(c); } }, 60000).unref();
server.listen(PORT, () => console.log(`Almas: http://localhost:${PORT}`));
