// one Unsaid through its whole life; after every change, every screen must tell the same story
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = '/home/user/unsaidapp/dist';
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html'); r.setHeader('Content-Type', { '.html':'text/html', '.js':'application/javascript', '.ttf':'font/ttf' }[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); }).listen(8144);
const U = 'http://localhost:8144';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); const W = ms => p.waitForTimeout(ms);
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !m.text().includes('vibrate') && errs.push(m.text()));
  const R = []; const ok = (n, c) => R.push((c ? 'PASS ' : 'FAIL ') + n);
  const btn = (n, exact = true) => p.getByRole('button', { name: n, exact }).locator('visible=true').first();
  const vis = async (t, o = {}) => (await p.getByText(t, o).locator('visible=true').count().catch(() => 0)) > 0;
  const hold = async (loc, ms = 1300) => { const bb = await loc.boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await W(ms); await p.mouse.up(); await W(900); };
  const S = () => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('unsaid.v1') || '{}')));
  const A = () => p.evaluate(() => JSON.parse(localStorage.getItem('unsaid.app.v1') || 'null'));
  const TXT = 'Tutarlılık testi yazısı';
  // what Zaman should show, computed from the stored data and the demo clock
  const exp = async () => { const a = await A(), t = Date.now() + (a.clockOffset || 0), l = await S(); return { ready: l.filter(u => u.state === 'sealed' && u.sealedUntil <= t).length, waiting: l.filter(u => u.state === 'sealed' && u.sealedUntil > t).length }; };
  const me = async () => (await S()).find(u => JSON.stringify(u).includes(TXT));
  const go = async (path, ms = 1500) => { await p.goto(U + path); await W(ms); };
  // every place that lists Unsaids, asked the same question
  const where = async () => {
    const out = {};
    await go('/search'); out.search = await vis(TXT); out.sealedN = await p.getByText('Mühürlü Unsaid').locator('visible=true').count();
    for (const f of ['Gizli', 'Mühürlü', 'Gönderilen', 'Hatırlatmalı']) { await btn(f).click(); await W(350); out[f] = (await p.getByText(TXT).locator('visible=true').count()) > 0 || (f === 'Mühürlü' && (await me())?.state === 'sealed' && (await p.getByText('Mühürlü Unsaid').locator('visible=true').count()) > 0); }
    await go('/zaman'); out.zRem = (await p.getByText('HATIRLATMALAR').count()) > 0; out.zSealed = await p.getByRole('button', { name: /^(Mühürlü Unsaid|Gelecekteki sana), / }).count(); out.zReady = await p.getByRole('button', { name: 'Zamanı geldi. Dokun ve aç.' }).count(); out.zGrant = await vis(/için$/);
    await p.evaluate(() => { const a = JSON.parse(localStorage.getItem('unsaid.app.v1')); a.view = 'list'; localStorage.setItem('unsaid.app.v1', JSON.stringify(a)); });
    await go('/'); out.count = Number(((await p.getByText(/^\d+ Unsaid$/).first().textContent()) || '0').split(' ')[0]);
    out.list = await vis(TXT) || (((await me())?.state === 'sealed') && await vis('Mühürlü Unsaid'));
    return out;
  };
  try {
    await go('/', 400); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('unsaid.app.v1', JSON.stringify({ onboarded: true, seq: 0, human: { introSeen: true } })); }); await go('/', 2000);
    await p.getByText('Örnek Unsaid’lerle dene').click(); await W(2000);
    const n0 = (await S()).length;
    await go('/compose'); await p.keyboard.type(TXT); await W(400);
    await p.getByRole('button', { name: 'Bitti' }).click(); await W(2600);
    await p.getByRole('button', { name: /^Gizli tut/ }).locator('visible=true').first().click(); await W(1800);
    let w = await where(); let u = await me(); const base = w;
    ok('gizli: her yerde aynı', u.state === 'kept' && w.count === n0 + 1 && w.list && w.search && w.Gizli && !w.Mühürlü && !w.Hatırlatmalı && !w.Gönderilen);
    // reminder
    await go('/unsaid/' + u.id); await btn('Diğer işlemler').click(); await W(600); await btn('Hatırlat').click(); await W(700);
    await p.getByRole('radio', { name: '3 gün sonra' }).click(); await btn('Kur').click(); await W(1200);
    w = await where(); u = await me();
    ok('hatırlatma: detay, Zaman, arama aynı', u.reminder.state === 'scheduled' && w.Hatırlatmalı && w.zRem);
    // seal for 7 days WITHOUT a reminder: the 3-day reminder must go (it would call you to a seal you cannot open)
    await go('/unsaid/' + u.id); await btn('Mühürle').click(); await W(800);
    await p.getByRole('radio', { name: '7 gün' }).click();
    ok('mühür paneli: hatırlatmanın ne olacağını söylüyor', await vis('Önceki hatırlatma açılış anına taşınır'));
    const sw = p.getByRole('checkbox', { name: /Açılınca hatırlat/ }).locator('visible=true').first(); if (await sw.getAttribute('aria-checked') === 'true') await sw.click(); await W(300);
    ok('kapatınca: "Önceki hatırlatma kalkar"', await vis('Önceki hatırlatma kalkar'));
    await hold(p.getByLabel('Basılı tut', { exact: true })); await W(1500);
    u = await me(); w = await where();
    ok('mühür: 3 günlük hatırlatma kalktı', u.state === 'sealed' && u.reminder.state === 'cancelled' && !w.Hatırlatmalı);
    ok('mühür: her yerde Mühürlü, içerik yok', w.Mühürlü && !w.Gizli && w.zSealed === base.zSealed + 1 && w.zReady === base.zReady && w.sealedN === base.sealedN + 1 && w.list && !(await (async () => { await go('/search'); await p.getByLabel('Unsaid’lerinde ara').fill('Tutarlılık'); await W(400); return vis(TXT); })()));
    // sealed: only "remind at opening"
    await go('/unsaid/' + u.id); await btn('Diğer işlemler').click(); await W(600); await btn('Hatırlatma').click(); await W(700);
    ok('mühürlüde yalnızca "Açılınca hatırlat"', await btn('Açılınca hatırlat').isVisible() && !(await vis('1 saat sonra')));
    await btn('Açılınca hatırlat').click(); await W(1000); u = await me();
    ok('hatırlatma açılış anına kuruldu', u.reminder.state === 'scheduled' && u.reminder.at === u.sealedUntil);
    // time passes
    await go('/sen'); for (let i = 0; i < 8; i++) { await btn('+1 gün').click(); await W(150); }
    await go('/'); await W(1500);
    ok('zamanı gelince üstte bildirim', await vis('Bir Unsaid’in açılmaya hazır.'));
    w = await where(); let e = await exp(); ok(`Zaman: açılmaya hazır (${w.zReady}/${e.ready})`, w.zReady === e.ready && w.zSealed === e.waiting && (await p.evaluate(() => 0)) === 0);
    await go('/unsaid/' + u.id); await btn('Aç').click(); await W(1800); u = await me(); w = await where();
    ok('açıldı: tekrar gizli, hatırlatma bitti, içerik görünür', u.state === 'kept' && u.openedAt && u.reminder.state !== 'scheduled' && w.Gizli && !w.Mühürlü && !w.Hatırlatmalı && w.zReady === (await exp()).ready && w.zSealed === (await exp()).waiting && w.search);
    // sky
    await go('/public/' + u.id); await p.getByRole('checkbox').click(); await btn('Gökyüzüne gönder').click(); await W(4000);
    u = await me(); ok('gökyüzü: incelemede', u.public.state === 'pending');
    await go('/unsaid/' + u.id); await btn('Demo: onayla').click(); await W(800);
    const mineN = (await S()).filter(x => x.public && x.public.state === 'published').length;
    await go('/gokyuzu', 2500); ok(`yayında: gökyüzünde "Senin" yıldızları (${mineN})`, (await p.getByLabel('Senin bıraktığın Unsaid').count()) === mineN);
    await go('/felt?tab=in'); ok('İzlerin: Sana gelenler’de', await vis(TXT));
    await go('/unsaid/' + u.id); await btn('Geri çek').click(); await W(800);
    await go('/gokyuzu', 2500); ok('geri çekilince gökyüzünden gitti', (await p.getByLabel('Senin bıraktığın Unsaid').count()) === mineN - 1);
    await go('/felt?tab=in'); ok('geri çekilince İzlerin’den gitti', !(await vis(TXT)));
    // send (surprise tomorrow), then revoke
    await go('/share/' + u.id); await p.getByLabel('Kime?').fill('Ece'); await p.getByRole('radio', { name: /Sürpriz/ }).click(); await p.getByRole('radio', { name: 'Yarın' }).click();
    await btn('Önizle').click(); await W(900); await p.getByRole('checkbox').click(); await btn('Gönderimi hazırla').click(); await W(1500);
    w = await where(); ok('gönderim: Zaman ve arama aynı', w.zGrant && w.Gönderilen);
    u = await me(); await go(`/grant/${u.id}?g=${u.shares[0].id}`); await btn('Erişimi iptal et').click(); await W(600);
    await p.getByRole('button', { name: 'Erişimi iptal et', exact: true }).locator('visible=true').last().click(); await W(900);
    w = await where(); ok('iptal: Zaman ve aramadan çıktı', !w.zGrant && !w.Gönderilen);
    // forget
    await go('/unsaid/' + u.id); await btn('Diğer işlemler').click(); await W(600); await btn('Unut').click(); await W(700);
    await hold(p.getByLabel('Basılı tut', { exact: true })); await W(1500);
    w = await where(); ok('unutuldu: hiçbir yerde yok', !(await me()) && w.count === n0 && !w.list && !w.search && w.zSealed === (await exp()).waiting && w.zReady === (await exp()).ready);
    console.log('errors', errs.slice(0, 5));
  } catch (e) { console.log('CRASH', e.message.split('\n')[0]); await p.screenshot({ path: 't_crash.png' }); }
  R.forEach(x => console.log(x)); await b.close(); srv.close();
})();
