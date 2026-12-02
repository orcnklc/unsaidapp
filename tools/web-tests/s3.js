const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = '/home/user/unsaidapp/dist';
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html'); r.setHeader('Content-Type', { '.html':'text/html', '.js':'application/javascript', '.ttf':'font/ttf' }[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); }).listen(8130);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); const W = ms => p.waitForTimeout(ms);
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const R = []; const ok = (n, c) => R.push((c ? 'PASS ' : 'FAIL ') + n);
  const S = () => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('unsaid.v1') || '{}')));
  const last = async () => (await S()).sort((a, b) => b.createdAt - a.createdAt)[0];
  const hold = async (loc, ms = 1300) => { const bb = await loc.boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await W(ms); await p.mouse.up(); await W(900); };
  const fab = () => p.getByLabel('Yeni bir Unsaid yaz', { exact: true });
  const write = async t => { await fab().click(); await W(900); await p.keyboard.type(t); await W(700); };
  const bitti = async () => { await p.getByRole('button', { name: 'Bitti' }).click(); await W(2600); };
  const opt = l => p.getByRole('button', { name: l, exact: true });
  await p.goto('http://localhost:8130/'); await W(400); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('unsaid.app.v1', JSON.stringify({ onboarded: true, seq: 0 })); }); await p.goto('http://localhost:'+new URL(p.url()).port+'/'); await W(2000);

  await p.getByLabel('Yazmaya başla').click(); await W(1000);
  await p.screenshot({ path: 'b_panel.png' });
  ok('panel: Bitti boşken pasif', await p.getByRole('button', { name: 'Bitti' }).isDisabled());
  ok('panel: ipucu günün sorusu', await p.locator('textarea').getAttribute('placeholder').then(x => x && x.includes('?')));
  await p.keyboard.type('Taslak olarak kalsın bu.'); await W(900);
  ok('yazarken kendiliğinden kaydediliyor', (await S()).length === 1 && await p.getByText('Kaydedildi').isVisible());
  await p.getByLabel('Taslak olarak kapat').first().click(); await W(1000);
  ok('× → taslak kaydedildi mesajı', await p.getByText('Taslak kaydedildi.').isVisible().catch(() => false));
  ok('taslak duruyor', (await last()).state === 'draft');

  await write('Babama hiç söylemedim.'); await p.screenshot({ path: 'b_typed.png' });
  await p.getByRole('button', { name: 'Bitti' }).click(); await W(500); await p.screenshot({ path: 'b_condense.png' }); await W(2200);
  await p.screenshot({ path: 'b_decide.png' });
  ok('Bitti → karar ekranı', p.url().includes('/decide/'));
  ok('6 seçenek', (await Promise.all(['Gizli tut', 'Mühürle', 'Birine gönder', 'Hatırlat', 'Taslak kalsın', 'Unut'].map(l => opt(l).count()))).every(c => c === 1));
  await opt('Gizli tut').click(); await W(500); await p.screenshot({ path: 'b_hud.png' }); await W(1200);
  const k1 = await last(); ok('Gizli tut → evrene döndü, gizli', !p.url().includes('/decide/') && k1.state === 'kept');
  await p.screenshot({ path: 'b_landed.png' });

  await write('Bunu bir hafta sonra oku.'); await bitti(); await opt('Mühürle').click(); await W(900);
  await p.screenshot({ path: 'b_seal.png' });
  ok('mühür paneli', await p.getByText('AÇILIŞ').isVisible());
  await p.getByRole('radio', { name: '7 gün' }).click(); await W(200);
  await hold(p.getByLabel('Basılı tut', { exact: true }));
  const s1 = await last(); ok('basılı tut → mühürlendi, 7 gün, hatırlatma', s1.state === 'sealed' && s1.sealedUntil > Date.now() + 6.9 * 864e5 && s1.reminder && s1.reminder.state === 'scheduled');
  ok('mühürden sonra evrene döndü', !p.url().includes('/decide/'));

  await write('Yarım kalan bir şey.'); await bitti(); await opt('Taslak kalsın').click(); await W(1200);
  ok('taslak kalsın', (await last()).state === 'draft' && await p.getByText('Taslak olarak kaydedildi.').isVisible().catch(() => false));

  const n0 = (await S()).length;
  await write('Bunu sil.'); await bitti(); await opt('Unut').click(); await W(800);
  ok('Unut onayı', await p.getByText('Unutulsun mu?').isVisible());
  await hold(p.getByLabel('Basılı tut', { exact: true })); await W(600);
  ok('silindi', (await S()).length === n0 && await p.getByText('Unutuldu').isVisible().catch(() => false));

  await write('Buna yarın dön.'); await bitti(); await opt('Hatırlat').click(); await W(800);
  await p.screenshot({ path: 'b_remind.png' });
  await p.getByRole('button', { name: 'Kur' }).click(); await W(1200);
  const r1 = await last(); ok('hatırlatma kuruldu', r1.reminder && r1.reminder.state === 'scheduled' && r1.state === 'kept');

  await write('Bunu herkes okuyabilir.'); await bitti(); await p.getByRole('switch').click(); await W(500);
  await p.screenshot({ path: 'b_pub.png' });
  ok('anahtar: Tut ve bırak, uyumsuzlar kapalı', await opt('Tut ve bırak').count() === 1 && await opt('Mühürle').isDisabled());
  await opt('Tut ve bırak').click(); await W(2200);
  const g1 = await last(); ok('gökyüzüne bırakıldı (incelemede)', g1.public && g1.public.state === 'pending');

  await write('Bazen yaşamak istemiyorum.'); await bitti();
  ok('zor an notu', await p.getByText('Zor bir an mı?').isVisible()); await p.screenshot({ path: 'b_safety.png' });
  // drag the star onto "Gizli tut"
  const core = await p.getByLabel(/Unsaid’in\./).boundingBox(); const tgt = await opt('Gizli tut').boundingBox();
  await p.mouse.move(core.x + core.width / 2, core.y + core.height / 2); await p.mouse.down();
  for (let k = 1; k <= 12; k++) { await p.mouse.move(core.x + core.width / 2 + (tgt.x + tgt.width / 2 - core.x - core.width / 2) * k / 12, core.y + core.height / 2 + (tgt.y + tgt.height / 2 - core.y - core.height / 2) * k / 12); await W(25); }
  await p.mouse.up(); await W(1600);
  ok('yıldızı sürükleyip seçmek', (await last()).state === 'kept' && !p.url().includes('/decide/'));
  console.log(R.join('\n')); console.log(errs.slice(0, 6).join('\n') || 'NO ERRORS'); await b.close(); srv.close();
})();
