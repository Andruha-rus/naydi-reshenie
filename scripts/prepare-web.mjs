import { mkdir, copyFile, writeFile } from 'node:fs/promises';

const out = new URL('../www/', import.meta.url);
await mkdir(out, { recursive: true });

for (const file of ['index.html', 'manifest.webmanifest', 'sw.js']) {
  await copyFile(new URL('../' + file, import.meta.url), new URL(file, out));
}

const apiBase = (process.env.APP_API_BASE || '').trim().replace(/\/$/, '');
const searchPath = (process.env.APP_SEARCH_PATH || '/api/search').trim();
await writeFile(
  new URL('app-config.js', out),
  `window.APP_API_BASE = ${JSON.stringify(apiBase)};\nwindow.APP_SEARCH_PATH = ${JSON.stringify(searchPath)};\n`,
  'utf8'
);

if (!apiBase) {
  console.warn('APP_API_BASE is empty; native search will not connect until configured.');
}
console.log('Web assets prepared in www/.');
