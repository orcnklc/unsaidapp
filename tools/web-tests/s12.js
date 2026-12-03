const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = '/home/user/unsaidapp/dist';
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html'); r.setHeader('Content-Type', { '.html':'text/html', '.js':'application/javascript', '.ttf':'font/ttf' }[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); }).listen(8142);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); const W = ms => p.waitForTimeout(ms);
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !m.text().includes('vibrate') && errs.push(m.text()));
  const R = []; const ok = (n, c) => R.push((c ? 'PASS ' : 'FAIL ') + n);
  const btn = (n, exact = true) => p.getByRole('button', { name: n, exact }).locator('visible=true').first();
  const vis = async (t, o = {}) => (await p.getByText(t, o).locator('visible=true').count().catch(() => 0)) > 0;
  const A = () => p.evaluate(() => JSON.parse(localStorage.getItem('unsaid.app.v1') || 'null'));
  const S = () => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('unsaid.v1') || '{}')));
  try {
    await p.goto('http://localhost:8142/'); await W(400); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('unsaid.app.v1', JSON.stringify({ onboarded: true, seq: 0 })); }); await p.goto('http://localhost:8142/'); await W(2000);
    await p.getByText('Örnek Unsaid’lerle dene').click(); await W(2000);
    await p.getByRole('tab', { name: 'Gökyüzü' }).click(); await W(2500); await btn('Anladım').click(); await W(800);
    // one door
    await btn('Rastgele aç').click(); await W(1600); await p.screenshot({ path: 'q_card.png' });
    ok('kart: tek kapı (Bende de ilk başta görünmüyor)', await btn('Anlıyorum').isVisible() && !(await vis('Bende de', { exact: true })));
    await btn('Anlıyorum').click(); await W(900); await p.screenshot({ path: 'q_picks.png' });
    ok('Anlıyorum → sözler + vurgulu Bende de', await p.getByRole('radio', { name: 'Yanındayım' }).isVisible() && await btn('Bende de: kendi sözünle yaz').isVisible());
    await p.getByRole('radio', { name: 'Yanındayım' }).click(); await W(800); await p.screenshot({ path: 'q_lit.png' });
    ok('söz seçilince Bende de kartta kalıyor', await btn('Bende de: kendi sözünle yaz').isVisible());
    const readId = (await A()).human.seen.slice(-1)[0];
    await btn('Bende de: kendi sözünle yaz').click(); await W(1500);
    ok('Bende de → yazma ekranı', await vis('Bende de · yalnızca sen'));
    await p.goBack(); await W(1500);
    // nearby
    const nearBefore = await p.getByLabel(/^(Anonim|Yeni) bir Unsaid$/).count();
    await btn('Yakınımdakiler').click(); await W(900); await p.screenshot({ path: 'q_near_sheet.png' });
    ok('Yakınımdakiler: önce izin ekranı', await vis('Kabaca, şehrin kadar') && await vis('Kesin konumun hiçbir yere gitmez.'));
    await btn('Aç').click(); await W(1800); await p.screenshot({ path: 'q_near.png' });
    const nearAfter = await p.getByLabel(/^(Anonim|Yeni) bir Unsaid$/).count();
    ok(`açınca yıldızlar geldi (${nearBefore}→${nearAfter})`, (await A()).settings.near === true && nearAfter === nearBefore + 14);
    ok('bölgeye uçtu', await vis('YAKINIMDAKİLER'));
    // read list
    await btn('İzlerin').click(); await W(1200);
    await p.getByRole('radio', { name: 'Okudukların' }).click(); await W(800); await p.screenshot({ path: 'q_read.png' });
    ok('Okudukların: okunan yazı listede', (await p.getByText('Yanındayım').locator('visible=true').count()) > 0);
    ok('Okudukların: Bende de vurgulu', await btn('Bende de').isVisible() || await btn('Seninki').isVisible());
    // sen switch
    await p.goto('http://localhost:8142/sen'); await W(1500);
    await p.getByRole('switch', { name: /Yakınımdakiler/ }).click(); await W(500);
    ok('Sen: kapatılabilir', (await A()).settings.near === false);
    console.log('errors', errs.slice(0, 5));
  } catch (e) { console.log('CRASH', e.message); await p.screenshot({ path: 'q_crash.png' }); }
  R.forEach(x => console.log(x)); await b.close(); srv.close();
})();
