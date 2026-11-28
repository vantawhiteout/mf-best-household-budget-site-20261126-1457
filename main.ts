// Hand-in for The Kitchen Table. The site itself is plain static files in app/; this
// program only copies those files and the browser captures into the output directory,
// then writes the dossier the grader rebuilds from the same vendored library.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(out, { recursive: true });
if (!existsSync(join(here, 'app', 'index.html'))) throw new Error('app/index.html is missing');

cpSync(join(here, 'app'), join(out, 'app'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const captures = readdirSync(join(out, 'screenshots')).filter((name) => /\.(png|jpe?g)$/i.test(name));
if (captures.length < 3 || captures.length > 4) {
  throw new Error(`need 3 or 4 screenshots, found ${captures.length}`);
}
for (const shot of captures) {
  const bytes = readFileSync(join(out, 'screenshots', shot)).subarray(0, 24);
  const png = shot.toLowerCase().endsWith('.png');
  const wide = png ? bytes.readUInt32BE(16) : 0;
  const tall = png ? bytes.readUInt32BE(20) : 0;
  if (png && (wide > 1280 || tall < 360)) throw new Error(`${shot} is outside the screenshot caps`);
}

writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    app_max_files: 993,
    app_max_bytes: 16777216,
  }),
);
console.log(`wrote dossier.json (${captures.length} screenshots)`);
