// Движение: одно значение едет из любого места в любое, как по рельсам. Разгон, ход, твёрдая остановка, без отскока.
// Новую цель можно дать на полпути: скорость не рвётся.
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export class Move {
	constructor(v = 0) { this.v = this.to = v; this.s = this.a = 0; this.live = false; }
	set(v) { this.v = this.to = v; this.s = this.a = 0; this.live = false; return this; }
	go(to, ms = 480, now = performance.now()) {
		if (to === this.to) { return this; }
		this.at(now); this.to = to;
		if (ms <= 0 || calm.matches) { return this.set(to); }
		const T = this.T = ms, p = this.v, v = this.s * T, a = this.a * T * T, A = to - p - v - a / 2, B = -v - a, C = -a;
		this.k = [p, v, a / 2, 10 * A - 4 * B + C / 2, -15 * A + 7 * B - C, 6 * A - 3 * B + C / 2]; this.t0 = now; this.live = true; return this;
	}
	at(now) {
		if (!this.live) { return this.v; }
		const t = (now - this.t0) / this.T, k = this.k;
		if (t >= 1) { this.v = this.to; this.s = this.a = 0; this.live = false; } else if (t > 0) { this.v = k[0] + t * (k[1] + t * (k[2] + t * (k[3] + t * (k[4] + t * k[5])))); this.s = (k[1] + t * (2 * k[2] + t * (3 * k[3] + t * (4 * k[4] + t * 5 * k[5])))) / this.T; this.a = (2 * k[2] + t * (6 * k[3] + t * (12 * k[4] + t * 20 * k[5]))) / this.T / this.T; }
		return this.v;
	}
}
// Рисует, только пока что-то едет или попросили
export class Loop {
	constructor(frame) { this.moves = []; this.on = 0; this.tick = (now) => { this.on = 0; const more = frame(now); if (more || this.moves.some((m) => m.live)) { this.ask(); } }; document.addEventListener('visibilitychange', () => { if (!document.hidden) { this.ask(); } }); }
	// fresh: значение поставили сразу, без движения (так бывает и при выключенных анимациях Windows), кадр всё равно нужен
	move(v) { const m = new Move(v), { go, set } = m; m.go = (...a) => { go.apply(m, a); this.ask(); return m; }; m.set = (x) => { if (x !== m.v || m.live) { this.fresh = true; this.ask(); } return set.call(m, x); }; this.moves.push(m); return m; }
	ask() { if (!this.on && !document.hidden) { this.on = requestAnimationFrame(this.tick); } }
}

// Значок превращается в другой: контуры готовых значков, разложенные на нити по сорок точек.
const NS = 'http://www.w3.org/2000/svg', N = 40, made = {};
export function threads(name, inner) {
	if (made[name]) { return made[name]; }
	const s = document.createElementNS(NS, 'svg'); s.innerHTML = inner; s.style.cssText = 'position:absolute;width:0;height:0;visibility:hidden'; document.body.append(s);
	const walk = (e, from = 0, to = 1) => { const L = e.getTotalLength(); return Array.from({ length: N }, (_, i) => { const p = e.getPointAtLength(L * (from + (to - from) * i / (N - 1))); return [p.x, p.y]; }); }, e = [...s.children], spot = (p) => Array.from({ length: N }, () => p);
	let t; if (name === 'play') { t = [walk(e[0], 0, .52), walk(e[0], 1, .52), spot([5, 12]), spot([5, 12])]; } else if (name === 'pause') { e.sort((p, q) => p.getBBox().x - q.getBBox().x); t = [walk(e[0]), walk(e[1]), spot([10, 12]), spot([10, 12])]; } else if (name === 'download') { t = [walk(e[1], 1, 0), walk(e[2]), walk(e[0], 1, 0), spot([12, 3])]; } else { t = e.slice(0, 4).map((x) => walk(x)); while (t.length < 4) { t.push(spot(t[0][0])); } }
	s.remove(); return made[name] = t;
}
export const weave = (a, b, k) => a.map((line, i) => line.map((p, j) => `${j ? 'L' : 'M'}${(p[0] + (b[i][j][0] - p[0]) * k).toFixed(2)} ${(p[1] + (b[i][j][1] - p[1]) * k).toFixed(2)}`).join('')).join('');
