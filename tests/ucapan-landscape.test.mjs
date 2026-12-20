import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('salinan tata letak portrait lama Ucapan tersimpan untuk pemulihan', async () => {
  const backup = await read('docs/archive/ucapan-marquee-portrait-v1.css');
  assert.match(backup, /width:min\(88%,440px\)/);
  assert.match(backup, /width:91%/);
});

test('layout landscape hanya menargetkan kartu Ucapan & Doa, bukan Tanda Kasih', async () => {
  const css = await read('public/assets/css/style.css');
  const page = await read('public/ucapan/index.html');
  assert.match(css, /@media\(min-width:360px\) and \(max-width:599px\)/);
  assert.match(css, /#carouselUcapan \.wish-carousel__track \.wish__body\{display:grid;grid-template-columns/);
  assert.doesNotMatch(css, /#carouselHadiah \.wish-carousel__track/);
  assert.match(page, /style\.css\?v=ucapan-landscape-preview-141/);
});
