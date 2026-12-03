'use strict';

/* Headless Chrome screenshot helper (CDP over the built-in WebSocket).
   Usage: SHOT_COOKIE=<sid> node shot.js <outDir> <name=path> [name=path...]
*/
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = 9333 + Math.floor(Math.random() * 200);
const OUT = process.argv[2] || '/tmp/shots';
const PAGES = process.argv.slice(3).map((a) => {
  const i = a.indexOf('=');
  return { name: a.slice(0, i), urlPath: a.slice(i + 1) };
});
const BASE = process.env.SHOT_BASE || 'http://localhost:3000';
const COOKIE = process.env.SHOT_COOKIE || '';
const WIDTH = Number(process.env.SHOT_WIDTH || 1440);

fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const chrome = spawn(
    '/usr/bin/google-chrome',
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=/tmp/ts-chrome-${PORT}`,
      `--window-size=${WIDTH},1000`,
      'about:blank'
    ],
    { stdio: 'ignore' }
  );

  let target = null;
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' });
      if (res.ok) {
        target = await res.json();
        break;
      }
    } catch (e) {
      /* retry */
    }
    await sleep(200);
  }
  if (!target) {
    console.error('chrome did not start');
    chrome.kill();
    process.exit(1);
  }

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const mid = ++id;
      pending.set(mid, { resolve, reject });
      ws.send(JSON.stringify({ id: mid, method, params }));
    });

  await send('Page.enable');
  await send('Network.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: WIDTH,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: WIDTH < 600
  });

  if (COOKIE) {
    await send('Network.setCookie', { name: 'ts_sid', value: COOKIE, domain: 'localhost', path: '/' });
  }

  for (const page of PAGES) {
    const url = BASE + page.urlPath;
    await send('Page.navigate', { url });
    await sleep(1500);
    try {
      await send('Runtime.evaluate', {
        expression: "document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true",
        awaitPromise: true
      });
    } catch (e) {
      /* ignore */
    }
    await sleep(1200);
    const metrics = await send('Page.getLayoutMetrics');
    const height = Math.min(Math.ceil(metrics.cssContentSize.height), 5200);
    await send('Emulation.setDeviceMetricsOverride', {
      width: WIDTH,
      height,
      deviceScaleFactor: 1,
      mobile: false
    });
    await sleep(500);
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    const file = path.join(OUT, `${page.name}.png`);
    fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
    console.log(`${file}  ${WIDTH}x${height}`);
    await send('Emulation.setDeviceMetricsOverride', {
      width: WIDTH,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false
    });
  }

  ws.close();
  chrome.kill();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
