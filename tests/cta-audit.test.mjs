import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('tombol tutup dialog Generator secara eksplisit submit form method=dialog', async () => {
  const html = await read('public/generator/index.html');
  assert.match(html, /<form method="dialog"><button class="install-help__close" type="submit" aria-label="Tutup">/);
});
