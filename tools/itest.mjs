// Test prawdziwego sterowania (klik, mysz, klawisze) na działającej pętli gry.
// Użycie: node tools/itest.mjs http://localhost:8765/kowboj.html
import { chromium } from 'playwright';
const opts = { headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] };
const b = await chromium.launch({ channel: 'chrome', ...opts }).catch(() => chromium.launch(opts)), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', e => console.log('[pageerror]', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('[error]', m.text()); });
await p.goto(process.argv[2]); await p.waitForTimeout(700); if (process.argv[3]) await p.screenshot({ path: process.argv[3] + '_menu.png' }); await p.click('#bSet'); await p.click('#play'); await p.waitForTimeout(2500); if (process.argv[3]) await p.screenshot({ path: process.argv[3] + '_load.png' }); await p.waitForFunction('window.__game && window.__game.GAME.ready', null, { timeout: 300000 });
const S = n => p.evaluate(n => { const G = window.__game; return n + ' ' + JSON.stringify({ tryb: G.CW.mode, v: +G.CW.speed.toFixed(2), draw: G.GUN.draw, aim: +G.GUN.aimW.toFixed(2), strzaly: G.GUN.shots, naboje: G.GUN.rounds.join(''), yaw: +G.CAM.yaw.toFixed(2), lock: !!document.pointerLockElement, fps: Math.round(G.GAME.fps), audio: !!G.GAME.started }); }, n).then(x => console.log(x));
await p.click('#loader'); await p.mouse.move(640, 360); await p.waitForTimeout(400); await S('start');
await p.keyboard.down('KeyW'); await p.waitForTimeout(900); await S('W'); await p.keyboard.up('KeyW');
await p.mouse.move(760, 350, { steps: 6 }); await p.waitForTimeout(200); await S('mysz');
await p.mouse.down({ button: 'right' }); await p.waitForTimeout(1100); await S('PPM');
await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(700); await S('LPM'); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(700); await S('LPM2');
await p.mouse.up({ button: 'right' }); await p.keyboard.press('KeyR'); await p.waitForTimeout(3600); await S('R'); await p.keyboard.press('KeyQ'); await p.waitForTimeout(1200); await S('Q');
// koń: Shift pieszo nie może włączyć galopu, kliknięcie = galop, przytrzymanie = cwał
const H = n => p.evaluate(n => { const G = window.__game; return n + ' ' + JSON.stringify({ tryb: G.CW.mode, bieg: G.HS.gear, v: +G.HS.speed.toFixed(1), menu: document.getElementById('start').classList.contains('open') }); }, n).then(x => console.log(x));
await p.keyboard.press('ShiftLeft');
await p.evaluate(() => { const G = window.__game; G.HS.pos.set(-12, 0, -6); G.HS.yaw = G.CAM.yaw = 0.3; G.step(1 / 60); const q = G.HORSE.group.localToWorld(new G.THREE.Vector3(0.12, 0, -0.95)); G.teleport(q.x, q.z); });
await p.keyboard.press('KeyE'); await p.waitForTimeout(3000);
await p.keyboard.down('KeyW'); await p.waitForTimeout(1500); await H('step');
await p.keyboard.press('ShiftLeft'); await p.waitForTimeout(2500); await H('galop');
await p.keyboard.down('ShiftLeft'); await p.waitForTimeout(2000); await H('cwal'); await p.keyboard.up('ShiftLeft'); await p.keyboard.up('KeyW');
await p.keyboard.press('Escape'); await p.waitForTimeout(1500); await H('menu'); if (process.argv[3]) await p.screenshot({ path: process.argv[3] + '_pauza.png' }); await p.waitForTimeout(800); await p.click('#play'); await p.waitForTimeout(300); await H('powrot');
await b.close();
