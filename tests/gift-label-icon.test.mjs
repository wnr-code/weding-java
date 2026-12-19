import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('ikon kado gold tampil di sisi kanan label Tanda Kasih, setinggi label', async () => {
  const app = await read('public/assets/js/app.js');
  const css = await read('public/assets/css/style.css');
  const html = await read('public/ucapan/index.html');
  assert.match(app, /if \(gaya === "hadiah"\)/);
  assert.match(app, /ikon\.src = "\/assets\/img\/ikon\/gold\/hadiah\.png"/);
  assert.match(app, /label\.append\(ikon\)/);
  assert.match(css, /\.wish__kind--hadiah \{ display: inline-flex; align-items: center/);
  assert.match(css, /\.wish__kind-icon \{[^}]*width: 1\.3rem; height: 1\.3rem/);
  assert.match(html, /app\.js\?v=gift-label-icon-122/);
  assert.match(html, /style\.css\?v=gift-label-icon-137/);
  assert.ok((await stat(new URL('../public/assets/img/ikon/gold/hadiah.png', import.meta.url))).size > 0);
});
