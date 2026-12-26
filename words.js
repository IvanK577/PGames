// Числа и слова: неразрывный пробел перед единицей, запятая в дробях
const S = '\u00a0', dec = (n) => (n < 10 ? n.toFixed(1).replace('.0', '') : String(Math.round(n))).replace('.', ',');
export const bytes = (n) => n >= 1e12 ? `${dec(n / 1e12)}${S}ТБ` : n >= 1e9 ? `${dec(n / 1e9)}${S}ГБ` : n >= 1e6 ? `${Math.round(n / 1e6)}${S}МБ` : `${Math.max(1, Math.round(n / 1e3))}${S}КБ`;
export const speed = (n) => n >= 1e6 ? `${dec(n / 1e6)}${S}МБ/с` : `${Math.max(0, Math.round(n / 1e3))}${S}КБ/с`;
export const percent = (x) => `${Math.floor(Math.min(1, x) * 100 + 1e-6)}${S}%`;
export const left = (s) => { s = Math.max(1, Math.round(s)); if (s < 60) { return `Осталось ${s}${S}с`; } const m = Math.round(s / 60); return m < 60 ? `Осталось ${m}${S}мин` : `Осталось ${Math.floor(m / 60)}${S}ч${m % 60 ? ` ${m % 60}${S}мин` : ''}`; };
