// Страница Potuzhno Center. Всё, что она рассказывает, стоит в самом HTML; отсюда приходят живая картина, свет на полосах, настоящее окно центра и свежие числа из списка игр.
import { Loop, calm } from './motion.js';
import { Scene } from './scene.js';
import * as WORLDS from './worlds.js';
import { details } from './site-details.js';
import { light } from './site-light.js';
import { LAST } from './last.js';

const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)], make = (tag, cls = '') => { const e = document.createElement(tag); if (cls) { e.className = cls; } return e; };
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const said = new URLSearchParams(location.hash.slice(1)), html = document.documentElement, idle = window.requestIdleCallback || ((f) => setTimeout(f, 300));
const seen = (e, f, margin = '0px', part = 0) => { const o = new IntersectionObserver((list) => { for (const x of list) { if (x.isIntersecting) { o.disconnect(); f(); } } }, { rootMargin: margin, threshold: part }); o.observe(e); };                                    // один раз, когда показалось
const S = '\u00a0', loop = new Loop(frame), work = new Set(); function frame(t) { let more = false; for (const f of work) { more = f(t) || more; } return more; }

// Косой лоскут и рамка: указатель и клавиатура живут на настоящей кнопке, видимые копии повторяют ----------------------------------------------------------------
function mirror(real, copies) {
	const both = (c, on) => { for (const b of copies) { b.classList.toggle(c, on); } };
	for (const [k, c, on] of [['pointerenter', 'hot', 1], ['pointerleave', 'hot', 0], ['pointerleave', 'down', 0], ['pointerdown', 'down', 1], ['pointerup', 'down', 0], ['pointercancel', 'down', 0], ['blur', 'ring', 0]]) { real.addEventListener(k, (e) => { if (c !== 'hot' || e.pointerType !== 'touch') { both(c, !!on); } }); }
	real.addEventListener('focus', () => both('ring', real.matches(':focus-visible')));
}

// Полоса под картиной. Свет лежит на выбранном слове и переезжает, как вагон: голова тянется, хвост догоняет; буквы меняют цвет точно на краю -------------------------------------
class Sill {
	constructor(e, pick) {
		const real = $('.row', e); this.e = e; this.pick = pick; this.real = $$('button', real); this.at = 0; this.a = loop.move(0); this.b = loop.move(0);
		this.rows = ['warm', 'cool'].map((kind) => { const l = make('div', kind), r = real.cloneNode(true); l.setAttribute('aria-hidden', 'true'); for (const b of $$('button', r)) { const s = make('span', 'pad'); s.innerHTML = b.innerHTML; b.replaceWith(s); } l.append(r); e.prepend(l); return r; }); this.warm = this.rows[0].parentElement; real.classList.add('hands');
		this.real.forEach((b, i) => { mirror(b, this.rows.map((r) => r.children[i])); b.addEventListener('click', () => this.go(i)); b.setAttribute('aria-pressed', String(!i)); }); real.addEventListener('scroll', () => { for (const r of this.rows) { r.scrollLeft = real.scrollLeft; } this.lay(true); }, { passive: true });
		if (matchMedia('(hover: hover)').matches) { e.addEventListener('pointermove', (p) => { const r = e.getBoundingClientRect(); e.style.setProperty('--x', `${(p.clientX - r.left).toFixed(0)}px`); e.style.setProperty('--y', `${(p.clientY - r.top).toFixed(0)}px`); }, { passive: true }); }
		this.draw = this.draw.bind(this); new ResizeObserver(() => this.lay(true)).observe(e); seen(e, () => { this.lit = true; work.add(this.draw); this.lay(); }, '0px', .7);
	}
	lay(still) {
		const h = this.e.clientHeight, b = this.real[this.at]; if (!this.lit || !b.offsetWidth) { return; } const x = this.e.getBoundingClientRect().left, r = b.getBoundingClientRect(), [l, k] = [r.left - x, r.right - x]; this.k = h * .134;
		if (still) { this.a.set(l); this.b.set(k); } else { if (!this.warm.style.clipPath) { this.a.set(l); this.b.set(l); } const right = l > this.a.v; this.a.go(l, right ? 600 : 440); this.b.go(k, right ? 440 : 600); } loop.ask();
	}
	draw(t) { const a = this.a.at(t), b = this.b.at(t), k = this.k, p = b - a > .5 ? `polygon(${(a + k).toFixed(1)}px 0,${(b + k).toFixed(1)}px 0,${(b - k).toFixed(1)}px 100%,${(a - k).toFixed(1)}px 100%)` : 'polygon(0 0,0 0,0 0,0 0)'; if (p !== this.p) { this.warm.style.clipPath = this.p = p; } }
	go(i) { if (i === this.at) { return; } const way = i > this.at ? 1 : -1; this.at = i; this.real.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i))); this.real[i].scrollIntoView({ block: 'nearest', inline: 'nearest' }); this.lay(); this.pick(i, way); }
}
// Картина сменяется под тем же косым краем, что и свет на полосе
function wipe(box, next, way) {
	const old = $('.on', box); box.run?.finish(); if (!next || next === old) { return; } if (next.dataset.src) { next.src = next.dataset.src; delete next.dataset.src; } next.loading = 'eager'; box.want = next;
	next.decode().catch(() => {}).then(() => {
		if (box.want !== next) { return; } const now = $('.on', box); if (now === next) { return; } const done = () => { now?.classList.remove('on'); next.classList.remove('next'); next.classList.add('on'); box.run = null; }; if (calm.matches) { done(); return; }
		const w = box.clientWidth, h = box.clientHeight, k = h * .268, poly = (a, b) => ({ clipPath: `polygon(${a}px 0,${b}px 0,${b - k}px 100%,${a - k}px 100%)` }); next.classList.add('next'); box.run = next.animate(way > 0 ? [poly(-1, 0), poly(-1, w + k)] : [poly(w + k, w + k + 1), poly(-1, w + k + 1)], { duration: 640, easing: 'cubic-bezier(.62,.02,.12,1)' }); box.run.onfinish = done;
	});
}

// Игры: что вышло, у того картина ясная и на полосе можно выбирать; что ещё делается, то не в фокусе -----------------------------------------------------------------------
const games = $$('.game').map((e) => { const box = $('.shots', e), shots = $$('img:not(.blur)', box), s = $('.sill button', e) && new Sill($('.sill', e), (i, way) => wipe(box, shots[i], way)); const g = { e, id: e.dataset.game, shots, sill: s, wake() { for (const i of shots) { if (i.dataset.src) { i.src = i.dataset.src; delete i.dataset.src; } } } }; seen(e, () => { if (!e.classList.contains('soon')) { idle(() => g.wake()); } }, '400px'); return g; });
const COUNT = ['Все четыре ещё делаются.', 'Одна уже готова, три ещё делаются.', 'Две уже готовы, две ещё делаются.', 'Три уже готовы, одна ещё делается.', 'Все четыре уже готовы.'];
function status(out) { for (const g of games) { if (g.id in out) { g.e.classList.toggle('soon', !out[g.id]); if (out[g.id]) { g.wake(); g.sill?.lay(true); } } } $('#count').textContent = COUNT[games.filter((g) => !g.e.classList.contains('soon')).length]; }

// Первая картина живая: тот же холм, что в центре. Пока страницу читают с начала, солнце чуть приподнимается; нажали «Скачать», встаёт совсем. Внизу страницы на том же холме уже день. ----
const now = { w: 0, h: 0, S: 1, id: 'strategiya', day: .08, night: 0, blur: 0, sun: [0, 0, 0], shown: 0, deg: .01, mid: [0, 0], move: [0, 0], calm: calm.matches }, view = () => now, parts = {};
const DAWN = .08, MORNING = .125, day = loop.move(Number(said.get('day') || DAWN)), px = loop.move(0), py = loop.move(0); let scene = null, land = null, host = null, dirty = false, up = false;
const span = (w) => w.span ??= w.plans.filter((p) => p.box).reduce(([a, b, c], p) => { const m = Math.abs(p.move || 0) * 1.3; return [Math.max(a, p.box[0] + m), Math.min(b, p.box[2] - m), Math.min(c, p.box[1] + m)]; }, [-90, 90, 90]);                                    // докуда картина закрыта со всех сторон
// Слова первого экрана стоят в небе, поэтому горизонт опущен: на широком экране имя слева, рассказ справа, под ними горы, танк и река; на телефоне всё столбиком над землёй.
// Докуда доходят слова первого экрана: под ними должно остаться тёмное небо, поэтому в низком окне горизонт опускается
let foot = 0, footed = ''; function words(h) { const key = `${innerWidth} ${h}`; if (key !== footed && !up) { footed = key; const f = $('#dawn').getBoundingClientRect(); foot = $('.hello .act').getBoundingClientRect().bottom - f.top; } return foot; }
const TANK = -1.9; function lens(w, h, d) {
	if (host.id === 'mini') { const per = w / 10.4, mx = w * .46 - TANK * per; return { per, mx, my: Math.max(h * .62, h * .99 + span(land)[2] * per), sx: (w - mx) / per - .9, high: lerp(-.9, 2.6, clamp(d)), orb: land.orb * 1.1 }; }                                                                                                       // TANK: середина танка, градусы вправо от середины сцены
	const tall = w < 900 || w < h, [a, b, low] = span(land), v = land.view, per = tall ? Math.max(h / (v.v * 2.05), w / (b - a)) : Math.max(h / (v.v * 1.12), w / (b - a)), mx = tall ? w * .5 - TANK * per : clamp(v.x * w, w - b * per, -a * per), noon = host.id === 'noon', my = Math.max(h * (tall ? .70 : noon ? .74 : .66), h * .99 + low * per, noon ? 0 : Math.min(h * .72, words(h) + 3.2 * per));
	const day = clamp(d), edge = (w - mx) / per; return { per, mx, my, sx: tall ? edge - .7 + 1.2 * (1 - step(.3, .8, day)) : Math.min(land.sun[0], edge - 1.1), high: noon ? 2.5 : day < MORNING ? lerp(-.30, .15, (day - DAWN) / (MORNING - DAWN)) : lerp(.15, tall ? 2.4 : 1.3, (day - MORNING) / (1 - MORNING)), orb: land.orb * (tall ? 1.2 : 1) };
}
function paint() {
	const w = host.clientWidth, h = host.clientHeight; if (!w || !h) { return; } const S = Math.min(2, devicePixelRatio || 1) * quality.k, v = land.view, d = host.id === 'noon' ? 1 : host.id === 'mini' ? mini.day.v : day.v, { per, mx, my, sx, high, orb } = lens(w, h, d);
	if (scene.canvas.parentElement !== host || parts.shine && host.id !== 'mini' && parts.shine.parentElement !== host) { host.prepend(scene.canvas); if (parts.shine && host.id !== 'mini') { host.append(parts.shine); } host.classList.add('on'); } scene.size(Math.round(w * S), Math.round(h * S), 0);
	const shot = { world: land, day: d, sun: [sx, high], deg: 1 / per, mid: [mx, my], move: [px.v, py.v], orb, cover: host.id === 'mini' && d < .985 ? [lerp(v.hf * .62, -v.hf * .72, step(.70, .985, d)), .46, 2.6, .10] : undefined }; if (host.id === 'noon' && gone.v < 1) { shot.cover = [lerp(v.hf * .62, -v.hf * .72, gone.v), .62, 2.6, .10]; }
	const t = performance.now(), probe = t - looked > 120 || !moves.some((m) => m.live); if (probe) { looked = t; } scene.draw(shot, S, probe);
	Object.assign(now, { w, h, S, day: d, sun: [mx + sx * per, my - high * per, orb * per], shown: 1, deg: 1 / per, mid: [mx, my], move: shot.move, calm: calm.matches, mist: host.id === 'dawn' ? '#d3dce6' : '', mistTop: host.id === 'noon' ? '#f6efe2' : '' }); if (probe && host.id === 'dawn') { ink(w, h); }
}
// Слова первого экрана белые, пока небо тёмное, и тёмные, когда рассвело: меряем под каждым куском, крупным словам хватает меньшей разницы
let white = true; function ink(w, h) {
	const f = host.getBoundingClientRect(); let a = 99, b = 99; const each = []; for (const e of $$('.hello [data-ink]')) { const r = e.getBoundingClientRect(), m = scene.light(clamp((r.left - f.left) / w), clamp((r.top - f.top) / h), clamp((r.right - f.left) / w), clamp((r.bottom - f.top) / h))[1], big = parseFloat(getComputedStyle(e).fontSize) >= 24 ? 1.5 : 1, x = 1.05 / (m + .05), y = (m + .05) / .0513; a = Math.min(a, x * big); b = Math.min(b, y * big); each.push([+x.toFixed(2), +y.toFixed(2)]); }
	now.read = each; const next = day.v < .4 || (white ? a * 1.3 > b : a > b * 1.3); if (next !== white) { white = next; $('.hello').style.color = white ? '' : '#060a10'; html.style.setProperty('--air', white ? '#fff' : '#060a10'); }
}
// Не успевает рисовать движение, считает мельче; остановилось, рисует один раз в полную силу
const quality = { low: 1, k: 1, slow: 0, last: 0, see(t, rides) {
	const d = t - this.last; this.last = t; if (said.has('full')) { return false; } if (rides && d < 200) { this.slow = d > 25 ? this.slow + 1 : Math.max(0, this.slow - .34); if (this.slow > 14 && this.low > .6) { this.low = Math.max(.6, this.low * .8); this.slow = -20; } }
	if (rides) { this.still = 0; } else { this.still ||= t; } const k = rides || t - this.still < 160 ? this.low : 1; if (k === this.k) { return !rides && k < 1; } this.k = k; dirty = true; return !rides && k < 1;
} };
function hill(t) { if (!host) { return false; } const rides = moves.some((m) => m.live); for (const m of moves) { m.at(t); } const more = quality.see(t, rides); if (rides || dirty) { dirty = false; paint(); } return host.id !== 'mini' && !!parts.light?.draw(t) || more; }
function glow() {                                                                                                                                       // живой свет и туман по краю: site-light.js. Холст один, он переезжает вместе со сценой
	const c = make('canvas', 'shine'); c.setAttribute('aria-hidden', 'true'); try { parts.light = light({ canvas: c, view }); parts.shine = c; } catch (x) { console.warn(x?.message || x); return; }
	Promise.resolve(parts.light.ready).then((ok) => { if (ok) { for (const f of $$('#dawn, #noon')) { f.classList.add('fog'); } } }); dirty = true; loop.ask();
}
// Нет видеокарты: на том же месте готовый снимок
function still() { for (const f of $$('.hill')) { const i = make('img'); i.alt = ''; i.src = innerWidth < 900 ? f.dataset.tall : f.dataset.wide; f.append(i); } }
const spots = () => ['#dawn', '#mini', '#noon'].map((q) => $(q)).filter(Boolean), mini = { day: loop.move(0), edge: loop.move(0) }, gone = loop.move(0), moves = [day, px, py, gone, mini.day]; let looked = 0;
async function live() {
	const c = make('canvas', 'live'); c.setAttribute('aria-hidden', 'true'); try { scene = new Scene(c); scene.hold = 'strategiya'; await scene.ready?.(); land = await scene.load('strategiya', WORLDS.strategiya); } catch (e) { console.warn(e?.message || e); scene = null; still(); return; }
	const at = new Map(), look = new IntersectionObserver((list) => { for (const x of list) { at.set(x.target, x.isIntersecting); } const next = spots().find((e) => at.get(e)) || null; if (next !== host) { host = next; } if (host) { dirty = true; loop.ask(); } }); live.watch = (e) => { look.observe(e); new ResizeObserver(() => { dirty = true; loop.ask(); }).observe(e); }; spots().forEach(live.watch); seen($('#noon'), () => { gone.go(1, 5200); }, '0px', .45);
	work.add(hill); if (said.get('parts') !== 'no') { glow(); } if (!up && !said.has('day')) { day.go(MORNING, 7000); }                                                                                                   // пока читают имя, солнце выходит из-за реки
	if (matchMedia('(hover: hover)').matches) { addEventListener('pointermove', (e) => { if (!host || calm.matches || e.pointerType === 'touch') { return; } px.go((clamp(e.clientX / innerWidth) - .5) * 2, 620); py.go((clamp(e.clientY / innerHeight) - .5) * 1.1, 620); const r = host.getBoundingClientRect(); parts.light?.point(e.clientX - r.left, e.clientY - r.top); }, { passive: true }); }
	c.addEventListener('webglcontextlost', () => { for (const f of $$('.hill')) { f.classList.remove('on', 'fog'); $$('canvas', f).forEach((x) => x.remove()); } host = null; look.disconnect(); still(); });
}
function rise() { up = true; day.go(1, 2600); loop.ask(); }

// Настоящее окно центра. Слова рядом показывают в нём то, о чём говорят, и загораются сами, когда это же случается в окне ---------------------------------------------------------
const SHOW = { install: [{ state: 'work', step: 'load', share: 0 }], update: [{ state: 'old' }, 1300, { state: 'work', step: 'load', share: 0 }], resume: [{ state: 'broken', fault: 'line', share: .44 }], mend: [{ state: 'work', step: 'check', share: 0 }] };
const press = (li) => { const h = $('h3', li), b = make('button'); b.type = 'button'; b.textContent = h.textContent; h.replaceChildren(b); return b; };
// На телефоне окно не поместится. Там его главное: картина, полоса и одна кнопка, солнце встаёт так же
function small(e, items) {
	$('#center .lead').textContent = 'Так центр ставит игру. Нажми «Установить» и посмотри. Здесь это только показ, ничего не скачается.'; e.classList.add('small'); e.replaceChildren(Object.assign(make('div', 'frame hill'), { id: 'mini' }), make('div', 'sill')); const bar = $('.sill', e), row = () => { const d = make('div', 'row'); d.innerHTML = '<p><b>Стратегия</b><small></small></p><strong></strong>'; return d; }, layers = ['cool', 'warm'].map((k) => { const l = make('div', k), r = row(); l.setAttribute('aria-hidden', 'true'); l.append(r); bar.append(l); return r; }), b = make('button', 'hands'); b.type = 'button'; bar.append(b);
	let run = 0; const say = (word, facts, share) => { for (const r of layers) { $('strong', r).textContent = word; $('small', r).textContent = facts; } b.setAttribute('aria-label', `${word}. ${facts}`); if (share !== undefined) { mini.day.go(share < 1 ? .02 + share * .9 : 1, 420); mini.edge.go(share, 420); } loop.ask(); }, wait = (ms) => new Promise((r) => setTimeout(r, ms)), mark = (n) => { for (const li of items) { li.classList.toggle('now', li.dataset.show === n); } };
	const load = async (me, from, to, ms) => { const t0 = performance.now(); for (;;) { const x = Math.min(to, from + (performance.now() - t0) / ms); if (run !== me) { return false; } say('Ставится', `${Math.floor(x * 100)}${S}%`, x); if (x >= to) { return true; } await wait(100); } };
	const show = { async install(me) { if (await load(me, 0, 1, 7000)) { say('Играть', 'Готово', 1); } }, async update(me) { say('Обновить', `${Math.round(LAST.more / 1e6)}${S}МБ`, .75); await wait(1400); if (run === me && await load(me, .75, 1, 6000)) { say('Играть', 'Обновлена', 1); } }, async resume(me) { if (!await load(me, .2, .44, 5000)) { return; } say('Нет связи', 'Продолжится сама', .44); await wait(1900); if (run === me && await load(me, .44, 1, 5000)) { say('Играть', 'Готово', 1); } }, async mend(me) { say('Проверка', 'Файлы игры', 1); await wait(1700); if (run === me) { say('Играть', 'Файлы в порядке', 1); } } }, go = (n) => { mark(n); show[n](++run); };
	work.add((t) => { const h = bar.clientHeight, k = h * .134, x = mini.edge.at(t) * (bar.clientWidth + 2 * k) - k; bar.children[1].style.clipPath = `polygon(-99px 0,${(x + k).toFixed(1)}px 0,${(x - k).toFixed(1)}px 100%,-99px 100%)`; return false; });
	b.addEventListener('click', () => go('install')); for (const li of items) { press(li).addEventListener('click', () => { go(li.dataset.show); e.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'instant' : 'smooth' }); }); } say('Установить', `${dec(LAST.load / 1e9)}${S}ГБ`, 0); live.watch?.($('#mini'));
}
function pane() {
	const e = $('#pane'), items = $$('.does li'); if (innerWidth < 760) { small(e, items); return; } const f = make('iframe'); f.title = 'Окно Potuzhno Center, показ'; f.src = `${location.protocol === 'file:' ? encodeURI('Рассвет.html') : e.dataset.center || 'index.html'}#in=1&game=strategiya&rate=190e6${$('#liniya').classList.contains('soon') ? '' : '&open=1'}`; e.append(f); f.addEventListener('load', () => $('img', e)?.remove(), { once: true });
	new ResizeObserver(() => { f.style.transform = `scale(${e.clientWidth / 1240})`; }).observe(e); let told = 0, by = ''; const mark = (name) => { for (const li of items) { li.classList.toggle('now', li.dataset.show === name); } }, say = (show) => f.contentWindow.postMessage({ show }, '*');
	for (const li of items) { press(li).addEventListener('click', () => { const [a, ms, z] = SHOW[li.dataset.show]; clearTimeout(told); by = li.dataset.show; mark(by); say(a); if (z) { told = setTimeout(() => say(z), ms); } }); }
	addEventListener('message', (m) => { if (m.source !== f.contentWindow || !m.data?.center) { return; } const { center: s, step: k } = m.data, name = s === 'broken' ? 'resume' : s === 'old' ? 'update' : s === 'work' && k === 'check' ? 'mend' : s === 'work' ? by || 'install' : ''; if (name) { by = by && s === 'work' ? by : name; mark(by); } else if (s === 'absent') { by = ''; mark(''); } });
}

// Туман страницы светлеет к низу; верхняя строка берёт тот цвет, что сейчас под ней
const FOG = [[0, 211, 220, 230], [.10, 216, 222, 230], [.26, 223, 224, 228], [.46, 232, 226, 224], [.70, 240, 231, 221], [1, 246, 239, 226]]; let foggy = '';
function tint() { const r = $('#page').getBoundingClientRect(), t = clamp(-r.top / r.height); let i = 0; while (i < FOG.length - 2 && t > FOG[i + 1][0]) { ++i; } const [a, b] = [FOG[i], FOG[i + 1]], k = (t - a[0]) / (b[0] - a[0]), c = `rgb(${[1, 2, 3].map((n) => Math.round(lerp(a[n], b[n], k))).join(' ')})`; if (c !== foggy) { foggy = c; html.style.setProperty('--fog', c); } }
addEventListener('scroll', tint, { passive: true }); tint();

// Свежее из списка игр: первая строка подпись, дальше имена, что вышло, размер, версия и ссылка на программу ------------------------------------------------------------------------------
const dec = (n) => n.toFixed(1).replace('.0', '').replace('.', ','), parse = (t) => JSON.parse(t.slice(t.indexOf('\n'))), get = (f) => fetch(f).then((r) => r.ok ? r.text() : Promise.reject(new Error(r.status)));
async function fresh() {
	if (!/^http/.test(location.protocol)) { return; } let l; try { l = parse(await get('catalog.list')); } catch { return; } const c = l.center || {}, list = l.games || [];
	status(Object.fromEntries(list.map((g) => [g.id, !!(g.kind === 'files' ? g.release : g.kind === 'roblox' ? g.place : g.link)])));
	if (c.link) { for (const a of $$('[data-get]')) { a.href = c.link; } } if (c.size) { for (const e of $$('[data-size]')) { e.textContent = `${Math.round(c.size / 1e6)}${S}МБ`; } } if (c.version) { $('#version').textContent = `Версия ${c.version}${c.date ? `, ${c.date.replace(' ', S)}` : ''}`; }
	const game = list.find((g) => g.id === 'strategiya'); if (game?.release) { idle(async () => { try { const m = parse(await get(game.release)), n = m.files.reduce((a, f) => a + f.size, 0); for (const e of $$('[data-disk]')) { e.textContent = `${dec(n / 1e9)}${S}ГБ`; } } catch {} }); }
}

// Начало ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
status({}); if (said.has('open')) { status({ liniya: true }); } fresh(); seen($('#pane'), pane, '700px'); requestAnimationFrame(() => requestAnimationFrame(live));
window.view = view; details({ view, on: (what) => { if (what === 'get') { rise(); } } });
