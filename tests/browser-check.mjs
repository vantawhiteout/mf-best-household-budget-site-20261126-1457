// Clicks through the ledger in real headless Chrome over the DevTools protocol.
// Nothing here ships in app/; it is a local check of the controls before a capture.
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const page = fileURLToPath(new URL('../app/index.html', import.meta.url)).replace(/\\/g, '/');
const profile = join(tmpdir(), 'kitchen-table-browser-check');
const port = 9333;

const child = spawn(chrome, [
  '--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--remote-debugging-port=' + port, '--user-data-dir=' + profile,
  '--window-size=1280,800', 'file:///' + page,
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let ws;
try {
  let targets;
  for (let i = 0; i < 80; i++) {
    try {
      targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      if (targets.some((t) => t.type === 'page')) break;
    } catch (_) { /* Chrome has not opened its port yet */ }
    await sleep(150);
  }
  if (!targets) throw new Error('Chrome DevTools port never opened');

  const target = targets.find((t) => t.type === 'page' && t.url.includes('index.html')) || targets.find((t) => t.type === 'page');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });

  let id = 0;
  const pending = new Map();
  const problems = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    }
    if (msg.method === 'Runtime.exceptionThrown') problems.push(msg.params.exceptionDetails.text);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const n = ++id;
    pending.set(n, { resolve, reject });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  await send('Runtime.enable');
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ': ' + (r.exceptionDetails.exception?.description || ''));
    return r.result.value;
  };
  const check = (label, actual, expected) => {
    const ok = String(actual) === String(expected);
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}: ${actual}${ok ? '' : ' (expected ' + expected + ')'}`);
    if (!ok) process.exitCode = 1;
  };
  const go = async (route) => {
    await evaluate(`location.hash = '#/${route}'`);
    await sleep(120);
  };

  await sleep(400);
  await evaluate('localStorage.clear(); location.reload()');
  await sleep(500);
  check('title', await evaluate('document.querySelector("h1").textContent'), 'Where we stand');
  check('money in', await evaluate('document.querySelector(".stat-num").textContent'), '$6,325.80');
  check('entry note', await evaluate('document.querySelectorAll(".stat-note")[1].textContent'), '42 entries this month');
  check('advice', await evaluate('document.querySelector(".advice .big").textContent'), 'Groceries is $112.40 over plan.');

  await go('budget');
  const before = await evaluate('document.querySelector(".strip div:nth-child(3) b").textContent');
  check('room before plan edit', before, '$70.60');
  await evaluate('window.scrollTo(0, 400)');
  await evaluate(`(() => { const i = document.querySelector('[data-plan="groceries"]'); i.value = '680'; i.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  check('room after plan edit', await evaluate('document.querySelector(".strip div:nth-child(3) b").textContent'), '-$29.40');
  check('plan in storage', await evaluate('JSON.parse(localStorage.getItem("kitchen-table-11-2026")).plans.groceries'), 680);
  check('scroll kept on edit', await evaluate('window.scrollY > 300'), true);

  await go('transactions');
  check('all entries shown', await evaluate('document.querySelectorAll("#ledger-body tr").length'), 12);
  await evaluate(`(() => { const i = document.getElementById('ledger-search'); i.value = 'pharmacy'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  check('search spans the month', await evaluate('[...document.querySelectorAll("#ledger-body tr")].filter(r => !r.classList.contains("hide")).length'), 3);
  await evaluate(`(() => { const c = document.querySelector('[data-filter="transport"]'); c.click(); })()`);
  check('category filter after search', await evaluate('[...document.querySelectorAll("#ledger-body tr")].filter(r => !r.classList.contains("hide")).length'), 0);
  await evaluate(`(() => { document.getElementById('ledger-search').value = ''; document.getElementById('ledger-search').dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('[data-filter="all"]').click(); })()`);
  await evaluate(`(() => { const f = document.getElementById('add-form'); f.elements.day.value = '29'; f.elements.merchant.value = 'Test cart'; f.elements.amount.value = '9.75'; f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); })()`);
  check('added entry', await evaluate('document.querySelector("#ledger-body tr td:nth-child(2)").textContent'), 'Test cart');
  check('added count', await evaluate('document.querySelector(".lede").textContent'), '43 entries in November. Search, filter by category, or add what you just spent.');
  await evaluate(`document.querySelector('[data-remove="0"]').click()`);
  check('removed entry', await evaluate('document.querySelectorAll("#ledger-body tr").length'), 12);

  await go('bills');
  check('bills due', await evaluate('document.querySelector(".panel-head .panel-sub").textContent'), '$2,139.39 still to pay');
  await evaluate(`document.querySelector('[data-pay="Rent"]').click()`);
  check('rent paid', await evaluate('document.querySelector(".panel-head .panel-sub").textContent'), '$289.39 still to pay');
  check('paid flash', await evaluate('document.querySelector(".flash").textContent'), 'Rent marked paid.');
  await evaluate(`document.querySelector('[data-topup="Emergency fund"]').click()`);
  check('jar top-up', await evaluate(`[...document.querySelectorAll('.jar-row')].find(r => r.textContent.includes('Emergency fund')).querySelector('.jar-sub').textContent`), '$4,405.00 of $6,000.00 · $300.00 a month');

  await go('routine');
  check('routine page', await evaluate('document.querySelector("h1").textContent'), 'The routine');
  check('routine panels', await evaluate('document.querySelectorAll(".routine-grid .panel").length'), 3);
  check('no script errors', problems.length, 0);

  await evaluate('localStorage.clear()');
} finally {
  if (ws) ws.close();
  child.kill();
}
