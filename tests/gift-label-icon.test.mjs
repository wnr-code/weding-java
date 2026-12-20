import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('ikon kado emas berada di sisi kanan label Tanda Kasih dan seukuran label', async () => {
  const app = await read('public/assets/js/app.js');
  const css = await read('public/assets/css/style.css');
  const html = await read('public/ucapan/index.html');
  assert.match(app, /if \(gaya === "hadiah"\)/);
  assert.match(app, /ikon\.src = "\/assets\/img\/ikon\/gold\/hadiah\.png"/);
  assert.match(app, /label\.append\(ikon\)/);
  assert.match(css, /\.wish__kind-icon \{[^}]*width: 1\.3rem; height: 1\.3rem/);
  assert.ok((await stat(new URL('../public/assets/img/ikon/gold/hadiah.png', import.meta.url))).size > 0);
});

test('nama pengirim tanda kasih selalu di bawah label dan tampil lebih spesial dari nama ucapan', async () => {
  const app = await read('public/assets/js/app.js');
  const css = await read('public/assets/css/style.css');
  const html = await read('public/ucapan/index.html');
  assert.match(app, /isi\.append\(labelKiriman\(data\.uji \? "Kiriman Uji · Bukan Hadiah" : "Tanda Kasih", data\.uji \? "uji" : "hadiah"\), nama\)/);
  assert.match(css, /\.wish--hadiah \.wish__kind--hadiah \{ display: flex; width: fit-content; \}/);
  assert.match(css, /\.wish--hadiah \.wish__name \{[^}]*font-family: "Cormorant Garamond", serif;[^}]*color: var\(--gold-deep\)/);
  assert.match(html, /app\.js\?v=loader-fallback-visible-156/);
  assert.match(html, /style\.css\?v=loader-fallback-visible-156/);
});
