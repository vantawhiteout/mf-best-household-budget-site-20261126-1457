// Hand-in for The Kitchen Table. The site itself is plain static files in app/; this
// program only copies those files and the browser captures into the output directory,
// then writes the dossier the grader rebuilds from the same vendored library.
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const MAX_SHOT_BYTES = 256 * 1024;

// Read the size from the image itself, not its name. JPEG stores the dimensions in
// the first SOF marker after the frame header; PNG stores them at bytes 16 and 20.
function imageSize(bytes, png) {
  if (png) {
    if (bytes.length < 24 || bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return null;
    return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  }
  if (bytes.length < 24 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let at = 2;
  while (at + 9 < bytes.length) {
    if (bytes[at] !== 0xff) break;
    const marker = bytes[at + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      at += 2;
      continue;
    }
    const sof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (sof) return [bytes.readUInt16BE(at + 7), bytes.readUInt16BE(at + 5)];
    at += 2 + bytes.readUInt16BE(at + 2);
  }
  return null;
}

// Start from empty destinations: a renamed screenshot must not leave its old name in
// the hand-in, and a file deleted from app/ must not survive in /output.
for (const dir of ['app', 'screenshots']) rmSync(join(out, dir), { recursive: true, force: true });
rmSync(join(out, 'dossier.json'), { force: true });
mkdirSync(out, { recursive: true });
const entry = join(here, 'app', 'index.html');
if (!existsSync(entry) || statSync(entry).size > 1024 * 1024) throw new Error('app/index.html is missing or too large');

cpSync(join(here, 'app'), join(out, 'app'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const shotDir = join(out, 'screenshots');
const captures = readdirSync(shotDir).filter((name) => /\.(png|jpe?g)$/i.test(name));
if (captures.length < 3 || captures.length > 4) throw new Error(`need 3 or 4 screenshots, found ${captures.length}`);
for (const shot of captures) {
  if (!/^[A-Za-z0-9._-]{1,128}$/.test(shot) || shot.startsWith('.')) throw new Error(`bad screenshot name: ${shot}`);
  if (!lstatSync(join(shotDir, shot)).isFile()) throw new Error(`${shot} is not a regular file`);
  const bytes = readFileSync(join(shotDir, shot));
  if (bytes.length > MAX_SHOT_BYTES) throw new Error(`${shot} is over 256 KiB`);
  const size = imageSize(bytes, /\.png$/i.test(shot));
  if (!size || Math.max(size[0], size[1]) > 1280 || Math.min(size[0], size[1]) < 360) {
    throw new Error(`${shot} is not a whole in-cap image`);
  }
}

// The gate admits plain files only. Count them here so a stray symlink or an
// oversized asset is caught before the hand-in rather than at submission.
let appEntries = 0;
let appBytes = 0;
function walk(dir) {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    appEntries++;
    const path = join(dir, item.name);
    if (item.isDirectory()) {
      walk(path);
    } else if (item.isFile()) {
      appBytes += statSync(path).size;
    } else {
      throw new Error(`not a plain file or directory: ${path}`);
    }
  }
}
walk(join(out, 'app'));
if (appEntries > 993 || appBytes > 16 * 1024 * 1024) throw new Error('app/ is over the gate limits');

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
});
if (Buffer.byteLength(dossier) > 1536 * 1024) throw new Error('dossier is over 1.5 MiB');
const load = JSON.parse(Buffer.from(dossier).toString('utf8')).text;
if (/^\s+not in app:\//m.test(load)) throw new Error('a reference names no file of app/');
if (!/URLs in the source: 0\b/.test(load)) throw new Error('the source names an absolute URL');
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`wrote dossier.json (${captures.length} shots, ${appEntries} app entries, ${Buffer.byteLength(dossier)} bytes)`);
