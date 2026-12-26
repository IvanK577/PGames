// Связь окна с программой. В браузере её место занимает показ: загрузка, пауза, обновление, ошибки и вход работают как настоящие.
//   start() -> Promise<View>    listen(fn)  fn(View) при каждом изменении    call(имя, {слова}) -> Promise    real: настоящая ли это программа
// Показ настраивается в адресе:  #game=strategiya&state=work&share=.4&fault=line&in=1&still=1     open=1 «Линия фронта» уже открыта всем, in=1 имя уже есть, still=1 ничего само не меняет, для снимков
const tauri = window.__TAURI__;
export const real = !!tauri;
export const said = new URLSearchParams(location.hash.slice(1));
export const start = () => real ? tauri.core.invoke('view') : Promise.resolve(copy());
export const listen = real ? (fn) => tauri.event.listen('view', (e) => fn(e.payload)) : (fn) => { heard = fn; };
export const call = real ? (name, args) => tauri.core.invoke(name, args) : (name, args = {}) => Promise.resolve(show[name]?.(args));

let heard = () => {};
const LOAD = 1.43e9; // размеры и версия как у настоящей игры
const RATE = Number(said.get('rate')) || 120e6, game = (o) => ({ about: '', kind: 'files', link: true, state: 'ready', step: 'load', version: '', latest: '', date: '', notes: [], size: 0, load: 0, came: 0, share: 0, speed: 0, left: 0, home: '', fault: '', trouble: '', sound: 0, ...o });
const v = {
	center: { version: '1.0.0', away: said.has('away'), checking: false, leaving: said.has('leaving'), installed: 0 },
	games: [
		game({ id: 'strategiya', name: 'Абхазская стратегия', short: 'Стратегия', about: 'Стратегия о Второй мировой', state: 'absent', latest: '0.9.0', date: '26 декабря', notes: ['Игра с другом по коду комнаты', 'Новые модели солдат и танков', 'Игра сама находит настройки графики'], size: 1.59e9, load: LOAD, home: 'C:\\Potuzhno Games\\Abkhazskaya Strategiya' }),
		game({ id: 'liniya', name: 'Абхазская линия фронта', short: 'Линия фронта', about: 'Боевая песочница, каждый сам за себя', kind: 'roblox', link: said.has('open'), date: '17 декабря', notes: ['Железная дорога и станции', 'Новая карта'] }),
		game({ id: 'bashni', name: 'Абхазские башни', short: 'Башни', about: 'Построй свою башню и сломай чужую', kind: 'roblox', link: false }),
		game({ id: 'katakomby', name: 'Абхазские катакомбы', short: 'Катакомбы', about: 'Подземный бой, каждый сам за себя', kind: 'roblox', link: false }),
	],
	settings: { folder: 'C:\\Potuzhno Games', auto: true, ingame: 'hide', limit: 6, boot: false, onclose: 'tray' },
	places: [{ path: 'C:\\Potuzhno Games', free: 214e9 }, { path: 'D:\\Potuzhno Games', free: 1.2e12 }],
	account: said.has('in') ? { name: 'Потужный', number: 128 } : null, // null: имени ещё нет, первый запуск
};
const TROUBLE = { line: 'Нет связи. Загрузка продолжится сама.', space: 'На диске C: не хватает 1,2 ГБ.', busy: 'Игра открыта. Закройте её, и установка закончится сама.', disk: 'Не получается записать файлы.', fell: 'Игра закрылась с ошибкой. Если повторится, нажмите «Проверить файлы».' };
const of = (id) => v.games.find((g) => g.id === id), own = of('strategiya');
const tell = () => { heard(copy()); if (!real && parent !== window) { parent.postMessage({ center: own.state, step: own.step, share: own.share }, '*'); } }; // странице с живым окном видно, что в нём происходит
const set = (g, o) => { Object.assign(g, { fault: '', trouble: '' }, o); if (o.fault) { g.trouble = TROUBLE[o.fault]; } if (g.kind === 'files') { if (g.state === 'old') { g.version = '0.9.0'; g.latest = '0.9.1'; g.load = 214e6; } else if (['ready', 'play'].includes(g.state)) { g.version = g.latest; } } tell(); };
const copy = () => { v.center.installed = own.version ? own.size : 0; for (const g of v.games) { const on = g.state === 'work'; g.came = g.share * g.load; g.speed = on && g.step === 'load' ? RATE * (1 + .12 * Math.sin(performance.now() / 700)) : 0; g.left = g.speed ? (g.load - g.came) / RATE : 0; } return structuredClone(v); };
if (said.get('state')) { set(own, { state: said.get('state'), share: Number(said.get('share') || 0), step: said.get('step') || 'load', fault: said.get('fault') || '' }); }
if (!real && !said.has('still')) {
	setInterval(() => { for (const g of v.games.filter((g) => g.state === 'work')) {
		g.share = Math.min(1, g.share + (g.step === 'load' ? RATE / g.load : g.step === 'check' ? .35 : 1.2) * .1);
		if (g.share < 1) { tell(); } else if (g.step === 'load') { set(g, { step: 'place', share: 0 }); } else { set(g, { state: 'ready', step: 'load', share: 0, load: LOAD, sound: g.sound + (g.step === 'check' ? 1 : 0) }); }
	} }, 100);
	setInterval(() => { for (const g of v.games.filter((g) => g.fault === 'line')) { set(g, { state: 'work' }); } }, 6000);
}
const show = {
	begin: ({ id }) => { const g = of(id); if (g.kind === 'files') { set(g, { state: 'work', step: 'load', share: ['paused', 'broken'].includes(g.state) ? g.share : 0 }); } },
	pause: ({ id }) => set(of(id), { state: 'paused' }),
	cancel: ({ id }) => { const g = of(id); set(g, { state: g.version ? 'old' : 'absent', share: 0 }); },
	play: ({ id }) => { const g = of(id); if (!g.link || g.state === 'play') { return; } set(g, { state: 'play' }); setTimeout(() => set(g, { state: 'ready' }), g.kind === 'files' ? 5000 : 3000); },
	check: ({ id }) => set(of(id), { state: 'work', step: 'check', share: 0 }),
	remove: ({ id }) => { const g = of(id); set(g, { state: 'remove' }); setTimeout(() => { g.version = ''; set(g, { state: 'absent', load: LOAD }); }, 1000); },
	pick: () => null, // открывает выбор папки Windows
	set: ({ key, value }) => { v.settings[key] = value; tell(); },
	renew: async () => { v.center.checking = true; tell(); await new Promise((r) => setTimeout(r, 1400)); v.center.checking = v.center.away = false; tell(); },
	rename: ({ name }) => { // первое имя и другое имя, ответ пустой или слова ошибки; номер приходит чуть позже, когда ответит служба
		const t = String(name).replace(/\s+/g, ' ').trim(); if (!t || [...t].length > 20) { return 'Имя от 1 до 20 букв'; }
		const first = !v.account; v.account = { name: t, number: v.account?.number || 0 }; tell(); if (first) { setTimeout(() => { v.account.number = 128; tell(); }, 700); } return '';
	},
	part: () => { v.center.leaving = false; tell(); },
	minimize() {}, maximize() {}, close() {}, reveal() {},
};
// Страница с живым окном может показать в нём любое состояние: postMessage({ show: { state: 'work', share: .4 } })
if (!real) { addEventListener('message', (e) => { const o = e.data?.show; if (o && e.source === parent) { set(own, { step: 'load', share: 0, load: LOAD, latest: '0.9.0', version: o.step === 'check' ? '0.9.0' : '', ...o }); } }); }
