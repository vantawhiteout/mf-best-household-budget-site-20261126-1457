// Real browser captures of the site's own code, one per state, through DevTools.
// Emulation sets the viewport; navigation sets the hash route; capture reads the pixels.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const root = fileURLToPath(new URL('..', import.meta.url));
const pageUrl = 'file:///' + fileURLToPath(new URL('../app/index.html', import.meta.url)).replace(/\\/g, '/');
const profile = join(tmpdir(), 'kitchen-table-captures');
const port = 9334;

const shots = [
  { name: '01-cover.png', hash: '', width: 1280, height: 800, heading: 'Where we stand' },
  { name: '02-plan.png', hash: '#/budget', width: 1280, height: 800, heading: 'The monthly plan' },
  { name: '03-entries.png', hash: '#/transactions', width: 1280, height: 800, heading: 'Every entry' },
  { name: '04-bills-phone.png', hash: '#/bills', width: 390, height: 844, heading: 'Bills & jars' },
];

const child = spawn(chrome, [
  '--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--remote-debugging-port=' + port, '--user-data-dir=' + profile,
  '--window-size=1280,900', pageUrl,
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let ws;
try {
  let targets;
  for (let i = 0; i < 80; i++) {
    try {
      targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      if (targets.some((t) => t.type === 'page')) break;
    } catch (_) { /* port not ready */ }
    await sleep(150);
  }
  if (!targets) throw new Error('Chrome DevTools port never opened');
  const target = targets.find((t) => t.type === 'page' && t.url.includes('index.html')) || targets.find((t) => t.type === 'page');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });

  let id = 0;
  const pending = new Map();
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const n = ++id;
    pending.set(n, { resolve, reject });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  await send('Page.enable');
  await send('Runtime.enable');
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true });
    return r.result.value;
  };

  await send('Page.navigate', { url: 'about:blank' });
  await sleep(200);
  for (const shot of shots) {
    await send('Emulation.setDeviceMetricsOverride', {
      width: shot.width, height: shot.height, deviceScaleFactor: 1, mobile: shot.width < 500,
    });
    await send('Page.navigate', { url: pageUrl + shot.hash });
    let ready = false;
    for (let i = 0; i < 60; i++) {
      await sleep(100);
      if (await evaluate(`document.querySelector('h1') && document.querySelector('h1').textContent === ${JSON.stringify(shot.heading)}`)) {
        ready = true;
        break;
      }
    }
    if (!ready) throw new Error(`${shot.name} never reached ${shot.heading}`);
    await sleep(250);
    const result = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    const bytes = Buffer.from(result.data, 'base64');
    writeFileSync(join(root, 'screenshots', shot.name), bytes);
    console.log(`${shot.name}: ${bytes.length} bytes, ${shot.width}x${shot.height}, ${shot.heading}`);
  }
  await evaluate('localStorage.clear()');
} finally {
  if (ws) ws.close();
  child.kill();
}
