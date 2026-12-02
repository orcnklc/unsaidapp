// Turkish dates exactly as the v3 demo shows them (tr-TR), without relying on the phone's Intl data.
const MS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const ML = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const WD = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const p2 = (n: number) => String(n).padStart(2, '0');
const hm = (d: Date) => `${p2(d.getHours())}:${p2(d.getMinutes())}`;

/** 2 Ara 2026 */
export const fmtD = (ts: number) => { const d = new Date(ts); return `${d.getDate()} ${MS[d.getMonth()]} ${d.getFullYear()}`; };
/** 2 Ara */
export const fmtShort = (ts: number) => { const d = new Date(ts); return `${d.getDate()} ${MS[d.getMonth()]}`; };
/** 2 Ara 2026 14:05 */
export const fmtDT = (ts: number) => `${fmtD(ts)} ${hm(new Date(ts))}`;
/** 2 Aralık 2026 Çarşamba 14:05 */
export const fmtLong = (ts: number) => { const d = new Date(ts); return `${d.getDate()} ${ML[d.getMonth()]} ${d.getFullYear()} ${WD[d.getDay()]} ${hm(d)}`; };
/** Aralık 2026 */
export const fmtMonth = (ts: number) => { const d = new Date(ts); return `${ML[d.getMonth()]} ${d.getFullYear()}`; };
export const up = (s: string) => s.toLocaleUpperCase('tr-TR');
/** 0:05 */
export const fmtDur = (s: number) => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
