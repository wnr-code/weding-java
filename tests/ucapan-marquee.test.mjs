import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('UI linimasa carousel lama tersimpan sebelum diganti marquee', async () => {
  const backup = await read('docs/archive/linimasa-ucapan-carousel-v1.html');
  assert.match(backup, /id="carouselUcapan"/);
  assert.match(backup, /Balik kartu untuk melihat ilustrasi/);
  assert.match(backup, /data-slide-play/);
});

test('Linimasa Ucapan memakai ticker vertikal yang dapat dijeda dan menghormati reduced motion', async () => {
  const page = await read('public/ucapan/index.html');
  const app = await read('public/assets/js/app.js');
  const css = await read('public/assets/css/style.css');
  assert.match(page, /Ucapan terbaru mengalir ke atas/);
  assert.match(page, /app\.js\?v=linimasa-marquee-118/);
  assert.match(page, /style\.css\?v=linimasa-marquee-132/);
  assert.match(app, /sinkronUcapan = pasangMarqueeUcapan\("carouselUcapan"\)/);
  assert.match(app, /wish-slot--marquee-copy/);
  assert.match(page, /Ketuk Jeda/);
  assert.match(css, /#carouselUcapan \.wish-carousel__track--running\{animation:ucapanMarqueeNaik/);
  assert.match(css, /@keyframes ucapanMarqueeNaik\{from\{transform:translateY\(0\)\}to\{transform:translateY\(-50%\)\}\}/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{#carouselUcapan \.wish-carousel__track--running\{animation:none!important\}\}/);
});
