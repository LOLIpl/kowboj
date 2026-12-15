// Test gry w przeglądarce bez interakcji: steruje grą przez window.__game i robi zrzuty ekranu.
// Wymaga: npm i -D playwright  (oraz serwera, np. npx serve -l 8765)
// Użycie: node tools/gtest.mjs http://localhost:8765/kowboj?q=medium shots/test tools/scenario.json
// (bez .html: npx serve przekierowuje kowboj.html -> kowboj i gubi ?q=)
import { chromium } from 'playwright';
import fs from 'fs';
const [,, url, prefix, scenario, w = '1280', h = '720'] = process.argv;
const steps = JSON.parse(fs.readFileSync(scenario, 'utf8'));
const opts = { headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] };   // prawdziwa karta graficzna, gdy jest
const browser = await chromium.launch({ channel: 'chrome', ...opts }).catch(() => chromium.launch(opts));
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
const logs = [];
page.on('console', m => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', e => logs.push(`[pageerror] ${e.message}`));
await page.goto(url);
await page.click('#play');
await page.waitForFunction("window.__game && (window.__game.GAME.ready || document.getElementById('err').style.display==='block')", null, { timeout: 300000 });
await page.evaluate(() => { window.__game.GAME.paused = true; document.getElementById('loader').style.display = 'none'; });
for (const s of steps) {
  const r = await page.evaluate(code => { const G = window.__game; return eval(code); }, s.code);
  if (r !== undefined) logs.push(`[${s.name}] ` + JSON.stringify(r));
  if (s.shot !== false) await page.screenshot({ path: `${prefix}_${s.name}.png` });
}
console.log(logs.join('\n'));
await browser.close();
