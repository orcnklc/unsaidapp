const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = '/home/user/unsaidapp/dist';
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html'); r.setHeader('Content-Type', { '.html':'text/html', '.js':'application/javascript', '.ttf':'font/ttf' }[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); }).listen(8143);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage(); const W = ms => p.waitForTimeout(ms);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8143/'); await W(400); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('unsaid.app.v1', JSON.stringify({ onboarded: true, seq: 0, human: { introSeen: true } })); }); await p.goto('http://localhost:8143/'); await W(2000);
  await p.getByText('Örnek Unsaid’lerle dene').click(); await W(2000);
  await p.getByRole('tab', { name: 'Gökyüzü' }).click(); await W(2500);
  await p.getByRole('button', { name: 'Gökyüzüne bırak' }).click(); await W(1000); await p.screenshot({ path: 'r_sheet.png' });
  await p.getByRole('button', { name: /^Kardeşime/ }).first().click(); await W(1500); await p.screenshot({ path: 'r_pub.png' });
  console.log('errors', errs); await b.close(); srv.close();
})();
