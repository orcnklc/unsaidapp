const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = '/home/user/unsaidapp/dist';
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html'); r.setHeader('Content-Type', { '.html':'text/html', '.js':'application/javascript', '.ttf':'font/ttf' }[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); }).listen(8141);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); const W = ms => p.waitForTimeout(ms);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  try {
    await p.goto('http://localhost:8141/'); await W(400); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('unsaid.app.v1', JSON.stringify({ onboarded: true, seq: 0 })); }); await p.goto('http://localhost:8141/'); await W(2000);
    await p.getByText('Örnek Unsaid’lerle dene').click(); await W(2000);
    await p.goto('http://localhost:8141/compose'); await W(1500);
    await p.keyboard.type('Pop testi'); await W(300);
    await p.getByRole('button', { name: 'Bitti' }).click(); await W(2600);
    await p.getByRole('button', { name: /^Gizli tut/ }).locator('visible=true').first().click();
    const ys = [];
    for (let i = 0; i < 12; i++) {
      await W(110);
      const bb = await p.getByLabel('Gizli: Pop testi').boundingBox().catch(() => null);
      ys.push(bb ? `${Math.round(bb.y + bb.height / 2)}:${Math.round(bb.width)}` : '-');
      if (i === 4 || i === 6) await p.screenshot({ path: `p_pop${i}.png` });
    }
    console.log('board center-y:size over time', ys.join(' '));
    await p.getByRole('tab', { name: 'Gökyüzü' }).click(); await W(2500); await p.getByRole('button', { name: 'Anladım' }).click();
    await W(5500); await p.screenshot({ path: 'p_sky.png' });
    console.log('errors', errs);
  } catch (e) { console.log('CRASH', e.message); }
  await b.close(); srv.close();
})();
