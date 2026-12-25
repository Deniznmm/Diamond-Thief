// رابط «دزد الماس»: وضعیت صفحه، بازی محلی، تمرین و اتصال آنلاین
{
const $ = i => document.getElementById(i), E = Almas, opp = E.opp;
const mem = { get(k) { try { return localStorage.getItem('almas-' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('almas-' + k, v); } catch {} } };
let lang = mem.get('lang') === 'en' ? 'en' : 'fa', rounds = 4;
const t = (k, ...a) => { const v = TX[lang][k]; return typeof v === 'function' ? v(...a) : v; };
const num = n => lang === 'fa' ? String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]) : String(n), pct = p => num(Math.round(p * 100)) + (lang === 'fa' ? '٪' : '%');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const pic = m => `<svg aria-hidden="true"><use href="#${m}"/></svg>`, btn = (act, x, c = '', more = '') => `<button data-act="${act}" class="${c}" ${more}>${x}</button>`;
const blank = () => Array(25).fill(0), left = (d, q) => 5 - d.filter(x => x === q).length;

// G: mode hot|solo|net ، lv hot|easy|pro ، g وضعیت موتور ، step lobby|cover|hide|ready|raid|watch|after|end ، who نفر فعال
let G = null, draft = blank(), tool = 1, lensOn = false, scan = false, busy = false, net = null, bot = null, tick = null;
let sig = '', lastStep = '', lastRound = 0, shown = { a: 0, b: 0 }, said = { a: 0, b: 0 }, bub = { a: null, b: null };
const who = s => G.names[s] || t(s), nm = s => `<bdi>${esc(who(s))}</bdi>`;
const wipe = () => { clearTimeout(bot); sig = lastStep = ''; lastRound = 0; draft = blank(); tool = 1; lensOn = scan = false; shown = { a: 0, b: 0 }; bub = { a: null, b: null }; };

// ---------- صفحهٔ اول ----------
$('stars').innerHTML = Array.from({ length: 40 }, (_, i) => { const x = (i * 137) % 800 - 200, y = (i * 89) % 500, q = i % 5 ? 1.5 : 6; return q < 2 ? `<circle cx="${x}" cy="${y}" r="${q}"/>` : `<path d="M${x} ${y - q * 1.6}q1 ${q * 1.4} ${q} ${q * 1.6}q-${q - 1} 0-${q} ${q * 1.6}q-1-${q * 1.4}-${q}-${q * 1.6}q${q - 1} 0 ${q}-${q * 1.6}z"/>`; }).join('');
$('city').innerHTML = [['#6a3bd0', 150, 71], ['#321888', 95, 53]].map(([c, h, w], k) => Array.from({ length: 44 }, (_, i) => { const x = -900 + i * w, y = 800 - h - ((i * 47 + k * 31) % 90), p = []; for (let q = 0; q < 5; q++) if ((i * 7 + q * 5) % 3) p.push(`<path fill="#ffd76a" opacity=".75" d="M${x + 10 + (q % 2) * 20} ${y + 16 + q * 17}h9v9h-9z"/>`); return `<path fill="${c}" d="M${x} 800V${y}h${w - 5}v${800 - y}z"/>` + (k ? p.join('') : ''); }).join('')).join('');
const each = (q, f) => document.querySelectorAll(q).forEach(f);
function speak() {
  const h = document.documentElement; h.lang = lang; h.dir = lang === 'fa' ? 'rtl' : 'ltr'; document.title = t('title');
  each('[data-t]', e => { e.textContent = t(e.dataset.t); }); each('[data-p]', e => { e.placeholder = t(e.dataset.p); e.setAttribute('aria-label', t(e.dataset.p)); });
  each('[data-g]', e => { e.textContent = t('rounds', num(e.dataset.g)); }); each('[data-lang]', e => { e.textContent = lang === 'fa' ? 'EN' : 'فا'; e.setAttribute('aria-label', t('lang')); });
  each('[data-help]', e => { e.textContent = lang === 'fa' ? '؟' : '?'; e.setAttribute('aria-label', t('help')); });
  each('[data-snd]', b => { b.setAttribute('aria-label', t('snd')); b.setAttribute('aria-pressed', !FX.mute); b.innerHTML = `<svg viewBox="0 0 24 24" fill="#fff" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M3 9.500h4l5-4.500v14l-5-4.500H3z" stroke-linejoin="round"/>${FX.mute ? '<path d="M16 9l5 6m0-6l-5 6"/>' : '<path d="M16 9q2 3 0 6M19 6.500q4 5.500 0 11" fill="none"/>'}</svg>`; });
  $('rl').innerHTML = t('rl').map(([i, x]) => `<p>${pic(i)}<span>${x}</span></p>`).join('');
}
const setR = n => { rounds = E.ROUNDS.includes(n) ? n : 4; mem.set('rounds', rounds); each('[data-g]', b => b.setAttribute('aria-pressed', +b.dataset.g === rounds)); };
FX.mute = mem.get('mute') === '1'; setR(+mem.get('rounds')); speak();
$('seg').onclick = e => { const b = e.target.closest('button'); if (b) setR(+b.dataset.g); };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if ('lang' in d) { lang = lang === 'fa' ? 'en' : 'fa'; mem.set('lang', lang); $('err').textContent = ''; speak(); draw(); }
  else if ('snd' in d) { FX.mute = !FX.mute; mem.set('mute', FX.mute ? 1 : 0); speak(); }
  else if ('help' in d) $('help').showModal();
  if (!b.closest('#board')) FX.snd([520]);
});
$('ok').onclick = () => $('help').close();

// ---------- بازی روی همین دستگاه ----------
function start(lv, keep) {
  wipe(); const mode = lv === 'hot' ? 'hot' : 'solo';
  G = { mode, lv, names: keep ? keep.names : { a: $('na').value.trim(), b: mode === 'solo' ? '' : $('nb').value.trim() }, wins: keep ? keep.wins : { a: 0, b: 0 }, g: E.newGame(keep ? keep.g.rounds : rounds), step: mode === 'hot' ? 'cover' : 'hide', who: 'a' };
  if (mode === 'solo') E.hide(G.g, 'b', E.randomLayout()); draw();
}
function turn(s) { G.who = s; if (G.g.done[s]) return go('after'); go(G.mode === 'solo' ? (s === 'a' ? 'raid' : 'watch') : 'ready'); if (G.step === 'watch') bot = setTimeout(botMove, 2300); }
function go(step) { G.step = step; draw(); }
function moved() { if (!G.g.done[G.who]) return draw(); if (G.g.phase === 'end' && G.g.winner !== 'draw') G.wins[G.g.winner]++; go('after'); }
function next() {
  const g = G.g; if (g.phase === 'end') return go('end');
  if (g.phase === 'between') { E.nextRound(g); return g.phase === 'raid' ? turn(E.starter(g)) : go(g.phase === 'end' ? 'end' : 'after'); }
  turn(opp(G.who));
}
function botMove() {
  if (!G || G.mode !== 'solo' || G.step !== 'watch') return;
  const g = G.g, pro = G.lv === 'pro', a = E.advise(g.open.a, E.context(g, 'b')), shut = g.open.a.map((o, i) => o ? -1 : i).filter(i => i >= 0), pick = l => l[E.secureInt(l.length)];
  if (pro && a.use) a.use === 'shield' ? E.arm(g, 'b') : E.xray(g, 'b', a.target);
  else if (pro ? a.go : g.bag.b < 6) E.open(g, 'b', pick(pro ? a.best : shut));
  else E.bank(g, 'b');
  const more = !g.done.b; moved(); if (more) bot = setTimeout(botMove, 1500);
}
function lockIn() {
  if (G.mode === 'net') return post('hide', { layout: draft });
  E.hide(G.g, G.who, draft); draft = blank(); tool = 1;
  if (G.mode === 'hot' && G.who === 'a') { G.who = 'b'; return go('cover'); }
  turn(E.starter(G.g));
}
function tap(i) {
  if (scan) { scan = false; FX.snd([900, 1300, 900], 'sine'); if (G.mode === 'net') { draw(); return post('xray', { i, round: G.g.round }); } E.xray(G.g, G.who, i); return draw(); }
  if (G.mode === 'net') { if (busy) return; busy = true; return post('open', { i, round: G.g.round }).finally(() => { busy = false; }); }
  if (!E.open(G.g, G.who, i)) return; moved();
  if (G.mode === 'solo' && !G.g.done.a && !E.secureInt(3)) setTimeout(() => G && G.mode === 'solo' && G.step === 'raid' && bubble('b', E.secureInt(4)), 700);
}
function flee() { if (G.mode === 'net') return post('bank', { round: G.g.round }); if (E.bank(G.g, G.who)) moved(); }
function arm() { FX.snd([440, 660, 880]); if (G.mode === 'net') return post('arm', { round: G.g.round }); if (E.arm(G.g, G.who)) draw(); }
function bubble(s, k) { bub[s] = { k, till: Date.now() + 2600 }; FX.snd([600, 480]); draw(); setTimeout(() => { if (G) draw(); }, 2700); }

// ---------- نمایش ----------
const me = () => G.mode === 'net' ? G.net.side : 'a';
function target() { const m = me(); if (G.step === 'hide' || G.step === 'cover') return G.who; if (G.mode === 'net') return G.step === 'raid' || G.step === 'end' ? opp(m) : m; return opp(G.who); }
function draw() {
  $('home').hidden = !!G; $('game').hidden = !G;
  if (!G) { document.body.className = ''; $('ban').className = ''; FX.clear(); return; }
  const g = G.g, m = me(), T = target(), st = G.step, view = g.open[T], thief = opp(T), isNet = G.mode === 'net';
  const own = st === 'hide' ? draft : st === 'end' || isNet && T === m || G.mode === 'solo' && T === 'a' ? g.layout[T] : null;
  const canOpen = st === 'raid', canEdit = st === 'hide' && !(isNet && G.net.hidden[m]), golden = g.phase !== 'hide' && E.isFinal(g);
  if (!canOpen) scan = false;
  const L = canOpen && lensOn ? E.advise(view, E.context(g, thief)) : null, entered = st !== lastStep; lastStep = st;
  document.body.className = golden ? 'golden' : '';
  // خانه‌ای که همین حالا باز شده
  const cnt = view.filter(Boolean).length, s2 = [G.mode, G.game, T, cnt].join('|'), was = sig.split('|'); sig = s2;
  const fresh = ['raid', 'watch', 'after'].includes(st) && was[2] === T && +was[3] === cnt - 1 && g.last[T] !== null ? g.last[T] : -1;

  $('board').className = T + (scan ? ' scan' : '');
  $('board').innerHTML = view.map((o, i) => {
    const pk = g.peek[T][i], k = own && own[i] ? own[i] : pk; let c = '', h = '', lab = t('shut');
    if (o) { c = ['open', 'gemo', 'boom'][o.t]; h = o.t ? pic(o.t === 1 ? 'gem' : 'bomb') : o.n ? num(o.n) : '·'; lab = o.t ? t(o.t === 1 ? 'gem' : 'bomb') : t('empty') + ', ' + t('num', num(o.n)); }
    else {
      if (k) { c = 'own'; h = pic(k === 1 ? 'gem' : 'bomb'); lab = t(k === 1 ? 'gem' : 'bomb') + ' ' + t('hidden'); }
      if (pk !== null) { c += ' peek'; if (pk === 0) lab = t('empty'); }
      if (L) { if (pk === null) h = `<span class="p">${pct(L.risk[i])}</span>`; if (L.use === 'xray' ? L.target === i : !L.use && L.go && L.best.includes(i)) c += ' best'; lab += ', ' + t('risk', num(Math.round(L.risk[i] * 100))); }
    }
    return `<button data-i="${i}" class="${c}${i === fresh ? ' new' : ''}" ${canEdit || canOpen && !o && !(scan && pk !== null) ? '' : 'disabled'} aria-label="${t('cell', num((i / 5 | 0) + 1), num(i % 5 + 1))}, ${lab}">${h}</button>`;
  }).join('');

  const info = k => { const v = G.net, wins = t('wins', num(G.wins[k]));
    if (v && v.started && !v.online[k]) return t('off'); if (g.phase === 'hide') return isNet && v.hidden[k] ? t('ready') : wins;
    if (g.done[k]) return g.done[k] === 'bust' ? t('boomed') : t('ran', num(g.bag[k] * E.mult(g)));
    return [g.used[k] ? t('bag', num(g.bag[k])) : '', g.armed[k] ? t('armed') : ''].filter(Boolean).join(' · ') || wins; };
  const bar = k => { const on = st === 'raid' && k === thief || st === 'watch' && k === thief && !g.done[k] || ['hide', 'cover', 'ready'].includes(st) && k === G.who, b = bub[k] && bub[k].till > Date.now() ? bub[k] : null;
    return `<div class="bar panel ${k} ${on ? 'on' : ''} ${fresh >= 0 && k === thief && g.done[k] === 'bust' ? 'hurt' : ''}">${pic('c' + k)}<div><b>${nm(k)}${isNet && k === m ? t('you') : ''}</b><small>${info(k)}</small></div><div class="coins">${pic('coin')}<span id="sc${k}">${num(shown[k])}</span></div><div class="mini" role="img" aria-label="${esc(t('vault', who(k)))}">${g.open[k].map(o => `<i class="${o ? ['o', 'g', 'x'][o.t] : ''}"></i>`).join('')}</div>${b ? `<div class="say" role="status">${t('taunts')[b.k]}</div>` : ''}</div>`; };
  const alone = st === 'hide' && !isNet; $('up').hidden = alone; $('up').innerHTML = bar(opp(m)); $('down').innerHTML = bar(alone ? G.who : m);
  $('round').textContent = g.phase === 'hide' ? '' : golden ? t('golden') + ' ×' + num(2) : t('round', num(g.round), num(g.rounds));
  $('stage').innerHTML = stage(T, L);

  // ---- جلوه‌ها ----
  if (fresh >= 0) {
    const o = view[fresh], el = $('board').children[fresh], [x, y] = FX.mid(el), bag = $('bagn') || $('sc' + thief), up = 2 ** (g.used[thief] / 6);
    if (o.t === 2) { FX.boom(x, y); if (g.done[thief] !== 'bust') FX.banner(t('shield') + '!', G.mode === 'hot' || thief === m ? t('saved') : ''); }
    else if (o.t === 1) { FX.burst(x, y, 22, ['#8fe8ff', '#fff', '#2ab8ff'], 'gem', 330, .8, 500); FX.fly(el, bag, 3, 'gem'); FX.snd([660 * up, 880 * up, 1175 * up]); }
    else { FX.fly(el, bag, 1, 'coin'); FX.snd([392 * up]); }
    if ($('bagn')) $('bagn').classList.add('bump');
  }
  for (const k of ['a', 'b']) if (shown[k] !== g.score[k]) {
    const from = shown[k], e = $('sc' + k); shown[k] = g.score[k];
    FX.count(e, from, g.score[k], num); FX.fly($('stage'), e, Math.min(12, g.score[k] - from), 'coin'); setTimeout(() => FX.snd([784, 988]), 420);
    if (g.full[k]) FX.banner(t('perfect'), '+' + num(E.BONUS * E.mult(g)));
  }
  if (entered && (st === 'raid' || st === 'watch' && G.mode === 'solo')) FX.door();
  if (g.phase === 'raid' && g.round !== lastRound) { lastRound = g.round; golden ? FX.banner(t('golden'), t('x2'), true) : FX.banner(t('rnd', num(g.round))); }
  if (entered && st === 'end') { const good = g.winner !== 'draw' && (G.mode === 'hot' || g.winner === m); if (good) FX.party(); FX.snd(good ? [523, 659, 784, 1047] : [392, 330, 262]); }
}
function result(k) { const g = G.g, c = num(g.bag[k] * E.mult(g)); return g.done[k] === 'bust' ? (g.lost[k] ? t('burnt', nm(k), num(g.lost[k])) : t('boom', nm(k))) : t(g.full[k] ? 'heist' : 'fled', nm(k), c); }
function stage(T, L) {
  const g = G.g, st = G.step, v = G.net, k = v ? v.side : G.who, timer = v ? '<div id="time"><i id="fill"></i></div>' : '', dim = 'disabled style="filter:grayscale(.7)"', row = x => `<div class="row">${x}</div>`;
  const chat = v ? `<div class="chat">${t('taunts').map((x, i) => `<button data-taunt="${i}">${x}</button>`).join('')}</div>` : '';
  if (st === 'lobby') return `<h2>${t('wait')}</h2>` + (v.quick ? `<p>${t('waitq')}</p>` : `<p>${t('waitc')}</p><div class="f big" dir="ltr" style="font-size:58px;letter-spacing:.08em;color:var(--gold)">${esc(v.code)}</div>`);
  if (st === 'cover') return `<h2>${t('cover', nm(k))}</h2><p>${t('coverp', nm(opp(k)))}</p>${row(btn('cover', t('coverb'), 'gold'))}`;
  if (st === 'hide') {
    if (v && v.hidden[k]) return `<h2>${t('waitx', nm(opp(k)))}</h2>${timer}<p>${t('locked')}</p>${chat}`;
    const ok = !left(draft, 1) && !left(draft, 2);
    return `<h2>${t('lay')}</h2>${timer}<div class="tools">${[1, 2].map(q => `<button data-tool="${q}" aria-pressed="${tool === q}">${pic(q === 1 ? 'gem' : 'bomb')}${t(q === 1 ? 'gem' : 'bomb')}: ${num(left(draft, q))}</button>`).join('')}</div>${row(btn('random', t('rand')) + btn('clear', t('clear'), 'flat'))}${row(btn('lock', t(ok ? 'lock' : 'more'), 'gold', ok ? '' : dim))}`;
  }
  if (st === 'ready') return `<h2>${t('go', nm(k))}</h2><p>${t('gop', nm(T))}</p>${row(btn('go', t('gob'), 'gold'))}`;
  const loot = (x, l) => `<div class="loot ${g.bag[x] >= 8 ? 'hot' : ''}"><span class="f" style="font-size:24px">${l}: <span id="bagn">${num(g.bag[x])}</span>${E.isFinal(g) ? ` ×${num(2)}` : ''}</span><span class="keys" role="img" aria-label="${t('keys', num(E.KEYS - g.used[x]))}">${Array.from({ length: E.KEYS }, (_, i) => `<svg class="${i < g.used[x] ? 'u' : ''}"><use href="#key"/></svg>`).join('')}</span></div>`;
  if (st === 'raid') {
    const n = E.KEYS - g.used[k], tl = g.tools[k], use = L && L.use;
    const hint = scan ? t('scan') : L ? (use === 'shield' ? t('lsh') : use === 'xray' ? t('lxr') : L.go ? t('lgo', num(Math.round(L.risk[L.best[0]] * 100))) : t('lrun')) : !g.used[k] ? t('first', nm(T)) : n === 1 ? t('last1') : t('next1', num(n));
    return `${timer}${loot(k, t('bagl'))}<p class="${L || scan ? 'lens' : n === 1 ? 'full' : ''}">${hint}</p><div class="kit"><button data-act="shield" class="${g.armed[k] ? 'sel' : use === 'shield' ? 'tip' : ''}" ${tl.shield ? '' : 'disabled'}>${pic('shield')}${t('shield')}</button><button data-act="ray" class="${scan ? 'sel' : use === 'xray' ? 'tip' : ''}" ${tl.xray ? '' : 'disabled'}>${pic('ray')}${t('ray')}</button><button data-act="lens" aria-pressed="${lensOn}" class="${lensOn ? 'sel' : ''}">${pic('lens')}${t('lens')}</button></div>${row(btn('bank', t('run'), 'gold', g.used[k] ? '' : dim))}${chat}`;
  }
  if (st === 'watch') { const x = opp(T); if (v && g.done[x]) return `${timer}<h2>${result(k)}</h2><h2>${result(x)}</h2>`; return `${timer}${v ? `<p>${result(k)}</p>` : ''}<h2>${t('steal', nm(x))}</h2>${loot(x, t('theirs'))}${chat}`; }
  if (st === 'after') return v ? `${timer}<h2>${result(k)}</h2><h2>${result(opp(k))}</h2>${chat}` : `<h2>${result(k)}</h2>${row(btn('next', g.phase === 'end' ? t('res') : g.phase === 'between' ? t('nextr') : t('turn', nm(opp(k))), 'gold'))}`;
  const card = s => `<div class="${s}"><b>${nm(s)}</b><p>${t('coins', num(g.score[s]))}</p><p>${t('st', num(g.open[opp(s)].filter(o => o && o.t === 1).length), num(g.busts[s]))}</p><p>${t('best', num(g.best[s]))}</p></div>`;
  return `<h2 style="font-size:38px;color:var(--gold)">${g.winner === 'draw' ? t('draw') : t('won', nm(g.winner))}</h2>${v && v.forfeit ? `<p>${t('idle', nm(v.forfeit))}</p>` : ''}<div class="stat">${card('a')}${card('b')}</div>${row(v && v.rematch[v.side] ? `<p>${t('wr')}</p>` : btn('again', t(v && v.rematch[opp(v.side)] ? 'rr' : 'again'), 'gold'))}`;
}

$('board').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const i = +b.dataset.i;
  if (G.step === 'raid') return tap(i);
  if (draft[i]) { draft[i] = 0; FX.snd([300]); }
  else { if (!left(draft, tool)) tool = 3 - tool; if (left(draft, tool)) { draft[i] = tool; FX.snd([tool === 1 ? 660 : 220]); } if (!left(draft, tool) && left(draft, 3 - tool)) tool = 3 - tool; }
  draw(); $('board').children[i].classList.add('new');
};
$('stage').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.tool) { tool = +d.tool; return draw(); } if (d.taunt) return post('taunt', { k: +d.taunt });
  ({ cover: () => go('hide'), random() { draft = E.randomLayout(); draw(); }, clear() { draft = blank(); draw(); }, lock: lockIn, go: () => go('raid'), bank: flee, shield: arm,
    ray() { scan = !scan; draw(); }, lens() { lensOn = !lensOn; draw(); }, next, again() { G.mode === 'net' ? post('rematch', {}) : start(G.lv, G); } })[d.act]();
};
$('main').onclick = () => start('hot'); $('easy').onclick = () => start('easy'); $('pro').onclick = () => start('pro');
function quit() { if (net) { net.ctl.abort(); net = null; try { sessionStorage.removeItem('almas'); } catch {} } clearInterval(tick); wipe(); G = null; $('err').textContent = ''; draw(); }
$('quit').onclick = quit;

// ---------- آنلاین (فقط وقتی server.js اجراست) ----------
async function call(name, body, auth) {
  let r, j; try { r = await fetch('api/' + name, { method: 'POST', headers: { 'content-type': 'application/json', ...(auth ? { authorization: 'Bearer ' + auth } : {}) }, body: JSON.stringify(body) }); j = await r.json(); } catch { throw Error(t('e').net); }
  if (!r.ok) throw Error(t('e')[j.error] || t('e').net); return j;
}
const post = (n, b) => net && G && G.net ? call(n, { ...b, game: G.net.game }, net.auth).catch(() => {}) : Promise.resolve();
async function enter(name, body) { $('err').textContent = ''; try { const j = await call(name, { name: $('nn').value, ...body }); listen(j.code + '.' + j.token); } catch (e) { $('err').textContent = e.message; } }
$('quick').onclick = () => enter('quick', { rounds }); $('create').onclick = () => enter('create', { rounds }); $('join').onclick = () => enter('join', { code: $('code').value });
async function listen(auth) {
  const cur = net = { auth, ctl: new AbortController() }; try { sessionStorage.setItem('almas', auth); } catch {}
  while (net === cur) {
    try {
      const r = await fetch('api/stream', { headers: { authorization: 'Bearer ' + auth }, signal: cur.ctl.signal });
      if (r.status === 401) { quit(); $('err').textContent = t('e').closed; return; }
      if (!r.ok) throw 0;
      const rd = r.body.pipeThrough(new TextDecoderStream()).getReader(); let buf = '';
      for (;;) { const { value, done } = await rd.read(); if (done) break; buf += value; const ls = buf.split('\n'); buf = ls.pop(); for (const l of ls) if (l && net === cur) sync(JSON.parse(l)); }
    } catch (e) { if (e instanceof TypeError === false && e !== 0 && e.name !== 'AbortError') console.error(e); }
    if (net === cur) await new Promise(r => setTimeout(r, 1200));
  }
}
function sync(v) {
  const g = v.g, m = v.side;
  if (!G || G.game !== v.game) { const joined = !G; wipe(); if (joined) { shown = { ...g.score }; for (const s of ['a', 'b']) said[s] = v.taunt[s] ? v.taunt[s].at : 0; } }
  if (g.layout[m] && g.phase === 'hide') draft = g.layout[m].slice();
  G = { mode: 'net', names: v.names, wins: v.wins, g, net: v, game: v.game, who: m, step: !v.started ? 'lobby' : g.phase === 'hide' ? 'hide' : g.phase === 'end' ? 'end' : g.phase === 'between' ? 'after' : g.done[m] ? 'watch' : 'raid' };
  clearInterval(tick); const end = performance.now() + (v.left || 0), fill = () => { const x = $('fill'); if (x) x.style.width = Math.max(0, Math.min(100, 100 * (end - performance.now()) / v.span)) + '%'; };
  draw(); for (const s of ['a', 'b']) if (v.taunt[s] && v.taunt[s].at !== said[s]) { said[s] = v.taunt[s].at; bubble(s, v.taunt[s].k); }
  if (v.left !== null) { fill(); tick = setInterval(fill, 100); }
}
fetch('api/health').then(r => r.ok ? r.json() : 0).then(j => {
  if (!j || j.game !== 'almas') return; $('online').hidden = false; $('names').hidden = true; $('main').className = ''; $('main').style.cssText = 'font-size:19px;min-height:48px';
  let a; try { a = sessionStorage.getItem('almas'); } catch {} if (a) listen(a);
}).catch(() => {});

// نگه‌داشتن بازی هنگام به‌روزرسانی صفحه
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ v: 'almas2', G: G && G.mode !== 'net' ? G : null, draft, a: $('na').value, b: $('nb').value }));
const boot = d => { if (!d || d.v !== 'almas2') return; $('na').value = d.a || ''; $('nb').value = d.b || ''; if (d.G && !G) { G = d.G; shown = { ...G.g.score }; lastRound = G.g.round; lastStep = G.step; draft = d.draft || blank(); draw(); if (G.step === 'watch') bot = setTimeout(botMove, 1300); } };
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
}
