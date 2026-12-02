const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
  const v = await ctx.newPage(); const W = ms => v.waitForTimeout(ms);
  await v.goto('file:///home/user/unsaid-demo/v3.html'); await W(1200);
  await v.evaluate(async () => { S.onboarded = true; await ACT.seed(); UI.banner = null; document.querySelector('.banner')?.remove(); }); await W(1200);
  await v.evaluate(() => { UI.stack = [{ v: 'human' }]; humanEnter(); render(); }); await W(1800); await v.screenshot({ path: 'v8_sky.png' });
  if (await v.$('[data-act="intro-ok"]')) { await v.screenshot({ path: 'v8_intro.png' }); await v.click('[data-act="intro-ok"]'); await W(700); }
  await v.evaluate(() => ACT.hfly({ r: 'ozlem' })); await W(1500); await v.screenshot({ path: 'v8_region.png' });
  const id = await v.evaluate(() => S.human.slots.ozlem.find(Boolean));
  await v.evaluate(id => { const el = document.querySelector(`#hworld .sp[data-h="${id}"]`); ACT.thought({ h: id }, el); }, id); await W(1200); await v.screenshot({ path: 'v8_card.png' });
  await v.click('#tcard .lightbtn'); await W(1000); await v.screenshot({ path: 'v8_lit.png' });
  await v.evaluate(() => ACT['thought-close']()); await W(1200);
  await v.evaluate(() => ACT.hzoom({ d: 'fit' })); await W(1300); await v.screenshot({ path: 'v8_fit.png' });
  await v.evaluate(() => { UI.stack = [{ v: 'human' }, { v: 'felt' }]; UI.feltTab = 'in'; render(); }); await W(900); await v.screenshot({ path: 'v8_felt.png' });
  await v.evaluate(() => { UI.stack = [{ v: 'human' }, { v: 'travel' }]; render(); }); await W(900); await v.screenshot({ path: 'v8_travel.png' });
  const e = await v.evaluate(() => S.entries.find(x => x.state === 'kept' && !x.public && x.versions[0].blocks[0].type === 'text').id);
  await v.evaluate(id => { UI.pub = { consent: false }; UI.stack = [{ v: 'home' }, { v: 'public', id }]; render(); }, e); await W(900); await v.screenshot({ path: 'v8_public.png' });
  const h1 = await v.evaluate(() => 'h4'); await v.evaluate(() => { UI.stack = [{ v: 'human' }]; render(); openComposer('echo', { echoOf: 'h4', kind: 'text' }); }); await W(1000); await v.screenshot({ path: 'v8_echo.png' });
  await b.close();
})();
