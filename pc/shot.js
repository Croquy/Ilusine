const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  p.on('console', m => console.log('console:', m.text())); p.on('pageerror', e => console.log('ERR', e.message));
  const [,, q, out, warm] = process.argv;
  await p.goto('file:///home/claude/ilusine/pc/dist/ilusine-pc.html?' + q);
  await p.waitForTimeout(1500);
  if (warm) await p.evaluate(w => window.__warm(+w), warm);
  await p.waitForTimeout(2500);
  await p.screenshot({ path: out });
  await b.close();
})();
