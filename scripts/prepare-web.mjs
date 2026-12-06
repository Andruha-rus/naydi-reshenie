import { mkdir, copyFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const out = new URL('../www/', import.meta.url);
await mkdir(out, { recursive: true });

for (const file of ['index.html', 'manifest.webmanifest', 'sw.js']) {
  await copyFile(new URL(file, root), new URL(file, out));
}

const apiBase = (process.env.APP_API_BASE || '').trim().replace(/\/$/, '');
await writeFile(
  new URL('app-config.js', out),
  `window.APP_API_BASE = ${JSON.stringify(apiBase)};\n`,
  'utf8'
);

console.log('Web assets prepared in www/.');
if (!apiBase) {
  console.warn('APP_API_BASE is empty. Search API will need to be configured before production use.');
}
