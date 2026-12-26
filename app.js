// Окно центра. Показывает то, что сообщает программа (view), и передаёт ей нажатия (call). Всё, что едет по полосе и по небу, едет через Move.
import { call, listen, start, real, said } from './bridge.js';
import { ICONS, icon } from './icons.js';
import { Loop, calm, threads, weave } from './motion.js';
import { Scene, at as hour, film, mix } from './scene.js';
import * as WORLDS from './worlds.js';
import { bytes, speed, percent, left } from './words.js';

const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)], body = document.body, css = document.documentElement.style;
const make = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) { e.className = cls; } e.innerHTML = html; return e; };
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), text = (e, t) => { if (e.textContent !== t) { e.textContent = t; } };
for (const e of $$('[data-icon]')) { e.innerHTML = icon(e.dataset.icon); }

let view = null, games = [], at = -1, sheet = '', scene = null, place = null, want = null, last = {}, own = {};
const now = () => games[at], soon = (g) => !g.link && !g.version, files = (g) => g.kind === 'files', loads = (g) => ['work', 'paused', 'broken', 'queued'].includes(g.state);

// Что говорит полоса: слово действия, значок, что рядом, докуда лёг свет, какое время суток -------------------------------------------
const FULL = .985; // загрузка доводит свет почти до края, последнюю щель закрывает готовая игра
function face(g) {
	if (soon(g)) { return { word: 'Скоро', facts: [g.about], day: .42, light: 0, blur: 1 }; } // картина размыта, поэтому что это за игра, сказано словами
	if (!files(g)) { return g.state === 'play' ? { word: 'Игра запущена', day: 1, light: 1 } : { word: 'Играть', icon: 'play', facts: [g.kind === 'roblox' ? 'Откроется в Roblox' : 'Откроется в браузере'], day: 1, light: 1 }; }
	const s = g.share, from = g.version ? .72 : .02, day = from + (.93 - from) * s, light = s * FULL;
	switch (g.state) {
	case 'absent': return { word: 'Установить', icon: 'download', facts: g.load ? [bytes(g.load)] : [], day: 0, light: 0 };
	case 'queued': return { word: 'В очереди', stop: true, day, light };
	case 'work': if (g.step === 'load') { return { word: 'Пауза', icon: 'pause', pc: percent(s), facts: g.speed ? [speed(g.speed), left(g.left)] : [], num: true, stop: true, day, light, run: true }; }
		return { word: g.step === 'check' ? 'Проверка файлов' : 'Почти готово', pc: g.step === 'check' ? percent(s) : '', day: g.step === 'check' ? .9 : .94, light: g.step === 'check' ? light : FULL, haze: g.step === 'check' ? 1 - s : 0, run: true };
	case 'paused': return { word: 'Продолжить', icon: 'play', pc: percent(s), stop: true, day, light };
	case 'broken': return { word: 'Продолжить', icon: 'play', pc: s && g.fault !== 'space' ? percent(s) : '', facts: [g.trouble], link: g.fault === 'space' ? ['other-folder', 'Выбрать другую папку'] : null, bad: true, day, light, haze: .5 };
	case 'old': return { word: 'Обновить', icon: 'refresh-cw', also: true, facts: [bytes(g.load)], day: .72, light: .8, split: true };
	case 'ready': return { word: 'Играть', icon: 'play', facts: own.sound ? ['Файлы в порядке'] : g.fault === 'fell' ? ['Игра закрылась с ошибкой'] : g.trouble ? [g.trouble] : [], link: !own.sound && g.fault === 'fell' ? ['check', 'Проверить файлы'] : null, bad: !own.sound && !!g.trouble, day: 1, light: 1 };
	case 'play': return { word: 'Игра запущена', day: 1, light: 1 };
	case 'remove': return { word: 'Удаление', day: .2, light: 0 };
	default: return { word: '', facts: ['Загружаю список игр'], day: 0, light: 0 };
	}
}
// Свет на полосе идёт так же, как у настоящего солнца: красный, оранжевый, янтарный, а готовая игра светит своим цветом
const OWN = { strategiya: '#f5a73b', liniya: '#ee7440', bashni: '#f2c94c', katakomby: '#e8963c' };
const lit = (g, f) => { const end = rgb(OWN[g.id] || '#f5a73b'), t = f.split || f.light === 1 ? 1 : f.light * .92; return t < .5 ? mix(rgb('#e4532b'), rgb('#ee8433'), t * 2) : mix(rgb('#ee8433'), end, t * 2 - 1); };

// Полоса: три одинаковых слоя. Первый невидим, в нём настоящие кнопки; холодный виден в тени, тёплый на свету, граница одна на всех ------------------------------------------
const sill = $('#sill'), layers = ['hands', 'cool', 'warm'].map((kind) => { const e = make('div', `layer ${kind}`); if (kind !== 'hands') { e.setAttribute('aria-hidden', 'true'); e.inert = true; } sill.append(e); return { e, names: [] }; });
const tip = (t) => `<span class="tip">${t}</span>`;
const inner = (live) => { const m = (k, v) => live ? ` data-${k}="${v}"` : '', b = live ? 'button' : 'span'; return make('div', 'in', `<p class="facts"${m('say', 'facts')}></p><div class="acts"><${b} class="also pad"${m('do', 'play')} hidden><span>Играть</span></${b}><${b} class="main pad"${m('do', 'main')}><span class="icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg></span><span class="roll"${m('say', 'main')}></span></${b}><${b} class="stop pad"${m('do', 'cancel')}${live ? ' aria-label="Отменить загрузку"' : ''}>${icon('x')}${tip('Отменить')}</${b}></div>`); };
const parts = layers.map((l, i) => { const e = inner(!i); l.e.append(e); return { e, facts: $('.facts', e), acts: $('.acts', e), also: $('.also', e), main: $('.main', e), stop: $('.stop', e), roll: $('.roll', e), path: $('.main path', e) }; });
const pair = (cls, name, does, label) => layers.map((l, i) => { const e = make(i ? 'span' : 'button', `${cls} pad`, icon(name) + (cls === 'gear' ? tip(label) : '')); if (!i) { e.dataset.do = does; e.setAttribute('aria-label', label); } l.e.append(e); return e; });
const more = pair('more', 'chevron-up', 'news', 'Подробнее об игре'), gear = pair('gear', 'settings-2', 'settings', 'Настройки');
// указатель и клавиатура живут на невидимом слое, видимые повторяют
for (const [a, ...rest] of [more, gear, ...['main', 'also', 'stop'].map((k) => parts.map((p) => p[k]))]) {
	const both = (c, on) => { for (const b of rest) { b.classList.toggle(c, on); } };
	a.addEventListener('pointerenter', (e) => both('hot', e.pointerType !== 'touch' && !a.disabled)); a.addEventListener('pointerleave', () => { both('hot', false); both('down', false); }); a.addEventListener('pointerdown', () => both('down', !a.disabled)); addEventListener('pointerup', () => both('down', false)); a.addEventListener('focus', () => both('ring', a.matches(':focus-visible'))); a.addEventListener('blur', () => both('ring', false));
}
let ghost = null;

const loop = new Loop(frame), open = [], fill = [], glow = [], tone = [];
const day = loop.move(-.35), veil = loop.move(0), blur = loop.move(0), haze = loop.move(0), flash = loop.move(0), hint = loop.move(0), clear = loop.move(0), known = loop.move(0), beam = loop.move(0), px = loop.move(0), py = loop.move(0), turn = loop.move(1);
let W = {}, shape = { from: null, to: null };

// Ширина слова тем же шрифтом: по самому длинному действию игра выбирает размер имени, поэтому имя не прыгает между состояниями
const pen = document.createElement('canvas').getContext('2d'), wide = (t, size, weight = 600, track = -.024) => { pen.font = `${weight} ${size}px Onest`; return pen.measureText(t).width + t.length * track * size; };
function measure() {
	if (!games.length || layers[1].names.length !== games.length) { return; } // размер может смениться раньше, чем собраны имена
	const w = innerWidth, h = innerHeight, u = clamp(Math.min(w / 1240, h / 800), .86, 1.72), sh = Math.round(112 * u), head = Math.round(Math.max(52, 48 * u)); css.setProperty('--u', `${u}px`); css.setProperty('--sill', `${sh}px`); css.setProperty('--head', `${head}px`);
	const size = 36 * u, k = Math.max(16.5, 19 * u) / size, gap = u < 1 ? lerp(24, 34, clamp((w - 1024) / 216)) : 34 * u, pad = 40 * u, back = 26 * u, end = gap * .5 + 62 * u;
	const n = layers[1].names.map((e) => ({ pre: e.pre.firstChild ? e.pre.firstChild.offsetWidth : 0, a: e.a.offsetWidth, b: e.b.offsetWidth, rest: e.rest.offsetWidth })), cw = n.map((x, i) => (x.a + x.rest) * k + (i ? gap : pad + gap / 2));
	const act = (t) => 42 * u + wide(t, 30 * u), room = (i) => w - end - cw.reduce((a, b, j) => a + (j === i ? 0 : b), 0) - pad - back;
	const fit = Math.min(1, ...games.map((g, i) => { const right = soon(g) ? act('Скоро') : files(g) ? Math.max(act('Продолжить') + 48 * u, act('Обновить') + 32 * u + wide('Играть', 22 * u, 500) + 26 * u) : act('Играть'); return (room(i) - right - 8 * u - 40 - 6 * u) / (n[i].pre + n[i].b + n[i].rest); }));
	W = { w, h, u, sill: sh, pic: h - sh, head, n, k, fit, gap, pad, back, end, cw };
	if (scene) { const S = W.dpr = Math.min(2, devicePixelRatio || 1); scene.size(Math.round(w * S), Math.round(h * S), Math.round(sh * S)); }
	// всё, что запомнено в точках, при новом размере меряем заново
	for (const l of layers.slice(1)) { for (const e of l.names) { e.c = undefined; } } for (const p of parts) { const last = p.roll.lastElementChild; if (last) { p.roll.style.transition = 'none'; p.roll.style.width = `${last.offsetWidth}px`; void p.roll.offsetWidth; p.roll.style.transition = ''; } } if (own.split) { own.split = parts[0].main.offsetLeft; }
	W.fresh = true; loop.ask();
}
function shelf() {
	const ids = games.map((g) => g.id + g.name).join(); if (sill.dataset.ids === ids) { return false; } sill.dataset.ids = ids;
	const cut = (g) => { const s = g.short || g.name, i = g.name.toLowerCase().lastIndexOf(s.toLowerCase()); return i >= 0 && i + s.length === g.name.length ? [g.name.slice(0, i), s, g.name.slice(i)] : ['', s, s]; };
	// указатель пришёл на имя игры: её картина уже читается, нажатие не ждёт
	for (const [i, l] of layers.entries()) {
		for (const e of $$('.name, .pick', l.e)) { e.remove(); }
		if (i) { l.names = games.map((g) => { const e = make('span', 'name'), [pre, short, full] = cut(g); e.pre = make('span', 'pre'); if (pre) { const s = make('span'); s.textContent = pre.replace(/\s+$/, '\u00a0'); e.pre.append(s); } e.cap = make('span', 'cap', '<b></b><b></b>'); [e.a, e.b] = e.cap.children; e.a.textContent = short[0]; e.b.textContent = full[0]; e.rest = make('span'); e.rest.textContent = short.slice(1); e.append(e.pre, e.cap, e.rest); l.e.prepend(e); return e; }); } else { l.picks = games.map((g, n) => { const b = make('button', 'pick pad'); b.dataset.game = g.id; b.setAttribute('aria-label', g.name); b.onclick = () => n === at ? tell() : choose(n); b.onpointerenter = () => { clearTimeout(own.near); own.near = setTimeout(() => { if (scene && n !== at) { worldOf(g.id).catch(() => {}); } }, 80); }; b.onpointerleave = () => clearTimeout(own.near); return b; }); l.e.prepend(...l.picks); }
	}
	for (const [i, g] of games.entries()) { open[i] ??= loop.move(0); fill[i] ??= loop.move(0); glow[i] ??= loop.move(0); tone[i] = lit(g, face(g)); }
	return true;
}
const tell = () => { if (!more[0].hidden) { show(sheet === 'news' ? '' : 'news'); } };

// Слово меняется на барабане: прежнее уходит вверх, новое встаёт снизу
function roll(e, t) {
	if (e === parts[0].roll) { if (e.textContent !== t) { e.replaceChildren(make('span')); e.firstChild.textContent = t; e.style.width = `${e.firstChild.offsetWidth}px`; } return; } // настоящая кнопка невидима, в ней всегда одно слово
	const old = e.lastElementChild; if (old && old.textContent === t) { return; }
	const fresh = make('span'); fresh.textContent = t; e.append(fresh); const was = e.style.width; e.style.width = `${fresh.offsetWidth}px`;
	if (!old || !was || calm.matches || body.classList.contains('wait')) { for (const c of [...e.children]) { if (c !== fresh) { c.remove(); } } return; }
	const how = { duration: 300, easing: 'cubic-bezier(.62,.02,.12,1)', fill: 'both' }; for (const c of [...e.children]) { if (c !== fresh) { c.animate([{ transform: 'none' }, { transform: 'translateY(-130%)' }], how).finished.then(() => c.remove(), () => c.remove()); } }
	fresh.animate([{ transform: 'translateY(130%)' }, { transform: 'none' }], how);
}
const blend = (a, b, k) => a.map((line, i) => line.map((p, j) => [lerp(p[0], b[i][j][0], k), lerp(p[1], b[i][j][1], k)])), weaveNow = (k) => { const d = weave(shape.from, shape.to, k); for (const p of parts) { p.path.setAttribute('d', d); } };
function morph(name, still) {
	if (!name || shape.name === name) { return; } const to = threads(name, ICONS[name]);
	if (!shape.to || still || body.classList.contains('wait')) { shape = { name, from: to, to }; turn.set(1); weaveNow(1); return; }
	const k = turn.at(performance.now()); shape = { name, from: k >= 1 ? shape.to : blend(shape.from, shape.to, k), to }; turn.set(0).go(1, 340);
}
function fillIn(f, still) {
	const g = now(), list = [...f.pc ? [['b', f.pc]] : [], ...(f.facts || []).filter(Boolean).map((t) => [f.num ? 'num' : f.bad ? 'bad' : '', t]), ...f.link ? [['go', f.link[1]]] : []], kind = `${list.length} ${list.map((x) => x[0]).join()}`;
	for (const [i, p] of parts.entries()) {
		if (p.kind !== kind) { p.kind = kind; p.facts.replaceChildren(...list.map(([k]) => { const e = make(k === 'b' ? 'b' : k === 'go' ? i ? 'u' : 'button' : 'span', k === 'num' || k === 'bad' ? k : '', k === 'bad' ? `${icon('triangle-exclamation-point')}<span></span>` : ''); return e; })); }
		if (f.link && !i) { p.facts.lastChild.dataset.do = f.link[0]; }
		list.forEach(([k, t], n) => text(k === 'bad' ? p.facts.children[n].lastChild : p.facts.children[n], t)); p.also.hidden = !f.also; p.stop.classList.toggle('on', !!f.stop);
		const quiet = !f.icon, was = $('.icon', p.main), hid = was.hidden; was.hidden = quiet; if (hid && !quiet && !still && !calm.matches) { was.animate([{ transform: 'scale(.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.62,.02,.12,1)' }); }
		roll(p.roll, f.word); if (!i) { p.main.disabled = quiet; p.main.setAttribute('aria-label', `${f.word}, ${g.name}`); p.stop.tabIndex = f.stop ? 0 : -1; }
	}
	own.split = f.split ? parts[0].main.offsetLeft : 0; morph(f.icon, still || own.quiet); own.quiet = !f.icon; known.go(list.length ? 1 : 0, 320);
	const news = !soon(g) && ((g.notes || []).length > 0 || files(g) && !!g.version); for (const m of more) { m.hidden = !news; }
}

// Всё по местам: буквы и свет считаются из одних чисел, поэтому край света и край цвета букв совпадают -------------------------------------
function lay(t) {
	const { u, w, n, k, fit, gap, pad, back, end, cw } = W, H = W.sill, mid = 9 * u + (H - 9 * u) / 2, free = w - end - cw.reduce((a, b) => a + b, 0), o = open.map((m) => m.at(t)), kn = known.at(t), seg = [], lean = lerp(66, 30, clamp(day.v)) * u; let x = 0;
	for (let i = 0; i < games.length; ++i) {
		const c = clamp(o[i]), ww = cw[i] + o[i] * free, x0 = x, x1 = x += ww, in_ = lerp(i ? gap / 2 : pad, pad, o[i]), s = lerp(k, fit, o[i]), y = mid - o[i] * (i === at ? kn : ghost?.i === i ? ghost.kn : 0) * 13 * u, cap = lerp(n[i].a, n[i].b, c), W_ = (n[i].pre * c + cap + n[i].rest) * s; seg.push([x0, x1]);
		for (const l of layers.slice(1)) { const e = l.names[i]; e.style.transform = `translate(${(x0 + in_).toFixed(2)}px,${y.toFixed(2)}px) scale(${s.toFixed(4)})`; if (e.c !== c) { e.c = c; e.pre.style.width = `${(n[i].pre * c).toFixed(2)}px`; e.pre.style.opacity = step(.25, .8, c); e.cap.style.width = `${cap.toFixed(2)}px`; const f = step(.35, .65, c); e.a.style.opacity = 1 - f; e.b.style.opacity = f; } }
		const b = layers[0].picks[i]; b.style.transform = `translateX(${(x0 + in_ - 16 * u).toFixed(1)}px)`; b.style.width = `${(W_ + 32 * u).toFixed(1)}px`;
		const put = (e, a, dy) => { e.style.transform = `translate(${(x0 + pad).toFixed(2)}px,${dy.toFixed(2)}px)`; e.style.width = `${(ww - pad - back).toFixed(2)}px`; e.style.opacity = a.toFixed(3); e.style.visibility = a > .01 ? '' : 'hidden'; };
		if (i === at) { const a = step(.45, 1, o[i]); for (const p of parts) { put(p.e, a, (1 - a) * 12 * u); } for (const m of more) { m.style.transform = `translate(${(x0 + in_ + W_ + 8 * u).toFixed(1)}px,${y.toFixed(1)}px)`; m.style.opacity = a.toFixed(3); } }
		if (ghost?.i === i) { const a = step(.5, 1, o[i]); if (a <= .01 || i === at) { for (const e of ghost.e) { e.remove(); } ghost = null; } else { for (const e of ghost.e) { put(e, a, (a - 1) * 12 * u); } } }
	}
	// Луч один: его края едут вместе с раскрытием, цвет меняется в пути. У остальных игр свет лежит, только если они загружаются.
	let sum = 0, L = 0, R = 0, quads = ''; const hue = [0, 0, 0], rays = [], q = (l, r) => `M${(l + lean / 2).toFixed(2)} 0L${(r + lean / 2).toFixed(2)} 0L${(r - lean / 2).toFixed(2)} ${H}L${(l - lean / 2).toFixed(2)} ${H}Z`;
	seg.forEach(([a, b], i) => { const f = fill[i].at(t); glow[i].at(t); if (o[i] <= 0) { return; } const x0 = i ? a : -lean; sum += o[i]; L += o[i] * x0; R += o[i] * (f > 0 ? lerp(x0, b, f) : x0); tone[i].forEach((c, n) => { hue[n] += c * o[i]; }); });
	L /= sum || 1; R /= sum || 1; const power = beam.at(t); if (R - L > .4) { rays.push([L, R, 1, power, hue.map((c) => c / (sum || 1))]); if (power > .5) { quads += q(L, R); } }
	seg.forEach(([a, b], i) => { const g = glow[i].v * (1 - o[i]); if (g > .01 && fill[i].v > 0) { const l = i ? a : -lean, r = lerp(l, b, fill[i].v); rays.push([l, r, 1, g, tone[i]]); if (g > .5) { quads += q(l, r); } } });
	if (W.quads !== quads) { W.quads = quads; layers[2].e.style.clipPath = quads ? `path("${quads}")` : 'path("M0 0Z")'; layers[1].e.style.clipPath = quads ? `path(evenodd,"M-2000 -50H${w + 2000}V${H + 50}H-2000Z${quads}")` : ''; }
	while (rays.length < 4) { rays.push([0, 0, 0, 0, [0, 0, 0]]); }
	return { rays: rays.slice(0, 4), lean };
}

// Кадр ------------------------------------------------------------------------------------------------------------------------------------------
const NIGHT = -.35; let seenAt = 0, drawn = '';
function frame(t) {
	if (at < 0 || !W.w) { return false; }
	if (turn.live) { weaveNow(turn.at(t)); }
	if (want && place !== want && day.at(t) <= NIGHT + .002) { stage(want); settle(true); } // ночь дошла до дна, за туманом меняется место
	const s = lay(t), d = day.at(t) + hint.at(t),  on = veil.at(t), p = own.transit ? step(.28, -.12, day.v) : 0, b = blur.at(t), f = flash.at(t), sky = clear.at(t); px.at(t); py.at(t); haze.at(t);
	const rides = loop.moves.some((m) => m.live); if (!scene || !place || !(rides || W.fresh || loop.fresh || drawn !== W.key)) { return false; }
	const v = place.view, V = Math.min(Math.max(v.v, Math.min(v.v * 1.3, (v.least || 0) * W.pic / W.w)), v.hf * .965 * W.pic / W.w), half = v.hf * .4825 * W.pic / V, midX = Math.max(W.w - half, Math.min(half, W.w * v.x)), hy = v.lo ? Math.max(v.hy, 1 + v.lo / V) : v.hy, // планы конечной ширины: середину сцены сдвигаем не дальше их края; в узком окне отходим назад, чтобы солнце осталось в кадре
		 sun = [place.sun[0], lerp(place.sun[1], place.sun[2], clamp(d)) + Math.min(0, d) * 5], cool = mix(rgb('#26334d'), rgb('#35455f'), step(-.2, .9, d)), veilc = mix(place.fog[1], place.fog[0], Math.max(p > on ? 1 : 0, step(.30, .10, d))), k = Math.max(on, p), probe = !rides || t - seenAt > 90; if (probe) { seenAt = t; }
	scene.draw({ world: place, day: d, sun, deg: V / W.pic, mid: [midX, W.pic * hy], move: [px.v, py.v], orb: place.orb, mist: 1 + haze.v * 1.6, cover: sky < 1 ? [lerp(v.hf * .62, -v.hf * .72, sky), .46, 2.6, .10] : undefined, blur: Math.max(b, on * .55), flash: f, veil: k > .001 ? [k, .35, lerp(0, .25, on), on >= p ? .93 : .985] : undefined, veilc,
		sill: { unit: W.u, top: 9, seg: s.rays, lit: s.rays.map((r) => r[4].map((x) => x * (1 + f * .30))), shade: cool, shade2: cool.map((x) => x * .82), lean: s.lean, relief: .8, grain: 640, bounce: .13, rim: mix(rgb('#5d6f8e'), rgb('#a3b4c8'), step(-.1, 1, d)) } }, W.dpr, probe);
	if (probe) { ink(on); } if (!day.live && place === want) { own.transit = false; } W.fresh = loop.fresh = false; drawn = W.key; return false;
}
// Буквы на небе и на тумане белые или тёмные, смотря что читается
const inks = { top: true, sheet: true };
function ink(on) {
	const pick = (key, [lo, mid, hi], e) => { const w = 1.05 / (hi + .05), b = (lo + .05) / .051, m = 1.05 / (mid + .05), n = (mid + .05) / .051, white = inks[key] ? !(b > w * .9 && n > m * 1.03) : w > b * .9 && m > n * 1.03; if (white !== inks[key] || !e.style.getPropertyValue('--air')) { inks[key] = white; e.style.setProperty('--air', white ? '#ffffff' : '#060302'); e.style.setProperty('--fog', white ? '#33435f' : '#f1efea'); } };
	const h = W.head / W.pic, l = scene.light(.03, 0, .16, h), r = scene.light(.80, 0, .99, h); pick('top', [Math.min(l[0], r[0]), (l[1] + r[1]) / 2, Math.max(l[2], r[2])], $('#top')); // меряем там, где стоят слова
	if (on > .3) { pick('sheet', scene.light(.03, .14, .8, .92), $('#sheets')); }
}

// Что изменилось -------------------------------------------------------------------------------------------------------------------------------
const lightOf = (f, i) => { if (!f.split || i !== at || !own.split) { return f.light; } const all = W.w - W.end - W.cw.reduce((a, b, n) => a + (n === i ? 0 : b), 0), room = all - W.pad - W.back, a = parts[0].acts; return (W.pad + room - a.offsetWidth + own.split - 2 * W.u) / all; };
// Первый запуск: ночь под туманом ждёт имени, потом над полем поднимается первый рассвет
function dawn() { if (own.night) { own.night = false; own.sunrise = true; settle(); } }
function settle(arrive) {
	const g = now(), f = face(g), first = own.sunrise; own.sunrise = false; // солнце, туман и свет полосы едут к тому, что сейчас правда
	for (const [i, x] of games.entries()) { const y = i === at ? f : face(x), late = x.state === 'ready' && files(x) && fill[i].to >= FULL - .001 && fill[i].to < 1; tone[i] = lit(x, y); fill[i].go(lightOf(y, i), y.run && x.step === 'load' ? 420 : late ? 440 : 560); glow[i].go(i !== at && loads(x) && y.light > 0 ? 1 : 0, 260); }
	if (place !== want || !want) { return; }
	if (own.night) { day.go(-.20, 380); beam.go(1, 420); return; }
	beam.go(1, 420); day.go(f.day, first ? 1500 : arrive ? 580 : f.run && g.step === 'load' ? 420 : 900); if (!arrive && !day.live) { own.transit = false; } blur.go(f.blur ? 1 : 0, 500); haze.go(f.haze || 0, 600);
	const bright = f.light === 1 && !f.split || f.blur ? 1 : 0; if (arrive || calm.matches) { clear.set(bright); } else if (!own.shine || !bright) { clear.go(bright, bright ? 900 : 700); }
}
function choose(n, still) {
	if (n === at) { return; } const old = at;
	if (old >= 0 && !still) { if (ghost) { for (const e of ghost.e) { e.remove(); } } ghost = { i: old, kn: known.at(performance.now()), e: parts.slice(1).map((p, i) => { const e = p.e.cloneNode(true); e.setAttribute('aria-hidden', 'true'); e.inert = true; for (const x of [e, ...$$('*', e)]) { if (x.dataset) { delete x.dataset.do; delete x.dataset.say; } } layers[i + 1].e.append(e); return e; }) }; }
	at = n; const g = now(), f = face(g); try { localStorage.setItem('game', g.id); } catch {} own.sound = 0; own.word = f.word; own.game = g.id; clearTimeout(own.later); if (sheet === 'news') { show(''); }
	for (const p of parts) { p.roll.style.width = ''; p.roll.replaceChildren(); } own.quiet = true; fillIn(f, true);
	open.forEach((m, i) => still ? m.set(i === n ? 1 : 0) : m.go(i === n ? 1 : 0, 560)); known.set(f.pc || (f.facts || []).length ? 1 : 0);
	for (const [i, b] of layers[0].picks.entries()) { b.setAttribute('aria-current', String(i === n)); }
	if (still) { stand(f); }
	world(g.id, still);
}
// Сразу на местах, без движения: первый кадр
function stand(f) { day.set(own.night ? -.20 : f.day); clear.set(f.light === 1 && !f.split || f.blur ? 1 : 0); blur.set(f.blur ? 1 : 0); for (const [i, x] of games.entries()) { const y = face(x); tone[i] = lit(x, y); fill[i].set(lightOf(y, i)); glow[i].set(i !== at && loads(x) ? 1 : 0); } beam.set(1); cast(f); }
// То же место без видеокарты: картина не в фокусе, цвет полосы, цвет букв
function cast(f) { const g = now(), p = WORLDS.PREVIEW[g.id]?.[f.day > .5 ? 1 : 0], k = hour(worldFor(g).day, f.day), far = $('#far'); css.setProperty('--lit', `rgb(${lit(g, f).map((x) => Math.round(x * 255)).join(' ')})`); if (flat()) { const day = f.day > .5; body.style.background = day ? '#e9e6df' : '#2c3a53'; for (const e of [$('#top'), $('#sheets')]) { e.style.setProperty('--air', day ? '#060302' : '#ffffff'); e.style.setProperty('--fog', day ? '#f1efea' : '#33435f'); } } if (far) { far.style.background = p ? `center / 100% 100% url(${p})` : `linear-gradient(${film(k.zen)}, ${film(k.mid)} 34%, ${film(k.warm)} 50%, ${film(k.hor)} 56%, ${film(k.mid.map((x) => x * .30))} 60%)`; } }
async function world(id, still) {
	const g = now(); own.job = worldOf(id);
	// солнце садится сразу, а новое место появляется, когда его картины готовы: ночь подождёт
	if (!still && place) { if (own.showing === id) { want = place; settle(); return; } want = null; settle(); if (!calm.matches) { own.transit = true; beam.go(.62, 360); day.go(NIGHT, 380); } }
	const w = await own.job; if (now() !== g && now().id !== id) { return; } own.showing = id; want = w; loop.ask();
	if (still || !place) { stage(w); stand(face(now())); settle(); W.key = Math.random(); } else if (calm.matches || flat()) { stage(w); settle(true); } else if (place === w) { settle(); }
}
const stage = (w) => { place = w; if (scene) { scene.hold = stock(games.find((g) => g.id === own.showing) || now()); } else { cast(face(now())); } }, flat = () => body.classList.contains('flat');
const others = {}, worldFor = (g) => WORLDS[g.id] || (others[g.id] ??= WORLDS.other(g.cover));
const stock = (g) => g.id + (soon(g) ? ' half' : '');
async function worldOf(id) { const g = games.find((x) => x.id === id), src = worldFor(g); return scene ? scene.load(id, src, soon(g)) : { ...src, plans: [] }; }
// Первая картина на месте: остальные читаются тихо, по одной, чтобы ни одна смена игры не ждала
async function ahead() { for (const g of games) { await new Promise((r) => setTimeout(r, 700)); if (!scene || document.hidden || games.some((x) => x.state === 'play')) { return; } if (g !== now()) { await worldOf(g.id).catch(() => {}); } } }
function update(v) {
	const id = now()?.id; view = v; games = v.games; if (!games.length) { return; }
	if (shelf()) { // пришёл другой список игр: имена меряем заново, выбранной остаётся та же игра
		measure(); const n = Math.max(0, games.findIndex((x) => x.id === id)); if (n !== at || games[n].id !== id) { at = -1; choose(n, true); } for (const [i, b] of layers[0].picks.entries()) { b.setAttribute('aria-current', String(i === at)); }
	}
	const g = now(); if (scene && place === want && games.some((x) => x.state === 'play')) { scene.empty(scene.hold); } if (flat()) { cast(face(g)); }
	for (const x of games) { if (last[x.id] !== undefined && last[x.id] !== x.sound && x === g) { own.sound = 1; setTimeout(() => { own.sound = 0; if (view) { update(view); } }, 2600); } last[x.id] = x.sound; } // проверка, которая ничего не нашла, отвечает словами
	if (scene && place === want && want && scene.hold !== stock(g) && own.showing === g.id) { own.showing = ''; world(g.id, true); } // игра вышла, пока на неё смотрели: та же картина целиком
	const f = face(g), turned = own.game === g.id && own.word && own.word !== f.word; own.game = g.id;
	if (turned && f.word === 'Играть' && fill[at].to < 1 && !calm.matches) {
		// Лучший миг: свет закрывает последнюю щель, и в этот удар слово встаёт на место, а солнце вспыхивает
		own.word = f.word; clearTimeout(own.later); own.until = performance.now() + 150; own.later = setTimeout(() => fillIn(face(now())), 160); own.shine = true; setTimeout(() => { own.shine = false; flash.go(.5, 150); clear.go(1, 860); }, 330); setTimeout(() => flash.go(0, 1000), 490);
	} else { if (turned && !calm.matches) { flash.go(f.icon === 'pause' ? .30 : .10, 140); setTimeout(() => flash.go(0, 620), 150); } own.word = f.word; if (performance.now() >= (own.until || 0)) { fillIn(f); } }
	settle(); news(); settings(); who(); parting(); W.key = `${g.id}${f.word}${f.light}${f.pc}`; loop.ask();
}

// Действия ------------------------------------------------------------------------------------------------------------------------------------------
const act = (name) => call(name, { id: now().id });
const start_ = () => { if (files(now()) && !view.account) { show('account'); own.thenPlay = true; } else { act('play'); } };
function press() { const g = now(), s = g.state; if (soon(g)) { return; } if (!files(g) || s === 'ready') { if (s !== 'play') { start_(); } } else if (s === 'work' && g.step === 'load') { act('pause'); } else if (['absent', 'old', 'paused', 'broken'].includes(s)) { act('begin'); } }
const folder = async () => { const p = await call('pick'); if (p) { call('set', { key: 'folder', value: p }); } };
const does = { main: press, play: start_, cancel: () => act('cancel'), news: tell, check: () => { act('check'); show(''); }, reveal: () => act('reveal'), remove: () => sure(true), 'remove-no': () => sure(false), 'remove-yes': () => { act('remove'); show(''); }, 'other-folder': folder, settings: () => show(sheet === 'settings' ? '' : 'settings'), account: () => show(sheet === 'account' ? '' : 'account'), back: () => show(''), minimize: () => call('minimize'), maximize: () => call('maximize'), close: () => call('close') };
addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) { does[b.dataset.do]?.(); } });
$('#net').onclick = $('#renew').onclick = () => call('renew');
addEventListener('keydown', (e) => {
	own.keys = true; const near = (q) => e.target.closest?.(q), way = { ArrowRight: 1, ArrowLeft: -1 }[e.key], row = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (e.key === 'Escape') { if (sheet && sheet !== 'part') { show(''); } return; }
	if (near('input') || e.ctrlKey || e.altKey || e.metaKey) { return; }
	if (row && sheet === 'settings') { const all = $$('#settings .choice [tabindex="0"], #renew'), i = all.findIndex((b) => b === document.activeElement || b.parentNode === document.activeElement?.parentNode && b.parentNode.matches('.choice')); e.preventDefault(); all[clamp(i < 0 ? 0 : i + row, 0, all.length - 1)].focus(); return; } // строки настроек: вверх и вниз между ними, влево и вправо внутри
	if (way) { const c = near('.choice'); if (c) { const b = $$('button', c), n = b[b.indexOf(document.activeElement) + way]; if (n) { n.focus(); if (n.dataset.v !== '+') { n.click(); } } return; } const n = clamp(at + way, 0, games.length - 1); if (n !== at) { const on = layers[0].picks.includes(document.activeElement); choose(n); if (on) { layers[0].picks[n].focus({ preventScroll: true }); } } } else if (e.key === 'Enter' && !near('button:not(.pick)') && !sheet) { e.preventDefault(); press(); }
});
addEventListener('pointerdown', () => { own.keys = false; }, true);
if (real) { addEventListener('contextmenu', (e) => { if (!e.target.closest('input')) { e.preventDefault(); } }); }
// Под указателем первая полоска света: видно, что рассвет начнётся
parts[0].main.addEventListener('pointerenter', () => { const f = face(now()); if (f.icon && f.light === 0 && place === want) { hint.go(.07, 420); fill[at].go(.045, 420); } else if (f.icon) { flash.go(.10, 260); } });
parts[0].main.addEventListener('pointerleave', () => { hint.go(0, 420); if (flash.to === .10) { flash.go(0, 420); } if (face(now()).light === 0) { fill[at].go(0, 320); } });
if (matchMedia('(hover: hover)').matches) { addEventListener('pointermove', (e) => { if (calm.matches || body.classList.contains('wait') || e.pointerType === 'touch') { return; } px.go((clamp(e.clientX / W.w) - .5) * 2, 520); py.go((clamp(e.clientY / W.pic) - .5) * 1.1, 520); }); document.documentElement.addEventListener('pointerleave', () => { px.go(0, 700); py.go(0, 700); }); }

// Листы на тумане -----------------------------------------------------------------------------------------------------------------------------------
function show(name) {
	if (sheet === name) { return; } const old = sheet; sheet = name; if (name) { own.from ??= document.activeElement; }
	for (const s of $$('.sheet')) { const on = s.id === name; s.classList.toggle('on', on); s.inert = !on; }
	body.classList.toggle('sheeted', !!name); veil.go(name ? 1 : 0, name ? 620 : 460); $('#back').hidden = !name || name === 'part';
	for (const g of gear) { g.classList.toggle('on', name === 'settings'); } for (const m of more) { m.classList.toggle('on', name === 'news'); } more[0].setAttribute('aria-expanded', String(name === 'news')); gear[0].setAttribute('aria-expanded', String(name === 'settings'));
	if (name === 'news') { news(); sure(false); } else if (old === 'news') { sure(false); } if (name === 'settings') { settings(); requestAnimationFrame(() => Object.values(picks).forEach((c) => c.lay())); } if (name === 'account') { told(); nick.value = view.account?.name || ''; nick.focus({ preventScroll: true }); setTimeout(() => { nick.focus({ preventScroll: true }); nick.select(); }, 60); } else if (old === 'account') { own.thenPlay = false; dawn(); }
	if (own.keys && (name === 'news' || name === 'settings')) { ($(name === 'news' ? '#tools button:not(:disabled)' : '#folder [tabindex="0"]') || $('#back')).focus({ preventScroll: true }); } // открыли с клавиатуры: выбор уже на листе
	if (!name && old) { own.from?.focus?.({ preventScroll: true }); own.from = null; }
}
function news() {
	const g = now(), v = g.latest || g.version, n = $('#notes'), key = g.id + JSON.stringify(g.notes); text($('#newswhen'), [files(g) && v ? `Версия ${v}` : '', g.date].filter(Boolean).join(', '));
	if (n.dataset.key !== key) { n.dataset.key = key; n.replaceChildren(...(g.notes || []).slice(0, 5).map((t) => { const l = make('li'); l.textContent = t; return l; })); }
	$('#tools').style.display = files(g) && g.version ? '' : 'none'; for (const b of $$('#tools button')) { b.disabled = !['ready', 'old'].includes(g.state) && b.dataset.do !== 'reveal'; }
	text($('#ask'), `Удалить игру? Освободится ${bytes(g.size)}`);
}
function sure(yes) { const was = !$('#sure').hidden; $('#sure').hidden = !yes; $('#tools').hidden = yes; if (yes) { $('[data-do="remove-no"]').focus({ preventScroll: true }); } if (was !== yes && place === want && want) { day.go(yes ? .22 : face(now()).day, 700); } }

// Выбор: все варианты на виду, под выбранным черта, она и переезжает
class Choice {
	constructor(host, pick) { this.host = host; this.pick = pick; }
	set(items, value) {
		const key = JSON.stringify(items); if (this.key !== key) { this.key = key; this.host.replaceChildren(...items.map((it) => { const b = make('button'); b.type = 'button'; b.dataset.v = String(it.v); const t = make('span', 't'); t.textContent = t.dataset.t = it.text; b.append(t); if (it.more) { const s = make('small'); s.textContent = it.more; b.append(s); } b.onclick = () => this.pick(it.v); return b; }), make('i', 'mark')); this.items = items; this.now = undefined; }
		const i = items.findIndex((it) => it.v === value); $$('button', this.host).forEach((b, n) => { b.setAttribute('aria-pressed', String(n === i)); b.tabIndex = n === Math.max(0, i) ? 0 : -1; }); if (i !== this.now) { this.now = i; this.lay(); }
	}
	lay() { const b = $$('button', this.host)[this.now], m = $('.mark', this.host); if (!b || !b.offsetWidth) { return; } const t = $('.t', b); m.style.width = `${t.offsetWidth}px`; m.style.transform = `translate(${b.offsetLeft}px, ${b.offsetTop + b.offsetHeight - 5}px)`; }
}
const picks = {}, set = (key) => (value) => call('set', { key, value }), yes = [{ v: true, text: 'Да' }, { v: false, text: 'Нет' }], LIMITS = ['1', '2', '5', '10', '25', '50\u00a0МБ/с', 'Без ограничения'];
for (const k of ['limit', 'auto', 'boot', 'onclose', 'ingame']) { picks[k] = new Choice($(`#${k}`), set(k)); }
picks.folder = new Choice($('#folder'), (v) => v === '+' ? folder() : call('set', { key: 'folder', value: v })); picks.parting = new Choice($('#parting'), (v) => { own.withGames = v; parting(); });
function settings() {
	const s = view.settings, w = $('#renew .word'), c = view.center;
	picks.folder.set([...view.places.map((p) => ({ v: p.path, text: p.path, more: p.free ? `Свободно ${bytes(p.free)}` : '' })), { v: '+', text: 'Другая папка' }], s.folder); picks.limit.set(LIMITS.map((t, v) => ({ v, text: t })), s.limit); picks.auto.set(yes, s.auto); picks.boot.set(yes, s.boot); picks.onclose.set([{ v: 'tray', text: 'Спрятать к часам' }, { v: 'exit', text: 'Выйти' }], s.onclose); picks.ingame.set([{ v: 'hide', text: 'Спрятать окно' }, { v: 'stay', text: 'Оставить' }], s.ingame);
	if (c.checking) { own.asked = true; text(w, 'Проверяю'); } else if (own.asked) { own.asked = false; text(w, c.away ? 'Нет связи' : games.some((g) => g.state === 'old') ? 'Есть обновления' : 'Всё обновлено'); setTimeout(() => text(w, 'Проверить обновления'), 2600); }
}

// Имя ------------------------------------------------------------------------------------------------------------------------------------------------------
const told = (t = '') => text($('#told'), t), nick = $('#name'), shake = (e) => { if (!calm.matches) { e.animate([0, -7, 6, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 260, easing: 'ease-out' }); } };
function who() { const a = view.account; text($('#who .word'), a ? a.name : 'Имя'); $('#net').hidden = !view.center.away; if (a && document.activeElement !== nick) { nick.value = a.name; } const n = $('#number'); n.hidden = !a?.number; text(n, a?.number ? `Номер ${a.number}` : ''); }
nick.oninput = () => told();
$('#nameform').onsubmit = async (e) => {
	e.preventDefault(); const n = nick.value.trim(), no = (t) => { shake($('#nameform .field')); told(t); nick.focus({ preventScroll: true }); }; if (own.naming) { return; } if (!n) { no('Введите имя'); return; }
	if (n !== view.account?.name) { own.naming = true; const bad = await call('rename', { name: n }); own.naming = false; if (bad) { no(bad); return; } fly(n); }
	const play = own.thenPlay; show(''); if (play) { setTimeout(() => act('play'), calm.matches ? 0 : 620); }
};
// Имя отрывается от поля и встаёт на своё место вверху: видно, где оно теперь живёт
function fly(n) {
	const to = $('#who .word'); text(to, n); if (calm.matches) { return; } const a = nick.getBoundingClientRect(), b = to.getBoundingClientRect(), from = 25, size = parseFloat(getComputedStyle(to).fontSize), e = make('span', 'flies'); e.textContent = n; e.style.fontSize = `${from}px`; e.style.color = getComputedStyle(to).color; body.append(e);
	to.style.opacity = 0; nick.style.opacity = 0; const y = a.top + a.height / 2 - from / 2, y2 = b.top + b.height / 2 - size / 2; e.animate([{ transform: `translate(${a.left}px, ${y}px)` }, { transform: `translate(${b.left}px, ${y2}px) scale(${size / from})` }], { duration: 720, easing: 'cubic-bezier(.62,.02,.12,1)', fill: 'both' }).finished.then(() => { to.style.opacity = ''; nick.style.opacity = ''; e.remove(); });
}

// Windows просит удалить центр
function parting() { if (!view.center.leaving) { return; } if (sheet !== 'part') { own.withGames = false; show('part'); } const much = view.center.installed; $('#partgames').hidden = !much; picks.parting.set([{ v: false, text: 'Оставить' }, { v: true, text: 'Удалить', more: bytes(much) }], own.withGames); }
$('#partyes').onclick = async () => { await call('part', { yes: true, games: !!own.withGames }); show(''); }; $('#partno').onclick = async () => { view.center.leaving = false; show(''); await call('part', { yes: false, games: false }); };

// Начало --------------------------------------------------------------------------------------------------------------------------------------------------
async function paint() { try { scene = await new Scene($('#view')).ready(); scene.pic(WORLDS.stone, true).then((t) => { scene.plaster = t; W.fresh = true; loop.ask(); }, () => {}); } catch { scene = null; body.classList.add('flat'); } measure(); }
// Пока картины нет, на её месте она же не в фокусе, а полоса держит цвета сама. Видеокарты нет совсем: так и остаётся.
const cover = () => { if (!$('#far')) { const e = make('div'); e.id = 'far'; $('#view').before(e); } stand(face(now())); body.classList.add('dim'); };
const uncover = async () => { place = want = null; own.showing = ''; await world(now().id, true); if (scene) { requestAnimationFrame(() => requestAnimationFrame(() => { body.classList.remove('dim'); $('.sheet.now')?.classList.remove('now'); setTimeout(() => { if (!body.classList.contains('dim')) { $('#far')?.remove(); ahead(); } }, 700); })); } };
$('#view').addEventListener('webglcontextlost', (e) => { e.preventDefault(); scene = null; cover(); }); $('#view').addEventListener('webglcontextrestored', async () => { await paint(); uncover(); });
// Спрятанное окно отпускает видеопамять: она нужна игре. Вернулось, картина наводится на резкость заново.
document.addEventListener('visibilitychange', () => { clearTimeout(own.rest); if (document.hidden) { own.rest = setTimeout(() => { if (scene && document.hidden) { scene.empty(); place = want = null; own.showing = ''; own.away = true; } }, 5000); } else if (own.away) { own.away = false; cover(); uncover(); } });
addEventListener('resize', () => { if (ghost) { for (const e of ghost.e) { e.remove(); } ghost = null; } measure(); if (at >= 0) { for (const [i, x] of games.entries()) { fill[i].set(lightOf(face(x), i)); } settle(); } for (const c of Object.values(picks)) { c.lay(); } });
listen((v) => { if (at >= 0) { update(v); } else if (view) { view = v; games = v.games; } });
start().then(async (v) => {
	view = v; games = v.games; for (const g of games) { last[g.id] = g.sound; } await document.fonts.load('600 40px Onest', 'Стр1'); await document.fonts.ready; shelf(); measure();
	for (const s of $$('.sheet')) { $$('.col > *, .set, :scope > .tool', s).forEach((e, i) => e.style.setProperty('--i', i)); }
	let id = said.get('game'); try { id ||= localStorage.getItem('game'); } catch {} at = -1; own.first = Math.max(0, games.findIndex((g) => g.id === id)); own.night = !view.account; choose(own.first, true); if (own.night) { show('account'); veil.set(1); $('.sheet.on').classList.add('now'); } lay(performance.now()); $('#first')?.remove(); body.classList.remove('wait'); requestAnimationFrame(() => call('ready')); await new Promise((r) => setTimeout(r, 30));
	await paint(); await uncover(); update(view); if (said.get('at')) { show(said.get('at')); }
});
