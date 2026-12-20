import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('loader halaman awal selesai setelah antarmuka siap tanpa menunggu seluruh aset', async () => {
  const app = await read('public/assets/js/app.js');
  const css = await read('public/assets/css/style.css');
  const awal = app.slice(app.indexOf('let loaderDitutup'), app.indexOf('setTimeout(tutupLoader, 1800);') + 'setTimeout(tutupLoader, 1800);'.length);
  assert.match(awal, /requestAnimationFrame\(\(\) => setTimeout\(tutupLoader, 100\)\)/);
  assert.match(awal, /setTimeout\(tutupLoader, 1800\)/);
  assert.doesNotMatch(awal, /addEventListener\("load"/);
  assert.match(css, /\.loader \{[^}]*transition: opacity \.35s ease, visibility \.35s/s);
});
