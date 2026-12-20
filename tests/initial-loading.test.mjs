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
  assert.match(page, /main\.hidden = false/);
  assert.match(page, /document\.getElementById\("musicToggle"\)\?\.classList\.add\("is-visible"\)/);
  assert.match(page, /if \(hadiah\) hadiah\.hidden = false/);
  assert.match(page, /if \(ucapan\) ucapan\.hidden = false/);
  assert.match(page, /window\.__startFallbackMusicUndangan = async/);
  assert.match(page, /SueLius_-_Wedding_Nasheed_Muhammad_Al_Muqit-320\.mp3/);
  assert.match(page, /ambient__petal--\$\{i % 2 \? "heart" : "flower"\}/);
  assert.match(app, /window\.__undanganSiap = true/);
  assert.match(app, /window\.__tutupLoaderUndangan\?\.\(\)/);
  assert.match(app, /musicFloat\?\.classList\.add\("is-visible"\)/);
  assert.match(app, /if \(hadiahFloat && hadiahTersedia\(\)\) hadiahFloat\.hidden = false/);
  assert.match(app, /jalankanAman\("partikel", pasangPartikel\)/);
  assert.match(app, /jalankanAman\("animasi tampil", siapkanReveal\)/);
  assert.match(app, /jalankanAman\("teks dan foto mempelai", isiTeks\)/);
  assert.match(app, /jalankanAman\("musik", pasangMusik\)/);
  assert.match(page, /src="\/assets\/img\/portrait-the-groom-v6\.jpg" data-bind-src="fotoPria"/);
  assert.match(page, /src="\/assets\/img\/mempelai-wanita-baru\.jpg" data-bind-src="fotoWanita"/);
  assert.match(page, /background-image:url\('\/assets\/img\/foto-bersama-baru\.jpg'\)/);
  assert.ok(app.indexOf('on($("#btnBuka")') < app.indexOf('jalankanAman("ornamen", injectOrnaments)'));
  assert.ok(app.indexOf('jalankanAman("teks dan foto mempelai", isiTeks)') < app.indexOf('jalankanAman("ornamen", injectOrnaments)'));
  assert.match(css, /\.loader \{[^}]*transition: opacity \.35s ease, visibility \.35s/s);
});
