const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
  const v = await ctx.newPage(); const W = ms => v.waitForTimeout(ms);
  await v.goto('file:///home/user/unsaid-demo/v3.html'); await W(1200);
  await v.evaluate(async () => { S.onboarded = true; await ACT.seed(); UI.banner = null; }); await W(1500);
  const vid = await v.evaluate(() => S.entries.find(e => e.versions[0] && e.versions[0].blocks[0].type === 'voice').id);
  await v.evaluate(id => { document.querySelector('.banner')?.remove(); UI.stack = [{ v: 'home' }, { v: 'detail', id }]; render(); }, vid); await W(900); await v.screenshot({ path: 'v6_voice.png' });
  const did = await v.evaluate(() => S.entries.find(e => e.versions[0] && e.versions[0].blocks[0].type === 'drawing').id);
  await v.evaluate(id => { UI.stack = [{ v: 'home' }, { v: 'detail', id }]; render(); }, did); await W(900); await v.screenshot({ path: 'v6_drawing.png' });
  await v.evaluate(() => { UI.stack = [{ v: 'home' }]; render(); }); await W(400);
  await v.click('.tabfab'); await W(800); await v.keyboard.type('Bugün denize baktım.'); await v.click('[data-act="add-draw"]'); await W(900); await v.screenshot({ path: 'v6_draw.png' });
  await v.click('[data-act="draw-cancel"]'); await W(500); await v.click('[data-act="add-voice"]'); await W(800); await v.screenshot({ path: 'v6_voicesheet.png' });
  await b.close();
})();
