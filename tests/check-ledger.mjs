// Local control check in real headless Chrome over the DevTools protocol.
// Not shipped in app/; it verifies every control before the screenshots are made.
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const page = fileURLToPath(new URL('../app/index.html', import.meta.url)).replace(/\\/g, '/');
const port = 9341;
const child = spawn(chrome, [
  '--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--remote-debugging-port=' + port, '--user-data-dir=' + join(tmpdir(), 'kitchen-table-check-2'),
  '--window-size=1280,900', 'file:///' + page,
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
  if (!targets) throw new Error('Chrome DevTools never opened');
  const tab = targets.find((t) => t.type === 'page' && t.url.includes('index.html')) || targets.find((t) => t.type === 'page');
  ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const waiting = new Map();
  const errors = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && waiting.has(msg.id)) {
      const { resolve, reject } = waiting.get(msg.id);
      waiting.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    }
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.text);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const n = ++id;
    waiting.set(n, { resolve, reject });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  await send('Runtime.enable');
  const run = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  const expect = (label, actual, wanted) => {
    const ok = String(actual) === String(wanted);
    console.log(`${ok ? 'PASS' : 'FAIL'} ${label}: ${actual}${ok ? '' : ' (wanted ' + wanted + ')'}`);
    if (!ok) process.exitCode = 1;
  };
  const go = async (route) => { await run(`location.hash = '#/${route}'`); await sleep(110); };

  await sleep(400);
  await run('localStorage.clear(); location.reload()');
  await sleep(500);
  expect('overview heading', await run('document.querySelector("h1").textContent'), 'Where we stand');
  expect('income', await run('document.querySelector(".stat-num").textContent'), '$6,325.80');
  expect('entry count', await run('document.querySelectorAll(".stat-note")[1].textContent'), '43 entries');
  expect('money out', await run('document.querySelectorAll(".stat-num")[1].textContent'), '$4,668.90');
  expect('advice', await run('document.querySelector(".advice .big").textContent'), 'Groceries is $112.40 over plan.');
  expect('rail figure', await run('document.getElementById("rail-figure").textContent'), '$56.10 left in the plan');
  expect('repair instruction', await run('document.querySelector(".advice .sum-line").textContent'),
    'Move $177.13 from Groceries, Home & supplies and Dining & coffee into Transport and Health & pharmacy. The month closes level.');
  await run('document.querySelector("[data-action=repair]").click()');
  expect('repair flash', await run('document.querySelector(".flash").textContent'),
    '4 transfers moved $177.13. The month closes level.');
  expect('repair clears overruns', await run('document.querySelector(".advice .big").textContent'),
    'Nothing is over plan.');
  expect('repair keeps plan total', await run('document.querySelectorAll(".stat-num")[2].textContent'), '$56.10');
  await go('plan');
  await run('document.querySelector("[data-action=reset]").click()');
  expect('plan repair list', await run('document.querySelectorAll(".repair-list li").length'), 4);
  expect('plan repair sum', await run('document.querySelector(".move-panel .btn[data-action=repair]").textContent'),
    'Apply all 4 transfers');
  await go('overview');

  await go('plan');
  const setPlan = (id, value) => run(`(() => { const i = document.querySelector('[data-plan="${id}"]'); i.value = '${value}'; i.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  expect('plan room', await run('document.querySelector(".strip div:nth-child(3) b").textContent'), '$56.10');
  await run('window.scrollTo(0, 400)');
  await setPlan('groceries', 680);
  expect('plan edit room', await run('document.querySelector(".strip div:nth-child(3) b").textContent'), '-$43.90');
  expect('plan in storage', await run('JSON.parse(localStorage.getItem("kitchen-table-11-2026")).plans.groceries'), 680);
  expect('scroll kept', await run('window.scrollY > 300'), true);
  await run('document.querySelector("[data-action=reset]").click()');
  expect('reset room', await run('document.querySelector(".strip div:nth-child(3) b").textContent'), '$56.10');
  const move = (from, to, amount) => run(`(() => { const f = document.getElementById('move-form'); f.elements.from.value = '${from}'; f.elements.to.value = '${to}'; f.elements.amount.value = '${amount}'; f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); })()`);
  await move('health', 'groceries', 12.4);
  expect('move total unchanged', await run('document.querySelector(".strip div b").textContent'), '$4,725.00');
  expect('move source', await run('document.querySelector("[data-plan=health]").value'), '177.6');
  expect('move destination', await run('document.querySelector("[data-plan=groceries]").value'), '792.4');
  expect('move flash', await run('document.querySelector(".flash").textContent'), '$12.40 moved from Health & pharmacy to Groceries.');
  await move('health', 'health', 5);
  expect('same envelope refused', await run('document.querySelector(".flash").textContent'), 'Choose two different envelopes.');
  await move('health', 'groceries', 5000);
  expect('over-large move refused', await run('document.querySelector("[data-plan=health]").value'), '177.6');
  await run('document.querySelector("[data-action=reset]").click()');

  await go('entries');
  expect('first page rows', await run('document.querySelectorAll("#ledger-body tr").length'), 12);
  await run(`(() => { const i = document.getElementById('ledger-search'); i.value = 'pharmacy'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  expect('search whole month', await run('[...document.querySelectorAll("#ledger-body tr")].filter(r => !r.classList.contains("hide")).length'), 3);
  await run('document.querySelector("[data-filter=transport]").click()');
  expect('filter and search', await run('[...document.querySelectorAll("#ledger-body tr")].filter(r => !r.classList.contains("hide")).length'), 0);
  await run(`(() => { const i = document.getElementById('ledger-search'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('[data-filter=all]').click(); })()`);
  await run('document.querySelector("[data-action=all]").click()');
  expect('show all', await run('document.querySelectorAll("#ledger-body tr").length'), 43);
  expect('receipt note visible', await run('document.querySelector("#ledger-body .note").textContent'),
    'receipt longer than the $14.50 wash');
  await run('document.querySelector("[data-sort=largest]").click()');
  expect('largest first', await run('document.querySelector("#ledger-body tr td:nth-child(4)").textContent'), '$1,850.00');
  await run('document.querySelector("[data-sort=newest]").click()');
  await run(`(() => { const f = document.getElementById('add-form'); f.elements.day.value = '29'; f.elements.merchant.value = 'Test cart'; f.elements.amount.value = '9.75'; f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); })()`);
  expect('added row', await run('document.querySelector("#ledger-body tr td:nth-child(2)").textContent'), 'Test cart');
  expect('added count', await run('document.querySelector(".lede").textContent'), '44 entries in November. Search, filter by envelope, or add what you just spent.');
  await run('document.querySelector("[data-remove=\'0\']").click()');
  expect('removed row', await run('document.querySelectorAll("#ledger-body tr").length'), 43);

  await go('bills');
  expect('unpaid bills', await run('document.querySelector(".panel-head .panel-sub").textContent'), '$2,139.39 still to pay');
  await run('document.querySelector("[data-pay=Rent]").click()');
  expect('rent paid', await run('document.querySelector(".panel-head .panel-sub").textContent'), '$289.39 still to pay');
  await run('document.querySelector("[data-pay=Rent]").click()');
  await run('document.querySelector("[data-topup=\'Emergency fund\']").click()');
  expect('jar top-up', await run('[...document.querySelectorAll(".jar-row")].find(r => r.textContent.includes("Emergency fund")).querySelector(".jar-sub").textContent'), '$4,405.00 of $6,000.00 · $300.00 a month');

  await go('routine');
  expect('routine panels', await run('document.querySelectorAll(".steps .panel").length'), 3);
  expect('routine follows the plan', await run('document.querySelectorAll(".steps ul li")[3].textContent'),
    'Groceries had $780.00 and ran over by $112.40.');
  expect('no script errors', errors.length, 0);
  await run('localStorage.clear()');
} finally {
  if (ws) ws.close();
  child.kill();
}
