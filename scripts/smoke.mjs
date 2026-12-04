// Headless smoke test. Usage: node scripts/smoke.mjs <folder-with-playwright> <url>
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const req = createRequire(path.resolve(process.argv[2] || '.', 'package.json'));
const { chromium } = req('playwright');
const url = process.argv[3] || 'http://127.0.0.1:5738/';
fs.mkdirSync('test-shots', { recursive: true });
const b = await chromium.launch();
const errors = [];
for (const [name, vp, touch] of [['desk', { width: 1280, height: 800 }, false], ['phone', { width: 375, height: 740 }, true]]) {
  const ctx = await b.newContext({ viewport: vp, hasTouch: touch, isMobile: touch });
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(`${name}: ${e.message}`));
  p.on('console', m => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
  await p.goto(url);
  await p.waitForTimeout(600);
  await p.screenshot({ path: `test-shots/${name}-title.png` });
  await p.click('[data-mode="classic"]');
  await p.waitForTimeout(300);
  await p.click('[data-close]');
  await p.waitForTimeout(200);
  await p.screenshot({ path: `test-shots/${name}-port.png`, fullPage: true });
  const sw = await p.evaluate(() => document.documentElement.scrollWidth);
  console.log(name, 'scrollWidth', sw, 'viewport', vp.width);
  // buy melons
  await p.click('[data-buy="melon"]');
  await p.waitForTimeout(200);
  await p.screenshot({ path: `test-shots/${name}-trade.png` });
  await p.click('#go');
  await p.waitForTimeout(300);
  // travel
  await p.click('#a-travel');
  await p.waitForTimeout(300);
  await p.click('.node[data-p="glitter"]');
  await p.waitForTimeout(200);
  await p.screenshot({ path: `test-shots/${name}-map.png` });
  await p.click('#launch');
  for (let i = 0; i < 20; i++) {
    await p.waitForTimeout(500);
    const choice = await p.$('.choice:not([disabled])');
    if (choice) { await p.screenshot({ path: `test-shots/${name}-enc.png` }); await choice.click(); await p.waitForTimeout(300); await p.click('#onward'); }
    if (!(await p.$('#travel.show'))) break;
  }
  await p.waitForTimeout(600);
  await p.screenshot({ path: `test-shots/${name}-arrived.png`, fullPage: true });
  const port = await p.textContent('#port h2');
  console.log(name, 'now at', port);
  const own = await p.$('[data-sell="melon"]:not([disabled])');
  if (own) { await own.click(); await p.waitForTimeout(200); await p.click('#go'); await p.waitForTimeout(400); }
  await p.screenshot({ path: `test-shots/${name}-sold.png` });
  for (const id of ['#a-bank', '#a-store']) {
    await p.click(id); await p.waitForTimeout(250);
    await p.screenshot({ path: `test-shots/${name}-${id.slice(3)}.png` });
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  }
  await p.click('#menu-btn'); await p.waitForTimeout(200);
  await p.click('#m-end'); await p.waitForTimeout(200);
  await p.click('#fin'); await p.waitForTimeout(600);
  await p.screenshot({ path: `test-shots/${name}-end.png` });
  console.log(name, 'end', (await p.textContent('.final'))?.trim());
  await ctx.close();
}
await b.close();
console.log('errors', errors.length ? errors : 'none');
