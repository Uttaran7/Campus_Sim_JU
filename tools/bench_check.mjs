#!/usr/bin/env node
import http from 'node:http';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL = process.env.JU_URL || 'http://127.0.0.1:4173/';
const OUT_DIR = process.env.JU_OUT_DIR || '/Users/ub/.gemini/antigravity/brain/69098f24-f680-44cb-8669-0d0fdeed8e1d/scratch';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const CDP_PORT = 9231;
const USER_DATA = `/tmp/ju-cdp-${process.pid}`;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.gz': 'application/octet-stream',
  '.bin': 'application/octet-stream',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.m4a': 'audio/mp4',
};

async function startTempServerIfNeeded(targetUrl) {
  try {
    const r = await fetch(targetUrl);
    if (r.ok) return { url: targetUrl, close: async () => {} };
  } catch {
    // Not running — launch ephemeral in-process static server for this check
  }
  const server = http.createServer(async (req, res) => {
    try {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const relPath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const fullPath = path.resolve(ROOT, relPath);
      if (fullPath !== ROOT && !fullPath.startsWith(ROOT + path.sep)) {
        res.writeHead(403); res.end('Forbidden'); return;
      }
      const stat = await fs.stat(fullPath);
      const target = stat.isDirectory() ? path.join(fullPath, 'index.html') : fullPath;
      const data = await fs.readFile(target);
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    } catch {
      res.writeHead(404); res.end('Not Found');
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}/`,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}

async function waitForJson(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return await r.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function createCdpClient(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let nextId = 1;
  const pending = new Map();
  const listeners = new Map();

  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else if (msg.method && listeners.has(msg.method)) {
      for (const fn of listeners.get(msg.method)) fn(msg.params);
    }
  });

  const openPromise = new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve);
    ws.addEventListener('error', (e) => reject(new Error(`WS error: ${e.message || 'unknown'}`)));
  });

  async function send(method, params = {}) {
    await openPromise;
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  function on(method, fn) {
    if (!listeners.has(method)) listeners.set(method, []);
    listeners.get(method).push(fn);
  }

  return { send, on, close: () => ws.close() };
}

async function evalJs(cdp, expression) {
  const res = await cdp.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (res.exceptionDetails) {
    throw new Error(`Page eval exception: ${JSON.stringify(res.exceptionDetails)}`);
  }
  return res.result?.value;
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.mkdir(USER_DATA, { recursive: true });

  const srv = await startTempServerIfNeeded(URL);

  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${USER_DATA}`,
    '--window-size=1280,800',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank',
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  let chromeStderr = '';
  chrome.stderr.on('data', (d) => { chromeStderr += d.toString(); });

  let cdp;
  try {
    const targets = await waitForJson(`http://127.0.0.1:${CDP_PORT}/json/list`).catch((err) => {
      throw new Error(`${err.message}\nChrome stderr:\n${chromeStderr.slice(-1500)}`);
    });
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
    cdp = createCdpClient(pageTarget.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');

    const errors = [];
    cdp.on('Runtime.exceptionThrown', (p) => errors.push(`EXCEPTION: ${JSON.stringify(p.exceptionDetails)}`));
    cdp.on('Runtime.consoleAPICalled', (p) => {
      if (p.type === 'error') {
        errors.push(`CONSOLE_ERROR: ${p.args.map((a) => a.value ?? a.description).join(' ')}`);
      }
    });
    cdp.on('Log.entryAdded', (p) => {
      if (p.entry?.level === 'error') {
        errors.push(`LOG_ERROR: ${p.entry.text}`);
      }
    });

    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1280,
      height: 800,
      deviceScaleFactor: 2,
      mobile: false,
    });

    await cdp.send('Page.navigate', { url: srv.url });

    const ready = await evalJs(cdp, `
      new Promise((resolve, reject) => {
        const start = Date.now();
        const deadline = start + 15000;
        const poll = () => {
          const err = document.getElementById('load-error');
          if (err && err.style.display === 'block') {
            reject(new Error('Load error UI shown: ' + err.textContent));
            return;
          }
          const c = document.getElementById('loading-curtain');
          if (!c && Date.now() - start > 2500) {
            reject(new Error('Missing #loading-curtain at ' + location.href + ' (is dev_server running on 4173?)'));
            return;
          }
          if (window.__JU_DEBUG__ && c && c.classList.contains('hidden')) {
            resolve(true);
            return;
          }
          if (Date.now() > deadline) {
            const st = document.getElementById('load-status')?.textContent || 'none';
            reject(new Error('Timed out waiting for campus load at ' + location.href + '; status=' + st));
            return;
          }
          setTimeout(poll, 100);
        };
        poll();
      })
    `).catch((err) => {
      throw new Error(`${err.message}\nConsole/Runtime errors:\n${JSON.stringify(errors, null, 2)}`);
    });
    if (!ready) throw new Error('Scene failed to initialize');

    await evalJs(cdp, `new Promise(r => setTimeout(r, 550))`);
    await evalJs(cdp, `window.__JU_DEBUG__.stepFrames(4)`);

    const snap = async (filename) => {
      const s = await cdp.send('Page.captureScreenshot', { format: 'png' });
      await fs.writeFile(path.join(OUT_DIR, filename), Buffer.from(s.data, 'base64'));
    };

    // Milestone 4: Capture Bengali lyrics Title Screen before entering campus
    const titleState = await evalJs(cdp, `window.__JU_DEBUG__.getState()`);
    await snap('m4_title_screen.png');

    // Open Customizer from Title Screen, change look live, capture front 3/4 preview
    await evalJs(cdp, `
      window.__JU_DEBUG__.openCustomizer();
      window.__JU_DEBUG__.setAvatar({ top: '#28587b', skin: '#be8356', glasses: true, style: 'kurta' });
      window.__JU_DEBUG__.stepFrames(18, 1/60);
    `);
    await evalJs(cdp, `new Promise(r => setTimeout(r, 200))`);
    const custState = await evalJs(cdp, `window.__JU_DEBUG__.getState()`);
    await snap('m4_customizer.png');

    // Close customizer & reset default kurta for clean spawn screenshot, then enter campus
    await evalJs(cdp, `
      window.__JU_DEBUG__.setAvatar({ top: '#b3432b' });
      window.__JU_DEBUG__.closeCustomizer();
      window.__JU_DEBUG__.startGame();
      window.__JU_DEBUG__.stepFrames(16, 1/60);
    `);
    await evalJs(cdp, `new Promise(r => setTimeout(r, 400))`);

    const spawnInfo = await evalJs(cdp, `window.__JU_DEBUG__.info()`);
    await snap('m2_spawn_thirdperson.png');
    const benchRes = await evalJs(cdp, `window.__JU_DEBUG__.bench(120)`);

    // Verify WASD (KeyW) & ArrowUp movement + capture 3/4 side mid-stride walk shot
    const moveCheck = await evalJs(cdp, `
      (async () => {
        const p0 = window.__JU_DEBUG__.info();
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
        window.__JU_DEBUG__.stepFrames(30, 1/60);
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
        const p1 = window.__JU_DEBUG__.info();
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowUp' }));
        window.__JU_DEBUG__.stepFrames(22, 1/60);
        const c = document.getElementById('app-canvas');
        c.dispatchEvent(new PointerEvent('pointerdown', { clientX: 600, clientY: 400, bubbles: true }));
        window.dispatchEvent(new PointerEvent('pointermove', { clientX: 310, clientY: 410 }));
        window.dispatchEvent(new PointerEvent('pointerup', { clientX: 310, clientY: 410 }));
        window.__JU_DEBUG__.stepFrames(12, 1/60);
        const p2 = window.__JU_DEBUG__.info();
        return {
          walkDistW: +Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(2),
          walkDistArrow: +Math.hypot(p2.x - p1.x, p2.z - p1.z).toFixed(2),
        };
      })()
    `);
    await snap('m2_walk_stride.png');
    await evalJs(cdp, `window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowUp' }));`);

    // Verify bicycle toggle + riding frame
    await evalJs(cdp, `
      window.__JU_DEBUG__.teleport(${spawnInfo.x}, ${spawnInfo.z}, ${spawnInfo.yaw}, 0.22, null);
      window.__JU_DEBUG__.toggleBike();
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
      window.__JU_DEBUG__.stepFrames(28, 1/60);
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    `);
    const bikeState = await evalJs(cdp, `window.__JU_DEBUG__.getState()`);
    await snap('m2_bicycle.png');
    await evalJs(cdp, `window.__JU_DEBUG__.toggleBike();`);

    // Main Playground 5v5 football + seated bench crowd
    await evalJs(cdp, `
      window.__JU_DEBUG__.teleport(-59.5, 4.0, -1.52, 0.22, null);
      window.__JU_DEBUG__.stepFrames(90, 1/60);
    `);
    const pgState = await evalJs(cdp, `window.__JU_DEBUG__.getState()`);
    await snap('m2_football.png');

    // Green Zone proximity prompt + smoke + Banglish political dialogue
    await evalJs(cdp, `
      window.__JU_DEBUG__.teleport(-154.0, -111.5, 0.0, 0.26, null);
      window.__JU_DEBUG__.stepFrames(8, 1/60);
    `);
    const nearAddaState = await evalJs(cdp, `window.__JU_DEBUG__.getState()`);
    await evalJs(cdp, `
      window.__JU_DEBUG__.joinNearestAdda();
      window.__JU_DEBUG__.stepFrames(20, 1/60);
    `);
    const addaOpenState = await evalJs(cdp, `window.__JU_DEBUG__.getState()`);
    await snap('m2_greenzone_adda.png');

    const dialogueChoiceRes = await evalJs(cdp, `
      (() => {
        const r1 = window.__JU_DEBUG__.selectAddaChoice(0);
        const r2 = window.__JU_DEBUG__.leaveAdda();
        return { r1, leftState: r2, afterLeave: window.__JU_DEBUG__.getState() };
      })()
    `);

    // Full Campus Map modal (verify M toggle opens & closes cleanly)
    await evalJs(cdp, `window.__JU_DEBUG__.toggleFullMap(); window.__JU_DEBUG__.stepFrames(2);`);
    const fullMapState = await evalJs(cdp, `window.__JU_DEBUG__.getState()`);
    await snap('m2_fullmap.png');
    await evalJs(cdp, `window.__JU_DEBUG__.toggleFullMap();`);

    // Milestone 3: Hero Landmark Visual Captures
    // 1. OAT (Open Air Theatre) bowl & stage looking from north seating rim toward stage sign
    await evalJs(cdp, `window.__JU_DEBUG__.teleport(-100, -497, 2.80, -0.22, 10); window.__JU_DEBUG__.stepFrames(3);`);
    await snap('m3_oat.png');

    // 2. Central Library brise-soleil louvers, portico & bilingual sign
    await evalJs(cdp, `window.__JU_DEBUG__.teleport(-64, -182, 2.86, -0.14, 9); window.__JU_DEBUG__.stepFrames(3);`);
    await snap('m3_central_library.png');

    // 3. TEQIP Building (looking West across plaza) & Gandhi Bhavan (looking North-East)
    await evalJs(cdp, `window.__JU_DEBUG__.teleport(-150, -162, 1.25, -0.16, 10); window.__JU_DEBUG__.stepFrames(3);`);
    await snap('m3_teqip.png');

    await evalJs(cdp, `window.__JU_DEBUG__.teleport(-152, -206, -1.08, -0.16, 10); window.__JU_DEBUG__.stepFrames(3);`);
    await snap('m3_gandhi_bhavan.png');

    // 4. Subarna Jayanti Bhavan (5-storey south-east approach)
    await evalJs(cdp, `window.__JU_DEBUG__.teleport(-190, -342, 1.05, -0.16, 11); window.__JU_DEBUG__.stepFrames(3);`);
    await snap('m3_subarna_jayanti.png');

    // 5. Blue Earth Workshop (sawtooth cobalt roofs from open SE yard)
    await evalJs(cdp, `window.__JU_DEBUG__.teleport(-82, -22, 1.08, -0.18, 12); window.__JU_DEBUG__.stepFrames(3);`);
    await snap('m3_blue_earth.png');

    // 6. Jheel Par pergola, ghat steps, benches & water lily pads
    await evalJs(cdp, `window.__JU_DEBUG__.teleport(12, -158, -1.55, -0.14, 5.5); window.__JU_DEBUG__.stepFrames(3);`);
    await snap('m3_jheel_par.png');

    // 7. Green Zone entrance arch, mural wall & Cha-er Dokan
    await evalJs(cdp, `window.__JU_DEBUG__.teleport(-116, -94, 1.50, -0.09, 4.2); window.__JU_DEBUG__.stepFrames(3);`);
    await snap('m3_greenzone_arch.png');

    // Milestone 5: Pedestrians & Campus Dogs/Cats Interactions
    const petTest = await evalJs(cdp, `
      (() => {
        const pets = window.__JU_DEBUG__.getPets();
        const bhulu = pets.find((p) => p.id === 'bhulu') || pets[0];
        const yawToBhulu = -2.35;
        window.__JU_DEBUG__.teleport(bhulu.x + 1.6, bhulu.z + 1.6, 0.78, 0.24, null);
        window.__JU_DEBUG__.stepFrames(10, 1/60);
        const promptBefore = window.__JU_DEBUG__.getState().actionPill;
        const petRes = window.__JU_DEBUG__.petNearest();
        const treatRes = window.__JU_DEBUG__.treatNearest();
        window.__JU_DEBUG__.stepFrames(14, 1/60);
        const petsAfter = window.__JU_DEBUG__.getPets();
        return {
          totalPets: pets.length,
          promptBefore,
          petRes,
          treatRes,
          bhuluFollowing: petsAfter.find((p) => p.id === bhulu.id)?.following || false,
        };
      })()
    `);
    await snap('m5_pets_and_pedestrians.png');

    // View main campus avenue cleanly along Road 7 & Aurobindo front with walking student crowd
    const crowdState = await evalJs(cdp, `
      (() => {
        window.__JU_DEBUG__.teleport(-55, 58, 0.34, 0.16, null);
        window.__JU_DEBUG__.stepFrames(45, 1/60);
        return window.__JU_DEBUG__.getState();
      })()
    `);
    await snap('m5_road_crowd.png');

    // Option 1 + New Vendor + Finish/Toss checks: Milan Da Canteen Cha, Sip 3x, and Toss
    const chaView = await evalJs(cdp, `
      (() => {
        window.__JU_DEBUG__.teleport(-110.8, -258.0, 1.38, 0.0, null);
        window.__JU_DEBUG__.stepFrames(6, 1/60);
        const promptBefore = window.__JU_DEBUG__.getState().actionPill;
        const chaRes = window.__JU_DEBUG__.getCha(0);
        window.__JU_DEBUG__.teleport(-108.4, -257.6, 1.38, -0.02, null);
        window.__JU_DEBUG__.stepFrames(12, 1/60);
        const stateHolding = window.__JU_DEBUG__.getState();
        return {
          promptBefore,
          chaRes,
          heldItem: stateHolding.heldItem,
          heldCharges: stateHolding.heldCharges,
          actionPillHolding: stateHolding.actionPill,
        };
      })()
    `);
    await snap('m6_cha_canteen.png');

    const chaFinishAndDrop = await evalJs(cdp, `
      (() => {
        const s1 = window.__JU_DEBUG__.sipHeld();
        const s2 = window.__JU_DEBUG__.sipHeld();
        const s3 = window.__JU_DEBUG__.sipHeld();
        const after3Sips = window.__JU_DEBUG__.getState();
        const snackRes = window.__JU_DEBUG__.getSnack(0);
        const heldSnackBeforeDrop = window.__JU_DEBUG__.getState().heldItem;
        const dropRes = window.__JU_DEBUG__.dropHeld();
        const afterDrop = window.__JU_DEBUG__.getState();
        return {
          s1,
          s2,
          s3,
          heldAfter3Sips: after3Sips.heldItem,
          chargesAfter3Sips: after3Sips.heldCharges,
          snackRes: snackRes.item,
          heldSnackBeforeDrop,
          dropRes: dropRes.dropped,
          heldAfterDrop: afterDrop.heldItem,
          actionPillAfterDrop: afterDrop.actionPill,
        };
      })()
    `);
    const chaTest = { ...chaView, ...chaFinishAndDrop };

    // Aurobindo Tea & Roll Cart + Roll-wala Dada vendor facing viewer across tawa
    await evalJs(cdp, `
      window.__JU_DEBUG__.teleport(-36.0, 74.2, Math.PI, 0.04, null);
      window.__JU_DEBUG__.stepFrames(10, 1/60);
    `);
    const auroCartState = await evalJs(cdp, `window.__JU_DEBUG__.getState()`);
    await snap('m7_aurobindo_roll_vendor.png');

    // Option 3A / Milestone 8: OAT Live Band + ~60 Vibing Audience + Phone Flashlights at nightfall (19.4h)
    const oatTest = await evalJs(cdp, `
      (() => {
        window.__JU_DEBUG__.setHour(19.4);
        window.__JU_DEBUG__.teleport(-95, -492, 2.55, -0.22, 11);
        if (!window.__JU_DEBUG__.getState().oatConcert) {
          window.__JU_DEBUG__.toggleOatConcert();
        }
        window.__JU_DEBUG__.stepFrames(18, 1/60);
        return { active: window.__JU_DEBUG__.getState().oatConcert, state: window.__JU_DEBUG__.getState() };
      })()
    `);
    await snap('m8_oat_live_band.png');

    // Milestone 8A: Spawn right outside FETSU Union Room & Aurobindo South Front (true Gate 1 facade)
    await evalJs(cdp, `
      window.__JU_DEBUG__.setHour(16.0);
      window.__JU_DEBUG__.teleport(${spawnInfo.x}, ${spawnInfo.z}, ${spawnInfo.yaw}, 0.10, null);
      window.__JU_DEBUG__.stepFrames(6, 1/60);
    `);
    await snap('m8_spawn_fetsu.png');

    await evalJs(cdp, `
      window.__JU_DEBUG__.teleport(17.5, 130.5, 0.26, 0.04, null);
      window.__JU_DEBUG__.stepFrames(6, 1/60);
    `);
    const auroFrontState = await evalJs(cdp, `window.__JU_DEBUG__.getState()`);
    await snap('m8_aurobindo_south_front.png');

    // Milestone 8B: Walk inside FETSU Union Room & verify TT/Carrom interior + prompt
    const fetsuTest = await evalJs(cdp, `
      (() => {
        // Walk from outside entrance straight through 4.4m open doorway
        window.__JU_DEBUG__.teleport(-30.2, 87.2, -3.11, 0.10, null);
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
        window.__JU_DEBUG__.stepFrames(28, 1/60);
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
        const insidePos = window.__JU_DEBUG__.info();
        return { insidePos, state: window.__JU_DEBUG__.getState() };
      })()
    `);
    await snap('m8_fetsu_interior.png');

    const fetsuPromptCheck = await evalJs(cdp, `
      (() => {
        window.__JU_DEBUG__.teleport(-31.7, 91.6, 1.2, 0.1, null);
        window.__JU_DEBUG__.stepFrames(4, 1/60);
        const ttPrompt = window.__JU_DEBUG__.getState().actionPill;
        window.__JU_DEBUG__.teleport(-26.4, 91.6, -1.2, 0.1, null);
        window.__JU_DEBUG__.stepFrames(4, 1/60);
        const carromPrompt = window.__JU_DEBUG__.getState().actionPill;
        return { ttPrompt, carromPrompt };
      })()
    `);

    // Milestone 8C: Mini-Games (Table Tennis, Carrom, Penalty Shootout)
    await evalJs(cdp, `window.__JU_DEBUG__.openTableTennis();`);
    await evalJs(cdp, `new Promise(r => setTimeout(r, 120))`);
    const ttState = await evalJs(cdp, `window.__JU_DEBUG__.getState().minigame`);
    await snap('m8_minigame_tt.png');
    await evalJs(cdp, `window.__JU_DEBUG__.closeMinigame();`);

    await evalJs(cdp, `window.__JU_DEBUG__.openCarrom();`);
    await evalJs(cdp, `new Promise(r => setTimeout(r, 120))`);
    const carromState = await evalJs(cdp, `window.__JU_DEBUG__.getState().minigame`);
    await snap('m8_minigame_carrom.png');
    await evalJs(cdp, `window.__JU_DEBUG__.closeMinigame();`);

    await evalJs(cdp, `window.__JU_DEBUG__.openPenaltyShootout();`);
    await evalJs(cdp, `new Promise(r => setTimeout(r, 120))`);
    const penaltyState = await evalJs(cdp, `window.__JU_DEBUG__.getState().minigame`);
    await snap('m8_minigame_penalty.png');
    await evalJs(cdp, `window.__JU_DEBUG__.closeMinigame();`);

    // Milestone 8D: Full Map Wheel Zoom + Fast Travel + Landmark Photo Postcard + Passport
    const mapZoomTest = await evalJs(cdp, `
      (() => {
        window.__JU_DEBUG__.toggleFullMap();
        const c = document.getElementById('fullmap-canvas');
        const r = c.getBoundingClientRect();
        for (let i = 0; i < 5; i++) {
          c.dispatchEvent(new WheelEvent('wheel', {
            deltaY: -120,
            clientX: r.left + r.width * 0.5,
            clientY: r.top + r.height * 0.5,
            bubbles: true,
            cancelable: true,
          }));
        }
        return { zoomAfterWheel: window.__JU_DEBUG__.getMapZoom(), state: window.__JU_DEBUG__.getState() };
      })()
    `);
    await snap('m8_fullmap_zoom.png');

    const fastTravelRes = await evalJs(cdp, `
      (() => {
        const ok = window.__JU_DEBUG__.fastTravel('oat');
        window.__JU_DEBUG__.stepFrames(4, 1/60);
        return { ok, placeAfter: window.__JU_DEBUG__.getState().place, mapOpenAfter: window.__JU_DEBUG__.getState().fullMap };
      })()
    `);

    await evalJs(cdp, `window.__JU_DEBUG__.openPhoto('Aurobindo Bhavan');`);
    const photoState = await evalJs(cdp, `
      new Promise((resolve) => {
        const img = document.getElementById('photo-img');
        const finish = () => resolve({
          open: window.__JU_DEBUG__.getState().photoOpen,
          naturalWidth: img ? img.naturalWidth : 0,
          naturalHeight: img ? img.naturalHeight : 0,
          src: img ? img.getAttribute('src') : null,
        });
        if (!img || (img.complete && img.naturalWidth > 0)) {
          finish();
        } else {
          img.addEventListener('load', finish, { once: true });
          img.addEventListener('error', finish, { once: true });
          setTimeout(finish, 2000);
        }
      })
    `);
    await snap('m8_photo_postcard.png');
    await evalJs(cdp, `window.__JU_DEBUG__.closePhoto();`);
    const passportRes = await evalJs(cdp, `window.__JU_DEBUG__.getPassport()`);

    // Option 3B: Kalbaishakhi Monsoon storm sky, rain streaks, and GPU perf benchmark
    await evalJs(cdp, `
      window.__JU_DEBUG__.setHour(16.0);
      window.__JU_DEBUG__.teleport(${spawnInfo.x}, ${spawnInfo.z}, ${spawnInfo.yaw}, 0.22, null);
      window.__JU_DEBUG__.setMonsoon(true);
      window.__JU_DEBUG__.stepFrames(6, 1/60);
    `);
    const monsoonState = await evalJs(cdp, `window.__JU_DEBUG__.getState()`);
    const monsoonBench = await evalJs(cdp, `window.__JU_DEBUG__.bench(120)`);
    await snap('m6_monsoon.png');
    await evalJs(cdp, `window.__JU_DEBUG__.setMonsoon(false);`);

    console.log(JSON.stringify({
      titleState,
      custState,
      spawnInfo,
      benchRes,
      moveCheck,
      bikeState,
      pgState,
      nearAddaState,
      addaOpenState,
      dialogueChoiceRes,
      fullMapState,
      petTest,
      crowdState,
      chaTest,
      auroCartState,
      oatTest,
      auroFrontState,
      fetsuTest,
      fetsuPromptCheck,
      minigamesChecked: { ttState, carromState, penaltyState },
      mapZoomTest,
      fastTravelRes,
      photoState,
      passportRes,
      monsoonState,
      monsoonBench,
      errors,
    }, null, 2));
    if (errors.length > 0) process.exitCode = 1;
  } finally {
    cdp?.close();
    chrome.kill('SIGTERM');
    await srv.close().catch(() => {});
    await fs.rm(USER_DATA, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
