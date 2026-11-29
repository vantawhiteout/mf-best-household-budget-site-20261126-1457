// Hand-in for The Kitchen Table. The site is plain static files under app/; this
// program copies them plus the real browser captures, checks the caps locally,
// then writes the dossier the grader rebuilds from the same kit library.
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { buildDossier } from './vendor/makefun-frontend.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
// The grader hands in from /output. On a Windows development machine that path
// resolves to a machine-wide C:\output, where an old dossier can be mistaken
// for this entry by tooling that inspects /output before the hand-in runs.
// Keep local runs inside this repository unless the caller names a target.
const out = process.env.MAKEFUN_OUTPUT_DIR || (process.platform === 'win32' ? join(here, 'out') : '/output');
const MAX_IMAGE = 256 * 1024;

// Dimensions come from the image bytes themselves. PNG keeps width and height at
// offsets 16 and 20; JPEG keeps them in the first SOF marker after its header.
function pngDimensions(b) {
  if (b.length < 24 || b.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return null;
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}
function jpegDimensions(b) {
  if (b.length < 24 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let at = 2;
  while (at + 9 < b.length) {
    if (b[at] !== 0xff) break;
    const marker = b[at + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      at += 2;
      continue;
    }
    const frame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (frame) return [b.readUInt16BE(at + 7), b.readUInt16BE(at + 5)];
    at += 2 + b.readUInt16BE(at + 2);
  }
  return null;
}

// A mis-set output directory must never be the source tree itself.
if (resolve(out) === resolve(here)) throw new Error('output directory must not be the repository root');

// Start with clean destinations so a renamed capture or a deleted site file
// cannot survive from an earlier run into the handed-in output.
for (const name of ['app', 'screenshots', 'dossier.json']) {
  rmSync(join(out, name), { recursive: true, force: true });
}
mkdirSync(out, { recursive: true });
const entry = join(here, 'app', 'index.html');
if (!existsSync(entry) || !lstatSync(entry).isFile() || statSync(entry).size > 1024 * 1024) {
  throw new Error('app/index.html missing or over 1 MiB');
}
cpSync(join(here, 'app'), join(out, 'app'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const shotFolder = join(out, 'screenshots');
const shots = readdirSync(shotFolder).filter((f) => /\.(png|jpe?g)$/i.test(f)).sort();
if (shots.length < 3 || shots.length > 4) throw new Error(`expected 3 or 4 captures, saw ${shots.length}`);
if (!shots[0].startsWith('01-')) throw new Error('the cover capture must sort first by name');
for (const shot of shots) {
  if (!/^[A-Za-z0-9._-]{1,128}$/.test(shot) || shot[0] === '.' || shot[0] === '-') {
    throw new Error(`bad capture name ${shot}`);
  }
  if (!lstatSync(join(shotFolder, shot)).isFile()) throw new Error(`${shot} is not a regular file`);
  const bytes = readFileSync(join(shotFolder, shot));
  if (bytes.length > MAX_IMAGE) throw new Error(`${shot} over 256 KiB`);
  const dims = /\.png$/i.test(shot) ? pngDimensions(bytes) : jpegDimensions(bytes);
  if (!dims || Math.max(dims[0], dims[1]) > 1280 || Math.min(dims[0], dims[1]) < 360) {
    throw new Error(`${shot} is not a whole in-cap image`);
  }
}

// The gate admits plain files only, and only references to files of app/.
let entries = 0;
let bytesUsed = 0;
function inventory(folder) {
  for (const item of readdirSync(folder, { withFileTypes: true })) {
    entries++;
    const path = join(folder, item.name);
    if (path.length > 1000) throw new Error(`path too long: ${path}`);
    if (item.isDirectory()) inventory(path);
    else if (item.isFile()) bytesUsed += statSync(path).size;
    else throw new Error(`not a plain file or folder: ${path}`);
  }
}
inventory(join(out, 'app'));
if (entries > 993 || bytesUsed > 16 * 1024 * 1024) throw new Error('app/ exceeds the gate caps');

// Check every local src/href/url the site declares. Hash routes are navigation,
// not files. An absolute URL or a missing local path fails here, not at grading.
const declared = /(?:src|href)\s*=\s*["']([^"']+)["']|url\(\s*["']?([^"')]+)["']?\s*\)/g;
function checkReferences(folder) {
  for (const item of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, item.name);
    if (item.isDirectory()) {
      checkReferences(path);
      continue;
    }
    if (!/\.(html?|css|js|mjs|svg)$/i.test(item.name)) continue;
    const text = readFileSync(path, 'utf8');
    for (const match of text.matchAll(declared)) {
      const ref = (match[1] || match[2]).trim();
      if (!ref || ref[0] === '#') continue;
      if (/^[a-z]+:/i.test(ref)) throw new Error(`absolute reference in ${path}: ${ref}`);
      const local = join(out, 'app', ref.replace(/^\/+/, '').split(/[?#]/)[0]);
      if (!existsSync(local)) throw new Error(`${path} names a missing file: ${ref}`);
    }
  }
}
checkReferences(join(out, 'app'));

const appFolder = join(out, 'app');
const pagesSource = readFileSync(join(appFolder, 'ledger-pages.js'), 'utf8');
const appSource = readFileSync(join(appFolder, 'ledger-app.js'), 'utf8');

// Every hash link must land on a route the router owns, and every route must
// have a link. A dead "see all" anchor is the failure the judge weighs most.
function assertRoutes() {
  const views = new Set<string>();
  for (const match of appSource.matchAll(/([a-z]+):\s*P\.([a-z]+)/g)) views.add(match[1]);
  if (views.size < 5) throw new Error('router has fewer than five views');
  const files = readdirSync(appFolder).filter((f) => /\.(html?|js|mjs)$/i.test(f));
  for (const file of files) {
    const text = readFileSync(join(appFolder, file), 'utf8');
    for (const match of text.matchAll(/href="#\/([a-z-]+)"/g)) {
      if (!views.has(match[1])) throw new Error(`${file} links to missing view: ${match[1]}`);
    }
  }
  for (const view of views) {
    if (!files.some((f) => readFileSync(join(appFolder, f), 'utf8').includes('#/' + view + '"'))) {
      throw new Error(`view ${view} has no link`);
    }
  }
  for (const page of ['overview', 'plan', 'entries', 'bills', 'routine']) {
    if (!pagesSource.includes('P.' + page + ' =')) throw new Error(`no template for ${page}`);
  }
}

// A button or form in a template must have a listener in the router.
function assertControls() {
  for (const match of pagesSource.matchAll(/data-action="([a-z]+)"/g)) {
    if (!appSource.includes("action === '" + match[1] + "'")) {
      throw new Error(`no handler for data-action ${match[1]}`);
    }
  }
  for (const attr of ['filter', 'sort', 'pay', 'topup', 'remove', 'plan']) {
    if (pagesSource.includes('data-' + attr + '=') && !appSource.includes("data-" + attr)) {
      throw new Error(`no handler for data-${attr}`);
    }
  }
  for (const id of ['move-form', 'add-form', 'ledger-search']) {
    if (!pagesSource.includes('id="' + id + '"') || !appSource.includes("'" + id + "'")) {
      throw new Error(`control ${id} is not wired`);
    }
  }
}

// Run the shipped book and the pure arithmetic in a small sandbox. This catches
// a figure that disagrees with the rows behind it before a judge sees it.
function assertBooks() {
  const context: { window: Record<string, unknown> } = { window: {} };
  for (const file of ['ledger-data.js', 'ledger-math.js']) {
    runInNewContext(readFileSync(join(appFolder, file), 'utf8'), context);
  }
  const book = context.window.LEDGER_DATA as any;
  const math = context.window.LedgerMath as any;
  const edit = { added: [], plans: {}, paid: {}, jars: {} };
  const cents = (n: number) => Math.round(n * 100) / 100;
  const equals = (a: number, b: number, label: string) => {
    if (cents(a) !== cents(b)) throw new Error(`${label}: ${a} against ${b}`);
  };
  const categories = new Set(book.cats.map((c: any) => c.id));
  for (const row of book.rows) {
    if (!categories.has(row.category) || !(row.amount > 0) || row.d < 1 || row.d > book.meta.days) {
      throw new Error(`bad entry: ${JSON.stringify(row)}`);
    }
  }
  equals(math.payTotal(), book.pay.reduce((s: number, p: any) => s + p.amount, 0), 'income');
  equals(math.plannedTotal(edit), book.cats.reduce((s: number, c: any) => s + c.plan, 0), 'plan');
  equals(math.spentTotal(edit), book.rows.reduce((s: number, r: any) => s + r.amount, 0), 'spending');
  equals(math.jarMonthly(), book.jars.reduce((s: number, j: any) => s + j.monthly, 0), 'jars');
  for (const cat of book.cats) {
    equals(math.spentFor(edit, cat.id), book.rows.filter((r: any) => r.category === cat.id)
      .reduce((s: number, r: any) => s + r.amount, 0), cat.id);
  }
  // The overview promises a level close. The room in under-spent envelopes has
  // to cover the overrun for that promise to be true.
  let over = 0;
  let room = 0;
  for (const cat of book.cats) {
    const gap = math.spentFor(edit, cat.id) - math.planFor(edit, cat.id);
    if (gap > 0.005) over += gap;
    else room -= gap;
  }
  if (over > room + 0.005) throw new Error('advice promises a level close that the plan cannot make');
}

assertRoutes();
assertControls();
assertBooks();

const settings = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
};
const dossier = buildDossier(out, settings);
if (Buffer.byteLength(dossier) > 1536 * 1024) throw new Error('dossier over 1.5 MiB');
// The grader runs the program twice. Rebuild here so a timestamp or a stray
// order-dependent file would be caught before submission.
if (Buffer.compare(Buffer.from(dossier), Buffer.from(buildDossier(out, settings))) !== 0) {
  throw new Error('dossier is not reproducible');
}
const text = JSON.parse(Buffer.from(dossier).toString('utf8')).text;
if (/^\s+not in app:\//m.test(text)) throw new Error('a site reference names no file of app/');
if (!/URLs in the source: 0\b/.test(text)) throw new Error('the source names an absolute URL');
for (const page of ['overview', 'plan', 'entries', 'bills', 'routine']) {
  if (!text.includes('P.' + page + ' = function')) throw new Error(`dossier lost the ${page} view`);
}
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`wrote dossier.json: ${shots.length} captures, ${entries} app entries, ${Buffer.byteLength(dossier)} bytes`);
