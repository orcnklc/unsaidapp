const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = '/home/user/unsaidapp/dist';
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html'); r.setHeader('Content-Type', { '.html':'text/html', '.js':'application/javascript', '.ttf':'font/ttf' }[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); }).listen(8131);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); const W = ms => p.waitForTimeout(ms);
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const R = []; const ok = (n, c) => R.push((c ? 'PASS ' : 'FAIL ') + n);
  const S = () => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('unsaid.v1') || '{}')));
  const find = async t => (await S()).find(u => JSON.stringify(u.versions.at(-1)?.blocks || u.draft || []).includes(t));
  const hold = async (loc, ms = 1300) => { const bb = await loc.boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await W(ms); await p.mouse.up(); await W(900); };
  const btn = (n, exact = true) => p.getByRole('button', { name: n, exact });
  const open = async id => { await p.goto('http://localhost:8131/unsaid/' + id); await W(1800); };
  await p.goto('http://localhost:8131/'); await W(400); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('unsaid.app.v1', JSON.stringify({ onboarded: true, seq: 0 })); }); await p.goto('http://localhost:'+new URL(p.url()).port+'/'); await W(2000);
  await p.getByText('Örnek Unsaid’lerle dene').click(); await W(2500);

  const bus = await find('otobüste'); await open(bus.id); await p.screenshot({ path: 'c_detail.png' });
  ok('durum çipi', await p.getByText('Gizli · yalnızca sen').isVisible());
  ok('sürüm seçicisi', await btn(/^Sürüm 2 · /, false).count() === 1);
  await btn(/^Orijinal · /, false).click(); await W(500); await p.screenshot({ path: 'c_old.png' });
  ok('orijinali gösterir + eski sürüm notu', await p.getByText('Eski sürüm').isVisible() && await p.getByText('Bugün otobüste biri bana yer verdi.', { exact: true }).isVisible());
  ok('zaman çizgisi', await p.getByText('ZAMAN ÇİZGİSİ').isVisible() && await p.getByText(/· SÜRÜM 2$/).count() === 1);
  ok('hatırlatma kartı', await p.getByText(/^Hatırlatma · /).isVisible());
  await btn('Kaldır').click(); await W(600);
  ok('hatırlatma kaldırılır', (await find('otobüste')).reminder.state === 'cancelled');

  await btn('Not ekle').click(); await W(1000); await p.screenshot({ path: 'c_reflect.png' });
  await p.keyboard.type('Şimdi daha iyi anlıyorum.'); await btn('Notu kaydet').click(); await W(1200);
  ok('not eklendi ve zaman çizgisinde', (await find('otobüste')).reflections.length === 1 && await p.getByText('Şimdi daha iyi anlıyorum.').isVisible());
  await p.getByLabel('Notu sil').click(); await W(700); await btn('Notu sil').last().click(); await W(700);
  ok('not silindi', (await find('otobüste')).reflections.length === 0);

  await btn('Düzenle').click(); await W(1000); await p.screenshot({ path: 'c_edit.png' });
  ok('yeni sürüm çipi', await p.getByText('Yeni sürüm · 3').isVisible());
  await p.keyboard.press('End'); await p.keyboard.type(' Teşekkür ederim.'); await W(300);
  await p.getByLabel('Geri', { exact: true }).last().click(); await W(700);
  ok('değişiklik varken geri → kaydedilsin mi', await p.getByText('Kaydedilsin mi?').isVisible());
  await btn('Yeni sürüm olarak kaydet').click(); await W(1200);
  const b3 = await find('Teşekkür'); ok('sürüm 3 kaydedildi, orijinal değişmedi', b3 && b3.versions.length === 3 && JSON.stringify(b3.versions[0].blocks).includes('yer verdi.'));

  await p.getByLabel('Diğer işlemler').click(); await W(700); await p.screenshot({ path: 'c_menu.png' });
  const n0 = (await S()).length; await btn('Kopyasını oluştur').click(); await W(1300);
  ok('kopya taslak olarak açıldı', (await S()).length === n0 + 1 && await p.getByText('Taslak', { exact: true }).isVisible());
  await btn('Devam et').click(); await W(1000); await p.screenshot({ path: 'c_draft_write.png' });
  await p.keyboard.press('End'); await p.keyboard.type(' Ek.'); await W(900);
  await p.getByLabel('Bitti', { exact: true }).click(); await W(2800);
  ok('taslakta Bitti → karar ekranı', p.url().includes('/decide/'));
  await btn('Gizli tut').click(); await W(1400);

  const sealed = (await S()).find(u => u.state === 'sealed' && u.sealedUntil > Date.now() + 5 * 864e5); await open(sealed.id); await p.screenshot({ path: 'c_sealed.png' });
  ok('mühürlüde içerik yok', !(await p.getByText(/Babama/).count()) && await p.getByText('Daha uzun mühürle').isVisible());
  const ready = (await S()).find(u => u.state === 'sealed' && u.sealedUntil < Date.now()); await open(ready.id); await p.screenshot({ path: 'c_ready.png' });
  await btn('Aç').click(); await W(400); await p.screenshot({ path: 'c_crack.png' }); await W(1500);
  ok('mühür açıldı, içerik göründü', (await S()).find(u => u.id === ready.id).state === 'kept' && await p.getByText(/Bir ay sonraki bana/).isVisible());
  ok('zaman çizgisinde AÇILDI', await p.getByText(/· AÇILDI$/).isVisible()); await p.screenshot({ path: 'c_opened.png' });

  await btn('Mühürle').click(); await W(800); await p.getByRole('radio', { name: '1 gün' }).click(); await hold(p.getByLabel('Basılı tut', { exact: true }));
  ok('ayrıntıdan mühürle', (await S()).find(u => u.id === ready.id).state === 'sealed' && await p.getByText('Mühürlü', { exact: true }).first().isVisible());
  await p.screenshot({ path: 'c_closing.png' });

  const dog = await find('Doğru kararı'); await open(dog.id); const n1 = (await S()).length;
  await p.getByLabel('Diğer işlemler').click(); await W(600); await btn('Unut').click(); await W(600); await hold(p.getByLabel('Basılı tut', { exact: true })); await W(600);
  ok('ayrıntıdan unut', (await S()).length === n1 - 1);
  console.log(R.join('\n')); console.log(errs.slice(0, 6).join('\n') || 'NO ERRORS'); await b.close(); srv.close();
})();
