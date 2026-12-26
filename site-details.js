// Детали страницы: кнопка «Скачать», верхняя строка, проба предупреждения Windows, вопросы, телефон, значок вкладки.
// Разметка обычная и понятная без скриптов, модуль находит метки и оживляет их:
//   <a data-get href="PotuzhnoCenter.exe" download>Скачать для Windows</a>     сколько угодно раз, ведут себя как одна; в строке data-get="small"
//   <p data-note>Windows 10 и 11, 6 МБ, бесплатно</p>                          после нажатия говорит, что дальше
//   <header data-bar><a href="#top">Potuzhno Center</a><nav>…</nav><a data-get="small" …></a></header>
//   <div data-try></div>     <div data-asks><details><summary>Вопрос</summary><p>Ответ</p></details>…</div>
//   <img class="blur" data-clear="img/details-bashni.avif">   «Скоро»: под указателем стекло протирается, видно чуть яснее
//   details({ on })          on('get') зовётся один раз по нажатию «Скачать»
// Качает браузер: страница не знает, сколько уже есть, и не притворяется, что знает.
import { ICONS as HAVE } from './icons.js';
import { Loop, calm, weave } from './motion.js';

const NS = 'http://www.w3.org/2000/svg', LEAN = Math.tan(Math.PI / 12), $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k, put = (e, k, v) => { if (e.style[k] !== v) { e.style[k] = v; } };
const make = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) { e.className = cls; } e.innerHTML = html; return e; };
const key = (t) => `<b class="d-key">«${t}»</b>`, wide = (e) => e.getBoundingClientRect().width / (parseFloat(getComputedStyle(e).fontSize) || 16);

const SAY = {
	sent: 'Скачивается', again: 'Скачать ещё раз', once: 'Ещё раз',
	next: (file) => `Открой ${file}, когда скачается. Если Windows предупредит, нажми ${key('Подробнее')}, потом ${key('Выполнить в любом случае')}.`,
	off: 'Сейчас нет интернета. Нажми ещё раз, когда он появится.', old: 'Нужна Windows 10 или 11, на этой центр не откроется.',
	send: 'Отправить себе ссылку', copy: 'Скопировать ссылку', link: 'Ссылка', away: 'Центр ставится на компьютер с Windows 10 или 11.', given: 'Ссылка отправлена', copied: 'Ссылка скопирована', done: 'Готово', there: 'Открой её на компьютере с Windows.',
	try: ['Так выглядит предупреждение. Попробуй: нажми там, где свет.', 'Появилась вторая кнопка. Теперь она.', 'Вот и всё, центр открылся.'], no: ['Так центр не откроется. Нужно «Подробнее».', 'Так центр не откроется. Нужно «Выполнить в любом случае».'],
};

// Готовые значки Lucide (kit/icons), которых нет в icons.js
const ICONS = { ...HAVE,
	send: '<path d="M10.03 15.76a3 3 0 0 0-1.8-1.8l-5.71-2.08a1 1 0 0 1 .1-1.8l17-7a1 1 0 0 1 1.3 1.3l-7 17a1 1 0 0 1-1.86-.04z"/><path d="M20.7 3.3 9.34 14.66"/>',
	'undo-2': '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/>',
};
const svg = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

// Значок. Линии одного перетекают в линии другого: каждая идёт в ту, до которой ближе. В покое стоит сам готовый значок, без приближений ---------------
const DOTS = 48, traced = {};
function exact(e) {
	const n = (k) => Number(e.getAttribute(k) || 0), x = n('x'), y = n('y'), w = n('width'), h = n('height'), r = n('rx') || n('r');
	if (e.tagName === 'rect') { return `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`; }
	return e.getAttribute('d').replace(/^m\s*(-?[\d.]+)[\s,]*(-?[\d.]+)/, 'M$1 $2l');
}
function trace(name) {
	if (traced[name]) { return traced[name]; }
	const s = document.createElementNS(NS, 'svg'); s.innerHTML = ICONS[name]; s.style.cssText = 'position:absolute;width:0;height:0;visibility:hidden'; document.body.append(s);
	const all = [...s.children], lines = all.map((e) => { const L = e.getTotalLength(); return Array.from({ length: DOTS }, (_, i) => { const p = e.getPointAtLength(L * i / (DOTS - 1)); return [p.x, p.y]; }); }), d = all.map(exact).join('');
	s.remove(); return traced[name] = { lines, d };
}
// Стрелка «Скачать» уходит в лоток на d, лоток поднимается ей навстречу: под рукой чуть-чуть, по нажатию до дна
const top = (d) => 3 + 5.6 * d, tip = (d) => 15 - 1.2 * d, tray = (d) => 15 - 3.8 * d;
const sink = (d) => `M12 ${tip(d).toFixed(2)}V${top(d).toFixed(2)}M21 ${tray(d).toFixed(2)}v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 ${(tip(d) - 5).toFixed(2)}l5 5 5-5`;
const sunk = (d) => { const [shaft, box, head] = trace('download').lines; return [shaft.map(([x, y]) => [x, lerp(top(d), tip(d), (y - 3) / 12)]), box.map(([x, y]) => [x, y - 3.8 * d]), head.map(([x, y]) => [x, y - 1.2 * d])]; };
const apart = (p, q) => p.reduce((s, a, i) => s + (a[0] - q[i][0]) ** 2 + (a[1] - q[i][1]) ** 2, 0);
function match(A, B) {
	const n = Math.max(A.length, B.length), a = Array.from({ length: n }, (_, i) => A[i % A.length]), b = Array.from({ length: n }, (_, i) => B[i % B.length]), used = [];
	const cost = a.map((p) => b.map((q) => { const r = [...q].reverse(), x = apart(p, q), y = apart(p, r); return y < x ? [y, r] : [x, q]; })); let best = [Infinity, b];
	const go = (i, sum, way) => { if (sum >= best[0]) { return; } if (i === n) { best = [sum, way]; return; } for (let j = 0; j < n; ++j) { if (!used[j]) { used[j] = true; go(i + 1, sum + cost[i][j][0], [...way, cost[i][j][1]]); used[j] = false; } } };
	go(0, 0, []); return [a, best[1]];
}
class Glyph {
	constructor(hosts, loop) {
		this.paths = hosts.map((h) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); h.replaceChildren(s); return s.appendChild(document.createElementNS(NS, 'path')); });
		this.turn = loop.move(1); this.dip = loop.move(0);
	}
	lines(t) { const k = this.turn.at(t); return k < 1 && this.from ? this.from.map((l, i) => l.map((p, j) => [lerp(p[0], this.into[i][j][0], k), lerp(p[1], this.into[i][j][1], k)])) : this.name === 'download' ? sunk(this.dip.at(t)) : trace(this.name).lines; }
	to(name, still) {
		if (this.name === name) { return; } const t = performance.now(), m = this.turn;
		if (!this.name || still || calm.matches) { this.name = name; this.from = null; m.set(1); this.draw(t); return; }
		if (m.at(t) < 1 && this.was === name) { [this.from, this.into] = [this.into, this.from]; m.live = false; m.v = 1 - m.v; m.s = -m.s; m.a = -m.a; m.to = 0; } // передумал на полпути: линии идут обратно с той же скорости
		else { [this.from, this.into] = match(this.lines(t), name === 'download' ? sunk(this.dip.to) : trace(name).lines); m.set(0); }
		this.was = this.name; this.name = name; m.go(1, 340);
	}
	draw(t) {
		const k = this.turn.at(t), d = this.dip.at(t), s = k < 1 && this.from ? weave(this.from, this.into, k) : this.name === 'download' ? sink(d) : this.name ? trace(this.name).d : '';
		if (s !== this.last) { this.last = s; for (const p of this.paths) { p.setAttribute('d', s); } }
	}
}

// Слова на барабане. Положение барабана одно число, поэтому слово на полпути разворачивается без рывка --------------------------------------------------
class Drum {
	constructor(hosts, loop) { this.hosts = hosts; this.p = loop.move(0); this.list = []; this.goal = 0; for (const h of hosts) { h.classList.add('d-drum'); h.replaceChildren(); } }
	say(word, still) {
		if (this.list[this.goal]?.word === word) { return; } let i = this.list.findIndex((x) => x.word === word);
		if (i < 0) { const nodes = this.hosts.map((h) => { const e = make('span', 'd-word'); e.textContent = word; if (this.list.length) { e.style.visibility = 'hidden'; } h.append(e); return e; }); i = this.list.push({ word, nodes, w: wide(nodes[0]) }) - 1; }
		this.goal = i; if (still || calm.matches || this.list.length === 1) { this.p.set(i); this.draw(performance.now()); } else { this.p.go(i, 320); }
	}
	fresh() { for (const x of this.list) { x.w = wide(x.nodes[0]); } }                                                                          // пришёл шрифт: слова стали другой ширины
	draw(t) {
		let p = this.p.at(t); if (!this.list.length) { return; }
		if (!this.p.live && this.list.length > 1) { const keep = this.list[this.goal]; for (const x of this.list) { if (x !== keep) { x.nodes.forEach((e) => e.remove()); } } this.list = [keep]; this.goal = 0; this.p.set(0); p = 0; }
		this.list.forEach((x, i) => { const y = i - p; for (const e of x.nodes) { put(e, 'transform', y ? `translateY(${(y * 100).toFixed(2)}%)` : 'none'); put(e, 'visibility', Math.abs(y) < 1 ? '' : 'hidden'); } });
		const a = Math.floor(p), A = this.list[a], B = this.list[Math.min(a + 1, this.list.length - 1)], em = `${lerp(A.w, B.w, p - a).toFixed(3)}em`; for (const h of this.hosts) { put(h, 'width', em); }
	}
}

// Фраза сменяется целиком: прежняя гаснет, новая встаёт на строку. Передумали, пока гаснет: встанет последняя.
const fading = new WeakMap();
function swap(e, html, then) {
	if (e.dataset.say === html) { return; } e.dataset.say = html; if (calm.matches || !e.offsetParent) { e.innerHTML = html; then?.(); return; } if (fading.has(e)) { fading.set(e, then); return; } fading.set(e, then);
	const off = e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, fill: 'forwards' }); setTimeout(() => { e.innerHTML = e.dataset.say; fading.get(e)?.(); fading.delete(e); off.cancel(); e.animate([{ opacity: 0, transform: 'translateY(7px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2, .7, .2, 1)' }); }, 115);
}
// Указатель и клавиатура живут на невидимых настоящих кнопках, видимые повторяют
function mirror(real, copies, then) {
	const both = (c, on) => { for (const b of copies) { b.classList.toggle(c, on); } then?.(); };
	real.addEventListener('pointerenter', (e) => both('hot', e.pointerType !== 'touch')); real.addEventListener('pointerleave', () => { both('hot', false); both('down', false); }); real.addEventListener('pointerdown', () => both('down', true)); for (const k of ['pointerup', 'pointercancel']) { addEventListener(k, () => { if (copies[0].classList.contains('down')) { both('down', false); } }); }
	real.addEventListener('focus', () => both('ring', real.matches(':focus-visible'))); real.addEventListener('blur', () => both('ring', false));
}

// Кнопка ----------------------------------------------------------------------------------------------------------------------------------------------------
class Get {
	constructor(e, loop, act) {
		this.e = e; this.small = e.dataset.get === 'small'; this.first = e.textContent.trim(); const real = this.real = make('span', 'd-real'), face = '<span class="d-face"><span class="d-icon"></span><span class="d-word-slot"></span></span>'; real.textContent = this.first;
		const plate = this.plate = make('span', 'd-plate', `<span class="d-side cool">${face}</span><span class="d-side warm"><span class="d-glint"></span>${face}</span>`), ring = make('span', 'd-ring'); plate.setAttribute('aria-hidden', 'true'); ring.setAttribute('aria-hidden', 'true'); e.replaceChildren(real, plate, ring);
		[this.cool, this.warm] = plate.children; this.glyph = new Glyph($$('.d-icon', plate), loop); this.drum = new Drum($$('.d-word-slot', plate), loop); this.a = loop.move(0); this.b = loop.move(0); this.hot = this.down = false; this.left = true;
		e.addEventListener('pointerenter', (x) => { if (x.pointerType !== 'touch') { this.hot = true; act.face(); } }); e.addEventListener('pointerleave', () => { this.hot = this.down = false; this.left = true; e.classList.remove('d-down'); act.face(); });
		e.addEventListener('pointermove', (x) => { const r = plate.getBoundingClientRect(); plate.style.setProperty('--x', `${(x.clientX - r.left).toFixed(0)}px`); plate.style.setProperty('--y', `${(x.clientY - r.top).toFixed(0)}px`); }, { passive: true });
		e.addEventListener('pointerdown', (x) => { if (!x.button) { this.down = true; e.classList.add('d-down'); act.face(); } }); for (const k of ['pointerup', 'pointercancel']) { addEventListener(k, () => { if (this.down) { this.down = false; e.classList.remove('d-down'); act.face(); } }); }
		e.addEventListener('focus', () => { this.ring = e.matches(':focus-visible'); act.face(); }); e.addEventListener('blur', () => { this.ring = false; act.face(); }); e.addEventListener('click', (x) => act.press(this, x)); e.classList.add('d-on');
	}
	show([icon, word, dip], still) { this.glyph.to(icon, still); if (!this.busy) { this.glyph.dip.go(this.down ? .7 : dip, this.down ? 70 : 220); } this.drum.say(word, still); if (this.e.getAttribute('aria-label') !== word) { this.e.setAttribute('aria-label', word); } }
	// Нажали: стрелка падает в лоток, по кнопке проходит тень облака, свет возвращается за ней
	cloud(then) { if (calm.matches || this.busy || this.a.live) { return; } this.a.set(0); this.b.set(0).go(1, 330); this.busy = true; this.glyph.dip.go(1, 180); clearTimeout(this.late); this.late = setTimeout(() => { this.a.go(1, 420); this.late = setTimeout(() => { this.busy = false; then(); }, 210); }, 170); }
	draw(t) {
		this.glyph.draw(t); this.drum.draw(t); const a = this.a.at(t), b = this.b.at(t), pc = (x) => `${(x * 100).toFixed(2)}%`, shade = b - a > .001 ? `polygon(0 0,${pc(a)} 0,${pc(a)} 100%,${pc(b)} 100%,${pc(b)} 0,100% 0,100% 100%,0 100%)` : 'none';
		put(this.warm, 'clipPath', shade); put(this.cool, 'visibility', shade === 'none' ? 'hidden' : '');
	}
}

// Верхняя строка ----------------------------------------------------------------------------------------------------------------------------------------------
class Bar {
	constructor(e, loop, file) {
		this.e = e; this.loop = loop; const nav = this.nav = $('nav', e); this.links = nav ? $$('a[href^="#"]', nav) : []; this.parts = this.links.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1)))); this.at = -1;
		this.mark = make('i', 'd-mark'); nav?.append(this.mark); this.from = loop.move(0); this.to = loop.move(0); this.drop = loop.move(0);
		this.next = make('div', 'd-next', `<div><p>${SAY.next(file)}</p><button type="button" aria-label="Убрать">${svg('x')}</button></div>`); this.next.setAttribute('role', 'status'); e.append(this.next); $('button', this.next).onclick = () => this.open(false);
		const see = () => this.see(); addEventListener('scroll', see, { passive: true }); addEventListener('resize', () => { this.at = -2; see(); }); document.fonts?.ready.then(() => { this.at = -2; see(); }); see();
	}
	see() {
		const y = scrollY, line = innerHeight * .42; let n = -1; this.parts.forEach((p, i) => { if (p && p.getBoundingClientRect().top <= line) { n = i; } }); if (this.parts.length && y + innerHeight >= document.documentElement.scrollHeight - 4) { n = this.parts.length - 1; }
		this.e.classList.toggle('d-far', y > 24 || this.drop.to > 0); if (n === this.at) { return; }
		const jump = this.at < 0; this.at = n; this.links.forEach((a, i) => { if (i === n) { a.setAttribute('aria-current', 'true'); } else { a.removeAttribute('aria-current'); } });
		if (n < 0) { const m = (this.from.to + this.to.to) / 2; this.from.go(m, 300); this.to.go(m, 300); return; }
		const a = this.links[n], s = getComputedStyle(a), l = a.offsetLeft + parseFloat(s.paddingLeft), r = a.offsetLeft + a.offsetWidth - parseFloat(s.paddingRight); if (jump) { this.from.set((l + r) / 2); this.to.set((l + r) / 2); }
		const right = l > this.from.v; this.from.go(l, right ? 460 : 340); this.to.go(r, right ? 340 : 460);                                          // черта едет, как вагон: вперёд тянется голова, хвост догоняет
	}
	tell(html) { const p = $('p', this.next); if (this.drop.to) { swap(p, html); } else { p.innerHTML = p.dataset.say = html; } }
	open(on) { this.drop.go(on ? 1 : 0, on ? 380 : 260); this.see(); }
	draw(t) { const a = this.from.at(t), b = this.to.at(t), k = this.drop.at(t); put(this.mark, 'transform', `translateX(${a.toFixed(2)}px) scaleX(${((b - a) / 100).toFixed(4)})`); put(this.next, 'visibility', k > 0 ? 'visible' : ''); put(this.next.firstChild, 'transform', `translateY(${((k - 1) * 100).toFixed(2)}%)`); }
}

// Проба: штора со словами Windows, за ней окно центра -------------------------------------------------------------------------------------------------------------
class Try {
	constructor(e, loop) {
		this.e = e; e.classList.add('d-try'); e.setAttribute('role', 'group'); e.setAttribute('aria-label', 'Проба: предупреждение Windows'); this.loop = loop; this.step = 0; this.p = [0, 1].map(() => [0, 0, 0, 0].map((v) => loop.move(v))); this.up = loop.move(0);
		const words = (live) => { const b = live ? 'button type="button"' : 'span', c = live ? 'button' : 'span'; return `<h4>Система Windows<br>защитила ваш компьютер</h4><${b} class="d-btn d-more">Подробнее</${c}><div class="d-end"><${b} class="d-btn d-yes"><span class="d-slot"></span></${c}><${b} class="d-btn d-no">Не выполнять</${c}></div>`; };
		e.innerHTML = `<div class="d-room"><img src="img/details-center.webp" alt="Окно Potuzhno Center: Абхазская стратегия и кнопка «Установить»" loading="lazy" decoding="async"><div class="d-cloth"><div class="d-sun" aria-hidden="true"><div class="d-weave"></div></div><div class="d-ink cool" aria-hidden="true">${words()}</div><div class="d-ink warm" aria-hidden="true">${words()}</div><div class="d-ink hands">${words(true)}</div></div></div><div class="d-say"><p aria-live="polite">${SAY.try[0]}</p><button type="button" hidden>${svg('undo-2')}<span>Ещё раз</span></button></div>`;
		this.room = $('.d-room', e); this.cloth = $('.d-cloth', e); this.sun = $('.d-sun', e); this.weave = $('.d-weave', e); this.ink = [$('.d-ink.cool', e), $('.d-ink.warm', e), $('.d-ink.hands', e)]; this.say = $('.d-say p', e); this.say.dataset.say = SAY.try[0]; this.redo = $('.d-say button', e); this.slot = new Drum(this.ink.map((l) => $('.d-slot', l)), loop); this.slot.say('', true);
		this.keys = Object.fromEntries(['more', 'yes', 'no'].map((k) => [k, this.ink.map((l) => $(`.d-${k}`, l))])); for (const [k, all] of Object.entries(this.keys)) { mirror(all[2], all, () => this.aim(180)); all[2].onclick = () => this[k](); }
		this.redo.onclick = () => this.again(); new ResizeObserver(() => { if (!this.dark) { this.aim(0); } }).observe(this.room); document.fonts?.ready.then(() => { if (!this.dark) { this.aim(0); } }); this.aim(0);
		if (!calm.matches && 'IntersectionObserver' in window && this.room.getBoundingClientRect().top > innerHeight) { this.dark = true; this.p[0][1].set(this.p[0][0].v); const eye = new IntersectionObserver((x) => { if (x.some((y) => y.intersectionRatio > .55)) { eye.disconnect(); this.land(); } }, { threshold: [.56, .8] }); eye.observe(this.room); }
	}
	spot(k) { const a = this.keys[k][2].getBoundingClientRect(), b = this.cloth.getBoundingClientRect(); return [a.left - b.left, a.right - b.left, a.top - b.top, a.bottom - b.top]; }
	// Свет лежит на слове, которое сейчас надо нажать; под рукой его чуть больше, под пальцем чуть меньше
	aim(ms) { this.dark = false; const n = this.step ? 1 : 0, k = n ? 'yes' : 'more', c = this.keys[k][2].classList, g = c.contains('down') ? -2 : c.contains('hot') ? 4 : 0, [l, r, t, b] = this.spot(k), to = [l - g, r + g, t - g / 2, b + g / 2]; if (r <= l || this.step > 1 && ms) { return; } this.p[n].forEach((m, i) => { m.go(to[i], ms); }); this.loop.ask(); }
	land() { if (!this.dark) { return; } this.dark = false; const [l, r, t, b] = this.spot('more'); this.p[0].forEach((m, i) => m.set([l, l, t, b][i])); this.later(160, () => { if (!this.step) { this.p[0][1].go(r, 400); } }); }
	// С первого слова свет уходит вправо, на втором появляется слева: как солнце, которое сдвинулось
	more() {
		if (this.step) { return; } this.step = 1; this.e.classList.add('d-two'); this.slot.say('Выполнить в любом случае'); const a = this.p[0], q = this.p[1], [l, r, t, b] = this.spot('yes'); a[0].go(a[1].to, 260); q.forEach((m, i) => m.set([l, l, t, b][i])); this.later(130, () => q[1].go(r, 380)); swap(this.say, SAY.try[1]);
		if (this.keys.more[2].matches(':focus-visible')) { this.keys.yes[2].focus({ preventScroll: true }); }
	}
	yes() { if (this.step !== 1) { return; } this.step = 2; const f = this.keys.yes[2].matches(':focus-visible'); this.later(90, () => { this.up.go(1, 620); swap(this.say, SAY.try[2], () => { this.redo.hidden = false; if (f) { this.redo.focus({ preventScroll: true }); } }); }); }
	no() { swap(this.say, SAY.no[this.step] || SAY.no[0]); if (!calm.matches) { const f = [0, -5, 4, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })); this.keys.no.forEach((e) => e.animate(f, { duration: 240, easing: 'ease-out' })); } }
	again() { const f = this.redo.matches(':focus-visible'), a = this.p[0], q = this.p[1]; this.step = 0; this.e.classList.remove('d-two'); this.slot.say('', true); this.redo.hidden = true; swap(this.say, SAY.try[0]); this.up.go(0, 620); const [l, r, t, b] = this.spot('more'); a.forEach((m, i) => m.set([l, l, t, b][i])); q[1].set(q[0].v); this.later(460, () => { a[1].go(r, 380); if (f) { this.keys.more[2].focus({ preventScroll: true }); } }); }
	later(ms, f) { clearTimeout(this.late); this.late = setTimeout(f, calm.matches ? 0 : ms); }
	draw(t) {
		this.slot.draw(t); const k = this.up.at(t), d = this.p.map((p) => { const [l, r, T, b] = p.map((m) => m.at(t)), m = (T + b) / 2, x = (v, y) => (v + (m - y) * LEAN).toFixed(2); return r - l > .3 ? `M${x(l, T)} ${T.toFixed(2)}L${x(r, T)} ${T.toFixed(2)}L${x(r, b)} ${b.toFixed(2)}L${x(l, b)} ${b.toFixed(2)}Z` : ''; }).join('');
		if (d !== this.last) { this.last = d; this.ink[1].style.clipPath = d ? `path("${d}")` : 'path("M0 0Z")'; this.ink[0].style.clipPath = d ? `path(evenodd,"M-2000 -2000H4000V4000H-2000Z${d}")` : ''; }
		const go = (e, y) => put(e, 'transform', k ? `translateY(${y.toFixed(3)}%)` : 'none'); go(this.cloth, k * -101); go(this.sun, k * 101); go(this.weave, k * -50); put(this.cloth, 'visibility', k >= 1 ? 'hidden' : '');
	}
}

// Вопросы: настоящие details, поэтому поиск по странице и чтение вслух работают. Ответ выезжает из-под своей строки, открыт один, с полпути всё разворачивается ---------
class Ask {
	constructor(d, loop, all) {
		this.d = d; this.all = all; const s = $('summary', d), a = this.a = make('div', 'd-answer'), w = make('div'); w.append(...[...d.childNodes].filter((n) => n !== s)); a.append(w); d.append(a); d.removeAttribute('name'); this.k = loop.move(d.open ? 1 : 0); this.h = 0;
		s.addEventListener('click', (e) => { e.preventDefault(); this.turn(!(d.open && this.k.to === 1)); }); d.addEventListener('toggle', () => { if (d.open && !this.k.to) { d.classList.remove('d-shut'); this.k.set(1); loop.ask(); } });
	}
	turn(on) { const { d, a, k } = this; if (on) { d.open = true; for (const x of this.all) { if (x !== this && x.k.to) { x.turn(false); } } } d.classList.toggle('d-shut', !on); this.h = a.scrollHeight; k.go(on ? 1 : 0, 400); if (calm.matches && !on) { d.open = false; } }
	draw(t) { const k = this.k.at(t), { a, d } = this; put(a, 'height', k >= 1 ? '' : `${(k * this.h).toFixed(1)}px`); put(a.firstChild, 'opacity', k >= 1 ? '' : clamp(k * 1.6 - .4).toFixed(3)); put(a.firstChild, 'transform', k >= 1 ? '' : `translateY(${((k - 1) * 14).toFixed(2)}px)`); if (!k && !this.k.live && d.open && d.classList.contains('d-shut')) { d.open = false; } }
}

// «Скоро»: стекло запотело. Под указателем оно протирается, картина за ним становится чуть яснее, потом стекло запотевает снова ---------------------------------------
class Wipe {
	constructor(img, loop) {
		this.k = loop.move(0); this.x = loop.move(0); this.y = loop.move(0); const host = img.parentNode, zone = img.closest('article') || host;                         // слова игры могут лежать поверх картины, поэтому слушаем всю игру
		const see = (e) => {
			const b = host.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; if (e.pointerType === 'touch' || !img.offsetParent) { return; } if (x < 0 || y < 0 || x > b.width || y > b.height) { this.k.go(0, 640); return; }
			if (!this.e) { const c = this.e = img.cloneNode(); for (const n of ['data-clear', 'srcset', 'loading', 'id']) { c.removeAttribute(n); } c.alt = ''; c.classList.add('d-wipe'); c.src = img.dataset.clear; img.after(c); }
			this.size = Math.min(b.width, b.height) * .46; if (this.k.v) { this.x.go(x, 260); this.y.go(y, 260); } else { this.x.set(x); this.y.set(y); } this.k.go(1, 420);
		};
		zone.addEventListener('pointermove', see, { passive: true }); zone.addEventListener('pointerleave', () => this.k.go(0, 640));
	}
	draw(t) { const e = this.e, k = this.k.at(t), x = this.x.at(t), y = this.y.at(t); if (!e) { return; } const m = k > .001 ? `radial-gradient(circle ${(this.size * (.45 + .55 * k)).toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px, rgb(0 0 0 / ${k.toFixed(3)}) 0, rgb(0 0 0 / ${(k * .86).toFixed(3)}) 38%, rgb(0 0 0 / ${(k * .32).toFixed(3)}) 72%, transparent)` : ''; put(e, 'visibility', m ? '' : 'hidden'); if (m && m !== this.last) { e.style.webkitMaskImage = e.style.maskImage = m; } this.last = m; }
}

// Страница -------------------------------------------------------------------------------------------------------------------------------------------------------
export function details({ on } = {}) {
	const said = new URLSearchParams(location.hash.slice(1)), gets = [], asks = [], wipes = [], loop = new Loop((t) => { for (const x of wipes) { x.draw(t); } for (const x of gets) { x.draw(t); } bar?.draw(t); trial?.draw(t); for (const x of asks) { x.draw(t); } return false; }); let bar = null, trial = null, now = 'ready', given = '', calmDown = 0;
	if (!getComputedStyle(document.documentElement).getPropertyValue('--details')) { const l = make('link'); l.rel = 'stylesheet'; l.href = new URL('site-details.css', import.meta.url).href; document.head.append(l); }                        // страница забыла подключить стили
	const phone = said.has('phone') || !/Windows/.test(navigator.userAgent) && matchMedia('(pointer: coarse)').matches, can = phone && typeof navigator.share === 'function', notes = $$('[data-note]'), page = location.href.split('#')[0];                 // программа для Windows, с телефона можно только передать ссылку
	const near = (n) => { const r = n.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight; }, tell = (html, row) => { for (const n of notes) { n.setAttribute('aria-live', near(n) ? 'polite' : 'off'); swap(n, html); } if (row && bar && !notes.some(near)) { bar.tell(html); bar.open(true); } };
	const link = $('[data-get]'), tab = $('link[rel~=icon][href*="details-icon"], link[rel~=icon][href^="data:image/svg"]'), DAY = 'img/details-icon-day.svg', file = decodeURIComponent((link?.getAttribute('href') || '').split('/').pop().split('?')[0]) || 'PotuzhnoCenter.exe';
	const words = (g) => {
		if (phone) { return given ? ['check', g.small ? SAY.done : given, 0] : [can ? 'send' : 'copy', g.small ? SAY.link : can ? SAY.send : SAY.copy, 0]; }
		const more = g.hot && g.left || g.ring, dip = g.hot ? .34 : 0; return ['download', now === 'ready' ? g.first : now === 'again' || more ? g.small ? SAY.once : SAY.again : SAY.sent, dip];
	};
	const face = (still) => { still = still === true; for (const g of gets) { g.show(words(g), still); } loop.ask(); };
	function press(g, e) {
		if (phone) { e.preventDefault(); pass(); return; } if (location.protocol === 'file:' || said.has('show')) { e.preventDefault(); }                       // страницу открыли с диска: качать нечего, только показываем
		else if (navigator.onLine === false) { e.preventDefault(); tell(SAY.off, true); return; }
		now = 'sent'; if (tab) { tab.href = DAY; } for (const x of gets) { x.left = !x.hot; x.ring = false; x.cloud(face); } face(); tell(SAY.next(file), true); clearTimeout(calmDown); calmDown = setTimeout(() => { now = 'again'; face(); }, 9000); on?.('get');
	}
	async function pass() {
		if (given) { return; } let done = ''; try { if (can) { await navigator.share({ title: 'Potuzhno Center', url: page }); done = SAY.given; } else { await navigator.clipboard.writeText(page); done = SAY.copied; } } catch (e) { if (e.name === 'AbortError') { return; } done = copy(page) ? SAY.copied : ''; } if (!done) { return; }
		given = done; for (const x of gets) { x.cloud(face); } face(); tell(SAY.there); setTimeout(() => { given = ''; face(); tell(SAY.away); }, 5000);
	}
	const copy = (t) => { const e = make('textarea'); e.value = t; e.style.cssText = 'position:fixed;left:-999px'; document.body.append(e); e.select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} e.remove(); return ok; };

	for (const e of $$('[data-get]')) { gets.push(new Get(e, loop, { face: () => face(), press })); } if (phone) { document.documentElement.classList.add('d-away'); for (const g of gets) { g.real.textContent = words(g)[1]; } for (const n of notes) { n.innerHTML = n.dataset.say = SAY.away; } } else if (/Windows NT 6/.test(navigator.userAgent)) { for (const n of notes) { n.innerHTML = n.dataset.say = SAY.old; } } face(true);
	document.fonts?.ready.then(() => { for (const g of gets) { g.drum.fresh(); } trial?.slot.fresh(); loop.ask(); });
	{ const e = $('[data-bar]'); if (e) { bar = new Bar(e, loop, file); } } { const e = $('[data-try]'); if (e) { trial = new Try(e, loop); } } for (const e of $$('[data-asks]')) { const all = $$('details', e), half = Math.ceil(all.length / 2); e.replaceChildren(...[all.slice(0, half), all.slice(half)].map((part) => { const c = make('div', 'd-col'); c.append(...part); return c; })); for (const d of all) { asks.push(new Ask(d, loop, asks)); } }
	for (const e of $$('img[data-clear]')) { wipes.push(new Wipe(e, loop)); } addEventListener('keydown', (e) => { if (e.key === 'Escape') { bar?.open(false); } }); loop.ask();
	return { gets, bar, trial, asks, get state() { return now; } };
}
