const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
  const v = await ctx.newPage(); const W = ms => v.waitForTimeout(ms);
  await v.goto('file:///home/user/unsaid-demo/v3.html'); await W(1200);
  await v.evaluate(() => { S.onboarded = true; UI.stack = [{ v: 'home' }]; render(); }); await W(600);
  await v.click('.tabfab'); await W(900); await v.keyboard.type('Babama hiç söylemedim.'); await W(400); await v.screenshot({ path: 'v3_typed.png' });
  await v.click('.cdone'); await W(2600); await v.screenshot({ path: 'v3_decide.png' });
  await v.click('.orb-opt[data-act="d-seal"]'); await W(900); await v.screenshot({ path: 'v3_seal.png' });
  await v.evaluate(() => { UI.sheet = null; render(); }); await W(300);
  await v.click('.pubtoggle'); await W(500); await v.screenshot({ path: 'v3_pub.png' });
  await v.click('.orb-opt[data-act="d-keep"]'); await W(300); await v.screenshot({ path: 'v3_hud.png' }); await W(1500); await v.screenshot({ path: 'v3_landed.png' });
  await b.close();
})();
