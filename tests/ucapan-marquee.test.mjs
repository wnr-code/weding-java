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
  assert.match(page, /app\.js\?v=ucapan-card-open-129/);
  assert.match(page, /style\.css\?v=ucapan-open-fix-143/);
  assert.match(app, /sinkronUcapan = pasangMarqueeUcapan\("carouselUcapan"\)/);
  assert.match(app, /wish-slot--marquee-copy/);
  assert.match(page, /Ketuk Jeda/);
  assert.match(css, /#carouselUcapan \.wish-carousel__track--running\{animation:ucapanMarqueeNaik/);
  assert.doesNotMatch(css, /#carouselUcapan \.wish-carousel__track\{[^}]*transform:none!important/);
  assert.match(css, /@keyframes ucapanMarqueeNaik\{from\{transform:translateY\(0\)\}to\{transform:translateY\(var\(--ucapan-marquee-end,-50%\)\)\}\}/);
  assert.match(app, /controls\.hidden = originals\.length === 0/);
  assert.match(app, /track\.children\.length > 0/);
  assert.match(app, /stage\.addEventListener\("pointerdown"/);
  assert.match(app, /const tombol = Boolean\(event\.target\.closest\("button, a, input, textarea, select"\)\)/);
  assert.match(app, /animasi\.pause\(\);\s*sentuhanMarquee = \{[^;]*, tombol \};/);
  assert.match(app, /if \(tombol\) setTimeout\(lanjut, 140\)/);
  assert.match(app, /window\.addEventListener\("pointerup", lanjutkanSetelahGeser, true\)/);
  assert.match(app, /stage\.addEventListener\("pointermove"/);
  assert.match(app, /window\.addEventListener\("pointerup", lanjutkanSetelahGeser, true\)/);
  assert.match(app, /window\.addEventListener\("pointercancel", lanjutkanSetelahGeser, true\)/);
  assert.match(app, /fokusKeyboard = false/);
  assert.match(app, /focused = fokusKeyboard/);
  assert.match(app, /stage\.addEventListener\("wish:reply-toggle", \(\) => requestAnimationFrame\(sinkronSalinan\)\)/);
  assert.match(app, /disclosure\.dispatchEvent\(new Event\("wish:reply-toggle"/);
  assert.match(app, /animasi\.currentTime =/);
  assert.match(app, /jarakSiklus = distance/);
  assert.match(app, /if \(!originals\.length\) return/);
  assert.match(app, /wish__reply-disclosure/);
  assert.match(app, /aria-expanded/);
  assert.match(app, /reply\.hidden = true/);
  assert.match(css, /\.wish__reply-toggle/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{#carouselUcapan \.wish-carousel__track--running\{animation:none!important\}\}/);
  assert.match(css, /#carouselUcapan \.wish-carousel__track>.wish-slot\{width:min\(96%,720px\);height:auto;min-height:0\}/);
  assert.match(css, /@media\(min-width:360px\) and \(max-width:599px\)\{\s*#carouselUcapan \.wish-carousel__track \.wish__front\{grid-template-columns:44px/);
  assert.match(css, /@media\(min-width:600px\)\{\s*#carouselUcapan \.wish-carousel__track>.wish-slot\{width:min\(96%,720px\)\}/);
  assert.doesNotMatch(css, /#carouselHadiah \.wish-carousel__track>.wish-slot\{width:min\(96%,720px\)/);
  assert.match(css, /overflow-wrap:anywhere;word-break:normal/);
  assert.match(css, /touch-action:pan-x pinch-zoom;transform:none;user-select:none/);
  assert.doesNotMatch(css, /#carouselUcapan[^}]*line-clamp/);
  assert.match(app, /document\.visibilityState === "visible"/);
});
