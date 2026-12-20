import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('loader memiliki watchdog mandiri dan tidak menunggu semua aset', async () => {
  const page = await read('public/index.html');
  const app = await read('public/assets/js/app.js');
  const css = await read('public/assets/css/style.css');
  assert.match(page, /window\.__tutupLoaderUndangan = tutup/);
  assert.match(page, /DOMContentLoaded", \(\) => setTimeout\(tutup, 120\)/);
  assert.match(page, /setTimeout\(tutup, 4500\)/);
  assert.match(page, /if \(window\.__undanganSiap\) return/);
  assert.match(page, /cover\?\.classList\.add\("is-open"\)/);
  assert.match(page, /main\.querySelectorAll\("\.reveal, \.divider"\)\.forEach\(\(item\) => item\.classList\.add\("is-in"\)\)/);
  assert.match(page, /requestAnimationFrame\(\(\) => window\.scrollTo\(0, 0\)\)/);
  assert.match(app, /window\.__undanganSiap = true/);
  assert.match(app, /window\.__tutupLoaderUndangan\?\.\(\)/);
  assert.match(app, /jalankanAman\("teks dan foto mempelai", isiTeks\)/);
  assert.match(app, /jalankanAman\("musik", pasangMusik\)/);
  assert.match(page, /src="\/assets\/img\/portrait-the-groom-v6\.jpg" data-bind-src="fotoPria"/);
  assert.match(page, /src="\/assets\/img\/mempelai-wanita-baru\.jpg" data-bind-src="fotoWanita"/);
  assert.match(page, /background-image:url\('\/assets\/img\/foto-bersama-baru\.jpg'\)/);
  assert.ok(app.indexOf('on($("#btnBuka")') < app.indexOf('jalankanAman("ornamen", injectOrnaments)'));
  assert.ok(app.indexOf('jalankanAman("teks dan foto mempelai", isiTeks)') < app.indexOf('jalankanAman("ornamen", injectOrnaments)'));
  assert.match(css, /\.loader \{[^}]*transition: opacity \.35s ease, visibility \.35s/s);
});
