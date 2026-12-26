#!/usr/bin/env node
/**
 * Tries the debug version of the Android app on a running emulator (or a phone with USB debugging): start, a short
 * race, back button, leaderboard on the device and the network game with a server on this computer.
 *
 *   npm run build && (cd android && ./gradlew assembleDebug) && node scripts/android-smoke.mjs [folder for pictures]
 *
 * Talks to the page through the debugging port of the WebView, which only the debug version opens.
 */
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const APP = 'io.github.defendeggu.spidirace.debug', ACTIVITY = 'io.github.defendeggu.spidirace.MainActivity';
const ROOT = new URL('..', import.meta.url).pathname, OUT = process.argv[2] ?? join(ROOT, 'android/app/build/smoke');
const SERVER_PORT = 8097, DEBUG_PORT = 9333;
mkdirSync(OUT, { recursive: true });

const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 64e6, timeout: 60_000 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const picture = (name) => writeFileSync(join(OUT, `${name}.png`), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64e6, timeout: 60_000 }));

/** calls f until it returns something truthy */
async function until(what, f, seconds = 60) {
  let last;
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(500)) {
    try {
      const v = await f();
      if (v) return v;
    } catch (e) {
      last = e;
    }
  }
  throw new Error(`Nicht erreicht: ${what}${last ? ` (${last.message})` : ''}`);
}

/** evaluates JavaScript in the page of the app */
async function openPage() {
  const target = await until('Seite der App', async () => {
    const pid = adb('shell', 'pidof', APP).trim();
    adb('forward', `tcp:${DEBUG_PORT}`, `localabstract:webview_devtools_remote_${pid}`);
    const list = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`)).json();
    return list.find((t) => t.type === 'page' && t.url.startsWith('http://spidi-race.localhost'));
  }, 120);
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(new Error('Debug-Verbindung')); });
  const waiting = new Map(), errors = [];
  let id = 0;
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) { waiting.get(m.id)?.(m); waiting.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(`${m.params.entry.text} ${m.params.entry.url ?? ''}`);
  };
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    // while it builds the scene the page does not answer: on an emulator without a graphics card that takes up to half a minute
    const n = ++id, timer = setTimeout(() => { waiting.delete(n); reject(new Error(`Keine Antwort der Seite: ${method}`)); }, 120_000);
    waiting.set(n, (m) => { clearTimeout(timer); resolve(m); });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  await call('Runtime.enable');
  await call('Log.enable');
  const js = async (expression) => {
    const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'Fehler in der Seite');
    return r.result?.result?.value;
  };
  return { js, errors, close: () => ws.close() };
}

const has = (sel) => `!!document.querySelector(${JSON.stringify(sel)})`;
const click = (sel) => `document.querySelector(${JSON.stringify(sel)}).click()`;
const check = (ok, what) => {
  if (!ok) throw new Error(`Falsch: ${what}`);
  console.log(`✓ ${what}`);
};

const server = spawn(process.execPath, [join(ROOT, 'server/dist/index.cjs')], {
  env: { ...process.env, PORT: String(SERVER_PORT), DATA_DIR: mkdtempSync(join(tmpdir(), 'spidi-smoke-')) }, stdio: 'inherit',
});
try {
  adb('install', '-r', join(ROOT, 'android/app/build/outputs/apk/debug/app-debug.apk'));
  adb('logcat', '-c');
  // the hint "Viewing full screen", which Android shows once, would take the first press of the back button
  adb('shell', 'settings', 'put', 'secure', 'immersive_mode_confirmations', 'confirmed');
  adb('shell', 'am', 'start', '-W', '-n', `${APP}/${ACTIVITY}`);
  const page = await openPage(), { js } = page;
  console.log('WebView:', await js('navigator.userAgent'));
  await until('Hauptmenü', () => js(has('[data-a=single]')), 180);
  check(await js('isSecureContext'), 'sicherer Kontext (Gamepads)');
  check(await js('performance.getEntriesByType("resource").every((r) => r.name.startsWith("http://spidi-race.localhost/"))'), 'alle Dateien kommen aus der App');
  await sleep(2000);
  picture('1-menu');

  await js(click('[data-a=single]'));
  await js(click('[data-a=start]'));
  await until('Rennen', () => js(has('#hud .touch, #hud [class*=touch]')));
  await until('Start des Rennens', () => js(`document.querySelector('[data-k=time]').textContent !== '0:00.00'`));
  // a finger on the accelerator; the picture shows the car driving
  const at = await js(`(() => { const r = document.querySelector('[data-t=gas]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2].map((v) => String(Math.round(v * devicePixelRatio))); })()`);
  const finger = spawn('adb', ['shell', 'input', 'swipe', ...at, ...at, '15000'], { stdio: 'ignore' });
  await until('Fahrt mit dem Gaspedal', () => js(`Number(document.querySelector('[data-k=speed]').textContent) > 20`), 14);
  check(true, 'Gaspedal mit dem Finger');
  picture('2-rennen');
  await new Promise((resolve) => (finger.exitCode === null ? finger.on('exit', resolve) : resolve()));
  adb('shell', 'input', 'keyevent', 'BACK');
  await until('Pause mit der Zurück-Taste', () => js(has('[data-a=resume]')), 20);
  check(true, 'Zurück-Taste pausiert das Rennen');
  await js(click('[data-a=resume]'));
  adb('shell', 'input', 'keyevent', 'HOME');
  await sleep(2000);
  adb('shell', 'am', 'start', '-W', '-n', `${APP}/${ACTIVITY}`);
  await until('Pause im Hintergrund', () => js(has('[data-a=resume]')), 20);
  check(true, 'im Hintergrund pausiert das Rennen');
  await js(click('[data-a=quit]'));

  await js(click('[data-a=board]'));
  await until('Rangliste', () => js(has('[data-a=back]')));
  check(!(await js('document.querySelector("#ui").textContent.includes("nicht erreichbar")')), 'Rangliste ohne Server');
  adb('shell', 'input', 'keyevent', 'BACK');
  await until('Hauptmenü mit der Zurück-Taste', () => js(has('[data-a=online]')), 20);

  // 10.0.2.2 is this computer, seen from the emulator
  await js(click('[data-a=online]'));
  await js(`(() => { const f = document.querySelector('[data-a=server]'); f.value = '${process.env.SPIDI_HOST ?? '10.0.2.2'}:${SERVER_PORT}'; f.dispatchEvent(new Event('change')); })()`);
  picture('3-netzwerk');
  await js(click('[data-a=connect]'));
  await until('Lobby auf dem Server', () => js(has('.lobby-list li')), 30);
  check(true, 'Netzwerkspiel: Lobby auf dem Server');
  await sleep(1500);
  picture('4-lobby');
  check(page.errors.length === 0, `keine Fehler in der Seite ${page.errors.join(' | ')}`);
  page.close();
} catch (e) {
  console.error(String(e));
  try { picture('fehler'); } catch { /* no emulator */ }
  try { console.error(adb('logcat', '-d', '-t', '150', 'chromium:V', 'AndroidRuntime:E', '*:S')); } catch { /* no emulator */ }
  process.exitCode = 1;
} finally {
  server.kill();
}
// the open debugging connection would keep the process alive after an error
process.exit();
