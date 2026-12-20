import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('salinan tata letak portrait lama Ucapan tersimpan untuk pemulihan', async () => {
  const backup = await read('docs/archive/ucapan-marquee-portrait-v1.css');
  assert.match(backup, /width:min\(88%,440px\)/);
  assert.match(backup, /width:91%/);
});

test('Asal dan waktu kiriman sejajar pada satu baris sebelum isi pesan', async () => {
  const css = await read('public/assets/css/style.css');
  const js = await read('public/assets/js/app.js');
  assert.match(js, /metaRow\.className = "wish__meta-row"/);
  assert.match(js, /metaRow\.append\(kota\)/);
  assert.match(js, /metaRow\.append\(meta\)/);
  assert.match(css, /\.wish__body>\.wish__meta-row\{grid-column:1\/-1;grid-row:3;display:flex/);
  assert.match(css, /wish__meta-row>\.wish__city::after\{content:"\|"/);
});

test('layout landscape hanya menargetkan kartu Ucapan & Doa, bukan Tanda Kasih', async () => {
  const css = await read('public/assets/css/style.css');
  const page = await read('public/ucapan/index.html');
  assert.match(css, /@media\(min-width:360px\) and \(max-width:599px\)/);
  assert.match(css, /#carouselUcapan \.wish-carousel__track \.wish__body\{display:grid;grid-template-columns/);
  assert.doesNotMatch(css, /#carouselHadiah \.wish-carousel__track/);
  assert.match(page, /style\.css\?v=loader-fallback-visible-156/);
});
