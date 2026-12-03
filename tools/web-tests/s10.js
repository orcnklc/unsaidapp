const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = '/home/user/unsaidapp/dist';
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html'); r.setHeader('Content-Type', { '.html':'text/html', '.js':'application/javascript', '.ttf':'font/ttf' }[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); }).listen(8140);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); const W = ms => p.waitForTimeout(ms);
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !m.text().includes('vibrate') && errs.push(m.text()));
  const R = []; const ok = (n, c) => R.push((c ? 'PASS ' : 'FAIL ') + n);
  const btn = (n, exact = true) => p.getByRole('button', { name: n, exact }).locator('visible=true').first();
  const A = () => p.evaluate(() => JSON.parse(localStorage.getItem('unsaid.app.v1') || 'null'));
  const S = () => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('unsaid.v1') || '{}')));
  const fps = () => p.evaluate(() => new Promise(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(Math.round(n / 2)); }; requestAnimationFrame(f); }));
  try {
    await p.goto('http://localhost:8140/'); await W(400); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('unsaid.app.v1', JSON.stringify({ onboarded: true, seq: 0 })); }); await p.goto('http://localhost:8140/'); await W(2000);
    await p.getByText('Örnek Unsaid’lerle dene').click(); await W(2000);
    console.log('fps board', await fps());
    // --- sky: the star you go to stays the star you read
    await p.getByRole('tab', { name: 'Gökyüzü' }).click(); await W(2500); await btn('Anladım').click(); await W(800);
    console.log('fps sky', await fps());
    await btn('Rastgele aç').click(); await W(1600);
    for (let i = 0; i < 4; i++) {
      await btn('Sonraki').click(); await W(1400);
      const a = await A(); const id = a.human.seen[a.human.seen.length - 1];
      const inSlot = Object.values(a.human.slots).flat().includes(id);
      ok(`Sonraki #${i + 1}: okunan yıldız yerinde duruyor`, inSlot);
    }
    await p.screenshot({ path: 'k_next.png' });
    await p.getByRole('button', { name: 'Kapat', exact: true }).first().click(); await W(1200);
    // --- search
    await p.getByRole('tab', { name: 'Evren' }).click(); await W(1200);
    await btn('Ara').click(); await W(900);
    await p.getByLabel('Unsaid’lerinde ara').fill('xqzw'); await W(400); ok('arama: sonuç yok', await p.getByText('“xqzw” için sonuç yok.').isVisible());
    await p.getByLabel('Unsaid’lerinde ara').fill('mühürlü'); await W(400);
    const n = await p.getByText('Mühürlü Unsaid').locator('visible=true').count(); ok(`arama: mühürlüler (${n})`, n > 0);
    await btn('Geri').click(); await W(900);
    // --- rapid double tap on a decision must not create two
    const before = (await S()).length;
    await p.goto('http://localhost:8140/compose'); await W(1500);
    await p.keyboard.type('Çift dokunma testi'); await W(400);
    await p.getByRole('button', { name: 'Bitti' }).click(); await W(2600);
    const opt = p.getByRole('button', { name: /^Gizli tut/ }).locator('visible=true').first();
    await opt.dblclick(); await W(2000);
    const after = await S(); ok(`çift dokunma tek Unsaid (${before}→${after.length})`, after.length === before + 1 && after.filter(u => textOf(u) === 'Çift dokunma testi').length === 1);
    console.log('errors', errs.slice(0, 5));
  } catch (e) { console.log('CRASH', e.message); await p.screenshot({ path: 'k_crash.png' }); }
  R.forEach(x => console.log(x)); await b.close(); srv.close();
  function textOf(u) { return (u.versions.at(-1)?.blocks ?? u.draft ?? []).map(b => b.text || '').join(''); }
})();
