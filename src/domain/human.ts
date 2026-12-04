// Gökyüzü (Human Space), ported from v3: the anonymous sky of other people's Unsaids.
// Demo content, exactly v3's: until there is a server (step 10) these are labelled samples.
import type { AppState, HumanState, Unsaid } from './types.ts';
import { DAY, hash, isSealed } from './rules.ts';

export type Thought = {
  id: string; th: string | null; t: string; reserve?: boolean; mine?: boolean; eid?: string;
  /** from the server: a real person's words. Without it, a labelled sample. */
  remote?: boolean;
  /** brightness the server reports (0–3), before your own light */
  glow?: number;
  /** when it went up (server time) */
  at?: number;
  /** left by someone around you: also shown in Yakınımdakiler */
  near?: boolean;
};

export const HUMAN: Thought[] = [
  { id:'h1', th:'aile', t:'Babamın, onunla ne kadar gurur duyduğumu bilmesini isterdim.' },
  { id:'h2', th:'sevgi', t:'Mutluyum. Sadece kime söyleyeceğimi bilmiyorum.' },
  { id:'h3', th:'degisim', t:'Sanırım sonunda kendim olmaya başlıyorum.' },
  { id:'h4', th:'ozlem', t:'Çocukken yaşadığımız apartmanın merdiven kokusunu hâlâ özlüyorum.' },
  { id:'h5', th:'aile', t:'Kardeşimden özür dilemeyi üç yıldır erteliyorum.' },
  { id:'h6', th:'gurur', t:'Bugün ilk kez kimseye bir şey kanıtlamadan bir işi bitirdim.' },
  { id:'h7', th:'ozlem', t:'Annemin sesini hiç kaydetmediğim için pişmanım.' },
  { id:'h8', th:'umut', t:'Korkuyordum ama yine de başvurdum. Sonuç ne olursa olsun bu bana yetiyor.' },
  { id:'h9', th:'degisim', t:'En yakın arkadaşımın düğününde çok mutluydum, ama içimde adını koyamadığım bir boşluk vardı.' },
  { id:'h10', th:'sevgi', t:'Bir yabancının otobüste gülümsemesi bütün günümü değiştirdi.' },
  { id:'h11', th:'degisim', t:'Herkes güçlü olduğumu düşünüyor. Bazen sadece yorgunum.' },
  { id:'h12', th:'umut', t:'Emekli olduğum gün, ilk kez saat kaçta kalkacağımı bilmeden uyudum.' },
  { id:'h13', th:'gurur', t:'Kızım bugün bisiklete ilk kez tek başına bindi. Sanki ben de onunla birlikte uçtum.' },
  { id:'h14', th:'sevgi', t:'Yıllar sonra eski bir arkadaşımı aradım. Hiç ara vermemişiz gibi konuştuk.' },
  { id:'h15', th:'ozlem', t:'Büyükannemin el yazısıyla dolu tarif defterini hâlâ açamıyorum.' },
  { id:'h16', th:'umut', t:'Bir gün kendi küçük kitapçımı açacağım. Bunu ilk kez yazıyorum.' },
  { id:'h17', th:'aile', t:'Babamla ilk kez birlikte ağladık. Hiçbir şey söylemedik ama yetti.' },
  { id:'h18', th:'gurur', t:'Kırk yaşında yüzmeyi öğrendim. Kimseye söylemedim ama çok gururluyum.' }
];
/** "Yakınımdakiler": what people around you left. Its own corner of the sky, shown only once you turn it on. */
export const NEAR = 'yakin';
const OPENERS = ['Dün gece', 'Bu sabah', 'Geçen hafta', 'Bugün', 'Yıllar sonra', 'Sonunda', 'Geçen ay', 'Pazar günü']
const ENDINGS: Record<string, string[]> = {
  aile:['babamın sesindeki yorgunluğu fark ettim.', 'kardeşime onu ne kadar sevdiğimi söyleyemedim.', 'annemin bana ne kadar benzediğini düşündüm.', 'dedemin eski saatini taktım.', 'kızım bana sarıldı, ağlamamak için zor durdum.', 'babamla aynı şakaya güldük.', 'annemi aradım, sadece sesini duymak için.', 'kardeşimin çocukluk fotoğrafını buldum.', 'babama teşekkür etmek istedim ama yapamadım.', 'oğlumun gözlerinde kendimi gördüm.', 'annemin el yazısını bir kitabın arasında buldum.', 'ailemle aynı masada sessizce oturduk ve bu yetti.'],
  ozlem:['eski mahallemizin önünden geçtim.', 'bir yabancıda annemin parfümünü duydum.', 'çocukken dinlediğim şarkı çaldı ve durdum.', 'eski arkadaşımın numarasını sildim ama unutamadım.', 'büyükannemin tarifini denedim, aynı olmadı.', 'taşındığımız şehri rüyamda gördüm.', 'eski mesajlarımızı baştan okudum.', 'babamın ceketini giydim.', 'denizi ne kadar özlediğimi fark ettim.', 'bir zamanlar her gün konuştuğum birini düşündüm.', 'okulun bahçesindeki çınarın kesildiğini duydum.', 'eski evimizin anahtarını hâlâ sakladığımı gördüm.'],
  degisim:['eski bir alışkanlığımı bıraktım.', 'kimseye haber vermeden saçımı kestim.', 'işimden ayrılmaya karar verdim.', 'hayır dedim ve dünya yıkılmadı.', 'aynaya baktım ve kendimi tanıdım.', 'yıllardır taşıdığım bir kırgınlığı bıraktım.', 'yeni bir şehirde tek başıma yürüdüm.', 'fikrimi değiştirdim ve bunu yüksek sesle söyledim.', 'eski günlüklerimi okudum, o kişi artık ben değilim.', 'terapiye başladım.', 'telefonumu kapatıp bütün gün kendimle kaldım.', 'beni küçülten bir ilişkiyi bitirdim.'],
  umut:['erken kalktım ve iyi hissettim.', 'bir iş başvurusu yaptım.', 'balkondaki çiçek yeniden açtı.', 'geleceğe dair küçük bir plan yaptım.', 'doktordan iyi bir haber aldım.', 'bir kursa yazıldım.', 'yeniden resim yapmaya başladım.', 'bir dostum bana inandığını söyledi.', 'güneş odama girdi ve gülümsedim.', 'kendime bir mektup yazdım.', 'uzun zamandır ilk kez müzik açıp dans ettim.', 'ertelediğim randevuyu aldım.'],
  gurur:['korktuğum sunumu yaptım.', 'ilk maaşımla anneme hediye aldım.', 'koşuyu bitirdim.', 'zor bir konuşmayı sakin kalarak yaptım.', 'kimseye söylemeden bir kitabı bitirdim.', 'rafı kendi başıma duvara astım.', 'sınavı geçtim.', 'birine yardım ettim ve kimseye anlatmadım.', 'direksiyona geçtim, ellerim titremedi.', 'özür diledim, kolay değildi.', 'kendi yaptığım ekmeği sofraya koydum.', 'yardım istedim ve bu bir zayıflık değildi.'],
  sevgi:['bir yabancı bana şemsiyesini verdi.', 'arkadaşım kapıma çorba bıraktı.', 'sevdiğim kişi bana bir not bırakmış.', 'kedim kucağımda uyudu.', 'eski bir dostum aradı, sadece halimi sormak için.', 'komşum bana sıcak ekmek getirdi.', 'biri bana iyi ki varsın dedi.', 'eşim yorgun olduğumu söylemeden anladı.', 'kızımın çizdiği resimde ben de vardım.', 'otobüste yaşlı bir teyze bana gülümsedi.', 'arkadaşlarımla sabaha kadar güldük.', 'biri adımı hatırladı ve bu bana çok iyi geldi.'],
  yakin:['her sabah aynı fırının önünden geçiyorum, bugün ilk kez içeri girdim.', 'durakta bekleyen herkesin yorgun olduğunu fark ettim.', 'mahalledeki kedi bu sabah beni bekliyordu.', 'köşedeki bakkal adımı hatırladı.', 'parkta tek başıma oturdum ve iyi geldi.', 'eve dönerken şehrin ışıklarına uzun uzun baktım.', 'yağmurda herkes koşarken ben yavaş yürüdüm.', 'apartmanın merdivenlerinde komşumla ilk kez konuştum.', 'otobüs camından gün doğumunu izledim.', 'pazarda yaşlı bir amca bana fazladan mandalina verdi.', 'gece yarısı sokak sessizdi ve hiç korkmadım.', 'balkondan karşı binadaki ışıkların tek tek söndüğünü izledim.', 'yolda bir çocuk bana el salladı.', 'sahilde rüzgâra karşı yürüdüm, kafam boşaldı.', 'aynı kafede her gün aynı masada oturan kadına gülümsedim.', 'trafikte kimse korna çalmadı ve şaşırdım.']
};
export const NOTE_SAMPLES = ['Ben de aynısını yaşadım. Geçiyor, söz.', 'Bunu okuyunca biraz hafifledim.', 'Ben de ona hiç söyleyemedim.', 'Benim içimde de aynı cümle var.', 'Ben de oradaydım. Şimdi daha iyiyim.', 'Okudum ve aklıma annem geldi.', 'Aynı şehirden ben de gittim. Özlüyorum.']

export const THEMES: [string, string][] = [['all', 'Tümü'], ['aile', 'Aile'], ['ozlem', 'Özlem'], ['degisim', 'Değişim'], ['umut', 'Umut'], ['gurur', 'Gurur'], ['sevgi', 'Sevgi'], ['yakin', 'Yakınımdakiler']];
export const THEME_LABEL: Record<string, string> = Object.fromEntries(THEMES);
export const LIGHTS: [string, string][] = [['anliyorum', 'Anlıyorum'], ['yalniz', 'Yalnız değilsin'], ['yasadim', 'Yanındayım'], ['hafif', 'Umarım hafiflersin'], ['gurur', 'Seninle gurur duydum']];
export const LIGHT_LABEL: Record<string, string> = { ...Object.fromEntries(LIGHTS), bendede: 'Biri: bende de' };

/** every sample: the 18 hand-written ones, plus generated days for each region (some held back as "new arrivals") */
export const POOL: Thought[] = (() => {
  const out: Thought[] = HUMAN.map(h => ({ ...h }));
  Object.entries(ENDINGS).forEach(([th, list], ti) => list.forEach((end, ei) => {
    out.push({ id: `g_${th}_${ei}`, th, t: `${OPENERS[(ei * 3 + ti * 2) % OPENERS.length]} ${end}` });
    if (ei % 2 === 0 && th !== NEAR) out.push({ id: `n_${th}_${ei}`, th, reserve: true, t: `${OPENERS[(ei * 3 + ti * 2 + 4) % OPENERS.length]} ${ENDINGS[th][(ei + 5) % list.length]}` });
  }));
  return out;
})();
export const POOL_BY_ID: Record<string, Thought> = Object.fromEntries(POOL.map(h => [h.id, h]));

/* ---------- the real sky (from the server) ---------- */
let LIVE_MODE = false;
let REMOTE: Record<string, Thought> = {};
/** the real sky replaces the generated arrivals; samples only fill what real words do not yet */
export function setLiveMode(on: boolean) { LIVE_MODE = on; }
export const isLive = () => LIVE_MODE;
/** keeps what the server sent (and what we had), newest words first */
export function setRemote(list: Thought[]) {
  const next: Record<string, Thought> = { ...REMOTE };
  // an older cache kept near ones as "yakin" only; they get their region back from the server's next answer
  for (const t of list) next[t.id] = t.th === NEAR ? { ...t, near: true, remote: true } : { ...t, remote: true };
  REMOTE = next;
}
export const remoteList = () => Object.values(REMOTE);
export const isRemoteId = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-/.test(id);
/** any star by id: a real one, or a sample */
export const thoughtById = (id: string): Thought | undefined => REMOTE[id] ?? POOL_BY_ID[id];
/** a sample is shown as one ("Örnek") once the sky is real */
export const isSample = (h: Thought) => LIVE_MODE && !h.remote && !h.mine;

const RING: [string, string][] = [['aile', 'Aile'], ['ozlem', 'Özlem'], ['degisim', 'Değişim'], ['umut', 'Umut'], ['gurur', 'Gurur'], ['sevgi', 'Sevgi']];
export const REGIONS: [string, string][] = [...RING, [NEAR, 'Yakınımdakiler']];
/** your own universe: one cluster of the sky that only you ever see (nothing of it is sent anywhere) */
export const MINE = 'sen';
export const REGION_NAME: Record<string, string> = Object.fromEntries([['yeni', 'Yeni'], ...REGIONS, [MINE, 'Senin evrenin']]);
export const REGION_HUE: Record<string, number> = { aile: 1, ozlem: 3, degisim: 2, umut: 5, gurur: 0, sevgi: 4, yeni: 0, yakin: 4, sen: 0 };
export const REGION_C: Record<string, { x: number; y: number }> = {
  ...Object.fromEntries(RING.map(([k], i) => { const a = ((-90 + i * 60) * Math.PI) / 180; return [k, { x: Math.round(Math.cos(a) * 780), y: Math.round(Math.sin(a) * 780) }]; })),
  yeni: { x: 0, y: 0 },
  // out in the gap between Aile and Özlem, a little apart from the rest
  yakin: { x: 675, y: -1170 },
  // and yours, mirrored on the other side, between Umut and Gurur
  sen: { x: -675, y: 1170 },
};
export const SLOTS = 14, SLOTS_NEW = 10;
/** inside a cluster: newest in the middle, older ones further out, without end */
export function insidePos(k: string, i: number) { const c = REGION_C[k]; const a = i * 2.39996 + (hash(k) % 6); const r = 74 * Math.sqrt(i + 0.35); return { x: Math.round(c.x + Math.cos(a) * r), y: Math.round(c.y + Math.sin(a) * r) }; }
export const insideR = (i: number) => 74 * Math.sqrt(i + 0.35);
/** the faint rings inside a cluster that say how far back you are (list is newest first) */
export function timeRings(ats: (number | undefined)[], now: number): { r: number; label: string }[] {
  const D = 86400e3, out: { r: number; label: string }[] = [];
  for (const [age, label] of [[D, 'BUGÜN'], [7 * D, 'BU HAFTA'], [30 * D, 'BU AY']] as const) {
    const i = ats.findIndex(t => t !== undefined && now - t > age);
    if (i > 0) out.push({ r: insideR(i) - 20, label });
  }
  return out;
}
export function slotPos(th: string, i: number) { const c = REGION_C[th]; const a = i * 2.39996 + (hash(th) % 6); const r = 88 * Math.sqrt(i + 0.7); return { x: Math.round(c.x + Math.cos(a) * r), y: Math.round(c.y + Math.sin(a) * r) }; }
/** colour of a thought: hue index into HUES */
export const thoughtHue = (id: string) => [3, 2, 0, 4, 5, 1][hash(id) % 6];

/** yours that are published appear in the sky too, marked "Senin" */
/** shown words read as one paragraph, as v3's HTML did */
export const oneLine = (t: string) => t.replace(/\s*\n+\s*/g, ' ').trim();

export function humanPool(app: AppState, list: Unsaid[]): Thought[] {
  const mine = list.filter(e => e.public && ['pending', 'published'].includes(e.public.state)).map(e => ({ id: 'me_' + e.id, t: oneLine(e.public!.text), th: e.public!.theme ?? null, mine: true, eid: e.id }));
  return [...(LIVE_MODE ? [] : HUMAN.filter(h => !app.human.hidden.includes(h.id))), ...mine];
}
export function findThought(id: string, app: AppState, list: Unsaid[]): Thought | undefined {
  return humanPool(app, list).find(h => h.id === id) || thoughtById(id);
}

const gone = (H: HumanState, id: string, reading: string | null) => id !== reading && ((!LIVE_MODE && H.seen.includes(id)) || H.hidden.includes(id));
/** read but still in the sky (live): it stays, dimmed, until an unread one needs its place */
const unread = (H: HumanState, id: string) => !H.seen.includes(id);
/** second pass: unread ones still waiting take the places of read ones, oldest read first */
function makeRoom(arr: (string | null)[], queue: string[], H: HumanState, reading: string | null, arrived: string[], used?: Set<string>) {
  if (!LIVE_MODE) return;
  for (let i = 0; i < arr.length && queue.length; i++) {
    const cur = arr[i];
    if (cur && cur !== reading && !unread(H, cur)) { const nx = queue.shift()!; arr[i] = nx; used?.add(nx); arrived.push(nx); }
  }
}
/**
 * Stable slots: a read pearl leaves an empty slot that the region's next unread one drifts into.
 * Returns the new state and which ids just arrived (they animate in).
 */
/**
 * Live: a corner always shows its newest words. The ones still among the newest keep their place;
 * newer ones take the places of those that fell out. The one you are reading never moves.
 */
function newestIn(prev: (string | null)[] | undefined, list: Thought[], n: number, reading: string | null, arrived: string[]): (string | null)[] {
  const want = [...list].sort((a, b) => (b.at ?? 0) - (a.at ?? 0)).slice(0, n).map(h => h.id);
  const old = (prev || []).slice(0, n); while (old.length < n) old.push(null);
  if (reading && old.includes(reading) && !want.includes(reading)) { want.pop(); want.push(reading); }
  const keep = old.map(id => (id && want.includes(id) ? id : null));
  const rest = want.filter(id => !keep.includes(id));
  return keep.map((id, i) => {
    if (id) return id;
    const nx = rest.shift() ?? null;
    if (nx && old[i]) arrived.push(nx);
    return nx;
  });
}

export function fillSlots(H: HumanState, reading: string | null): { H: HumanState; arrived: string[] } {
  const slots: Record<string, (string | null)[]> = { ...H.slots }; const arrived: string[] = [];
  if (LIVE_MODE) {
    const all = remoteList().filter(h => !gone(H, h.id, reading));
    for (const [th] of REGIONS) slots[th] = newestIn(slots[th], all.filter(h => (th === NEAR ? !!h.near : h.th === th)), SLOTS, reading, arrived);
    // Yeni: the newest of all, also shown in their own corner
    slots.yeni = newestIn(slots.yeni, all, SLOTS_NEW, reading, arrived);
    return { H: { ...H, slots }, arrived };
  }
  const used = new Set(Object.entries(slots).filter(([k]) => k !== NEAR).flatMap(([, v]) => v).filter(Boolean) as string[]);
  for (const [th] of REGIONS) {
    const arr = (slots[th] || []).slice(0, SLOTS); while (arr.length < SLOTS) arr.push(null);
    // Yakınımdakiler shows near ones a second time, so it keeps its own list of what is placed
    const near = th === NEAR;
    const taken = near ? new Set(arr.filter(Boolean) as string[]) : used;
    const real = remoteList().filter(h => (near ? !!h.near : h.th === th) && !gone(H, h.id, reading) && !taken.has(h.id))
      .sort((a, b) => Number(unread(H, b.id)) - Number(unread(H, a.id)) || (b.at ?? 0) - (a.at ?? 0));
    const samples = LIVE_MODE ? [] : POOL.filter(h => h.th === th && !h.reserve && !gone(H, h.id, reading) && !used.has(h.id)).sort((a, b) => hash(a.id + 'o') - hash(b.id + 'o'));
    const queue = [...real, ...samples];
    for (let i = 0; i < SLOTS; i++) {
      const cur = arr[i];
      const bump = !!cur && cur !== reading && !!POOL_BY_ID[cur] && (LIVE_MODE || !!queue[0]?.remote);
      if (!cur || gone(H, cur, reading) || bump) { const nx = queue.shift(); arr[i] = nx ? nx.id : null; if (nx) { taken.add(nx.id); if (cur) arrived.push(nx.id); } }
    }
    makeRoom(arr, queue.filter(h => unread(H, h.id)).map(h => h.id), H, reading, arrived, taken);
    slots[th] = arr;
  }
  const nw = (slots.yeni || []).slice(0, SLOTS_NEW); while (nw.length < SLOTS_NEW) nw.push(null);
  const nq = H.newIds.filter(id => !gone(H, id, reading) && !nw.includes(id) && (!LIVE_MODE || !POOL_BY_ID[id]));
  for (let i = 0; i < SLOTS_NEW; i++) { if (!nw[i] || gone(H, nw[i]!, reading) || (LIVE_MODE && !!POOL_BY_ID[nw[i]!])) { const nx = nq.shift() || null; nw[i] = nx; if (nx) arrived.push(nx); } }
  makeRoom(nw, nq.filter(id => unread(H, id)), H, reading, arrived);
  slots.yeni = nw;
  return { H: { ...H, slots }, arrived };
}
/** new anonymous Unsaids arrive from the held-back samples */
export function receiveNew(H: HumanState, n: number): { H: HumanState; added: Thought[] } {
  if (LIVE_MODE) {
    // real arrivals: the newest words you have not met yet
    const add = remoteList().filter(h => !H.newIds.includes(h.id) && !H.seen.includes(h.id) && !H.hidden.includes(h.id) && (h.at ?? 0) > (H.lastVisit || 0) - 7 * DAY)
      .sort((a, b) => (a.at ?? 0) - (b.at ?? 0)).slice(0, n);
    return { H: { ...H, newIds: [...H.newIds, ...add.map(h => h.id)] }, added: add };
  }
  const add = POOL.filter(h => h.reserve && !H.newIds.includes(h.id) && !H.seen.includes(h.id)).sort((a, b) => hash(a.id) - hash(b.id)).slice(0, n);
  return { H: { ...H, newIds: [...H.newIds, ...add.map(h => h.id)] }, added: add };
}
/** opening Gökyüzü: a few new ones the first time, 2–3 more after a while away */
export function humanEnter(H: HumanState, now: number): { H: HumanState; fresh: boolean } {
  const gap = now - (H.lastVisit || 0);
  let next = H;
  if (LIVE_MODE) next = receiveNew(H, 6).H;
  else if (!H.lastVisit) next = receiveNew(H, 4).H; else if (gap > 60e3) next = receiveNew(H, 2 + (hash(String(Math.floor(now / DAY) + H.newIds.length)) % 2)).H;
  next = { ...next, lastVisit: now };
  return { H: next, fresh: next.newIds.some(id => !next.seen.includes(id) && !next.hidden.includes(id)) };
}

/**
 * When lights reach the author: on the whole hour, at least 20 minutes after it went up. Everyone's
 * lights arrive together on the hour, so the timing never tells who left one.
 */
export function lightsAt(publishedAt: number): number {
  const d = new Date(publishedAt + 20 * 60e3);
  if (d.getMinutes() || d.getSeconds() || d.getMilliseconds()) d.setMinutes(60, 0, 0);
  return d.getTime();
}
/** a "Bende de" note arrives as soon as it has been checked (a few minutes) */
export const NOTE_DELAY = 5 * 60e3;
/** lights reach the author in hourly batches, "Bende de" words after their check: phrases only, never a number */
export function receivedLights(e: Unsaid | undefined, now: number): string[] {
  const p = e?.public; if (!e || !p || p.state !== 'published' || !p.publishedAt) return [];
  if (LIVE_MODE) {
    if (!p.sid || !p.recv) return [];
    const out = LIGHTS.map(l => l[0]).filter(k => (p.recv!.lights[k] ?? 0) > 0);
    if (p.recv.echoes.length) out.push('bendede');
    return out;
  }
  const h = hash(e.id); const keys = LIGHTS.map(l => l[0]); const out: string[] = [];
  if (now >= lightsAt(p.publishedAt)) for (let i = 0; i < 2 + (h % 3); i++) { const k = keys[(h >>> (i * 3)) % keys.length]; if (!out.includes(k)) out.push(k); }
  if ((h % 2 || e.demo) && now >= p.publishedAt + NOTE_DELAY) out.push('bendede');
  return out;
}
/** what reached you through "Bende de": only words people chose to show, never who wrote them */
export function receivedNotes(e: Unsaid, app: AppState, now: number): { id: string; t: string }[] {
  if (app.settings.notes === false || !receivedLights(e, now).includes('bendede')) return [];
  if (LIVE_MODE) return (e.public?.recv?.echoes ?? []).map(x => ({ id: `${e.id}:${x.at}`, t: x.text })).filter(x => !app.hiddenNotes.includes(x.id));
  const h = hash(e.id + 'n'); const n = 1 + (h % 2); const out: { id: string; t: string }[] = [];
  for (let i = 0; i < n; i++) { const id = e.id + ':' + i; if (!app.hiddenNotes.includes(id)) out.push({ id, t: NOTE_SAMPLES[(h >>> (i * 4)) % NOTE_SAMPLES.length] }); }
  return out;
}
export const myLight = (app: AppState, id: string) => app.human.lights[id] || null;
export const twinOf = (list: Unsaid[], hid: string) => list.find(e => e.echoOf === hid);
/** glow saturates at 3 steps: a few lights look like many, so it never becomes a scoreboard */
export function glowOf(h: Thought, app: AppState, list: Unsaid[], now: number): number {
  let g = h.mine ? (receivedLights(list.find(e => e.id === h.eid), now).length ? 2 : 0) : h.remote ? (h.glow ?? 0) : hash(h.id + 'g') % 4;
  if (myLight(app, h.id)) g++;
  return Math.min(3, g);
}
export const GLOW = [0, 0.4, 0.62, 0.88];

/* ---------- time travel (Unsaid+) ---------- */
const ML = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export function monthList(now: number) {
  const d = new Date(now); const out: { key: string; label: string; now: boolean }[] = [];
  for (let i = 0; i < 12; i++) { const m = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push({ key: `${m.getFullYear()}-${m.getMonth() + 1}`, label: `${ML[m.getMonth()]} ${m.getFullYear()}`, now: i === 0 }); }
  return out;
}
/** the sky of a past month: nine per region and seven "new" ones, the same every time for that month */
export function pastPick(key: string): Record<string, string[]> {
  const pick: Record<string, string[]> = {};
  for (const [th] of REGIONS) pick[th] = POOL.filter(h => h.th === th).sort((a, b) => hash(a.id + key) - hash(b.id + key)).slice(0, 9).map(h => h.id);
  pick.yeni = POOL.filter(h => h.th !== NEAR).sort((a, b) => hash(a.id + key + 'c') - hash(b.id + key + 'c')).slice(0, 7).map(h => h.id);
  return pick;
}
export const canPublish = (e: Unsaid) => !isSealed(e);

/* ---------- which corner of the sky ---------- */
export const SKY_THEMES = ['aile', 'ozlem', 'degisim', 'umut', 'gurur', 'sevgi'] as const;
const CUES: Record<string, string[]> = {
  aile: ['anne', 'baba', 'kardeş', 'abla', 'abi', 'ağabey', 'dede', 'nine', 'babaanne', 'anneanne', 'oğlum', 'kızım', 'çocuğum', 'ailem', 'eşim'],
  ozlem: ['özlü', 'özle', 'keşke', 'eskiden', 'çocukken', 'hatırl', 'artık yok', 'kaybett', 'gitti', 'vefat'],
  degisim: ['değiş', 'bıraktım', 'karar', 'taşındım', 'ayrıldım', 'yeni bir', 'artık ben', 'kendim'],
  umut: ['umut', 'umarım', 'bir gün', 'olacak', 'inanıyorum', 'başvur', 'hayal', 'gelecek'],
  gurur: ['gurur', 'başardım', 'bitirdim', 'kazandım', 'geçtim', 'ilk kez', 'yaptım'],
  sevgi: ['sevgi', 'seviyorum', 'sevdi', 'aşk', 'sarıl', 'gülümse', 'arkadaş', 'teşekkür'],
};
/** a first guess for where words belong; the person can always choose another corner */
export function guessTheme(text: string): string {
  const t = text.toLocaleLowerCase('tr-TR'); let best = 'degisim', score = 0;
  for (const th of SKY_THEMES) { const n = CUES[th].filter(c => t.includes(c)).length; if (n > score) { score = n; best = th; } }
  return best;
}
