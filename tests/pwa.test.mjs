import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const read = (path) => readFile(new URL(`../public/${path}`, import.meta.url));

test('semua footer memakai tahun hak cipta WIB yang berjalan dan tanpa CTA PWA di footer', async () => {
  const pages = ['index.html', 'ucapan/index.html'];
  const script = await read('assets/js/footer.js').then(String);
  for (const path of pages) {
    const page = await read(path).then(String);
    const start = page.indexOf('<footer');
    const end = page.indexOf('</footer>', start);
    const footer = start >= 0 && end >= 0 ? page.slice(start, end + '</footer>'.length) : '';
    assert.ok(footer, `${path} contains a footer`);
    assert.ok(footer.includes('©<time data-copyright-year>2026</time>'), `${path} has a dynamic copyright year`);
    assert.doesNotMatch(footer, /data-pwa-install|Pasang Undangan/);
    assert.doesNotMatch(footer, /©2027/);
  }
  assert.ok(script.includes("timeZone: 'Asia/Jakarta', year: 'numeric'"));
  assert.ok(script.includes('tahunHakCipta.textContent = new Intl.DateTimeFormat'));
});

test('manifest PWA dan ikon cocok, terhubung dari kedua halaman', async () => {
  const manifest = JSON.parse(await read('manifest.webmanifest'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');
  for (const { src, sizes } of manifest.icons) {
    const png = await read(src.slice(1));
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes);
  }
  for (const page of ['index.html', 'ucapan/index.html']) {
    assert.match(await read(page).then(String), /rel="manifest" href="\/manifest\.webmanifest"/);
  }
});

test('generator tamu tersedia offline dengan parser Excel lokal dan input lokal saja', async () => {
  const page = await read('generator/index.html').then(String);
  const script = await read('assets/js/generator.js').then(String);
  assert.match(page, /\.xlsx/);
  assert.match(page, /\.csv/);
  assert.match(page, /register\('\/generator\/sw\.js', \{ scope: '\/generator\/'/);
  assert.match(page, /class="install-fab"/);
  assert.match(page, /id="dismiss-install"[^>]*aria-label="Sembunyikan tombol pemasangan"/);
  assert.match(await read('assets/js/generator.js').then(String), /INSTALL_DISMISSED_KEY/);
  assert.match(page, /class="install-button"/);
  assert.match(await read('assets/css/generator.css').then(String), /\.install-fab\{position:fixed/);
  const mainPage = await read('index.html').then(String);
  const wishesPage = await read('ucapan/index.html').then(String);
  assert.doesNotMatch(mainPage, /href="\/generator\//);
  assert.doesNotMatch(wishesPage, /href="\/generator\//);
  assert.match(page, /href="\/"/);
  const generatorWorker = await read('generator/sw.js').then(String);
  assert.match(generatorWorker, /generator-tamu-offline/);
  assert.match(generatorWorker, /xlsx\.full\.min\.js/);
  assert.match(generatorWorker, /generator\.css/);
  assert.match(generatorWorker, /generator\.js/);
  assert.match(script, /URL_DASAR/);
  assert.match(script, /searchParams\.set\('to', name\)/);
  assert.match(script, /result-card__badge/);
  assert.match(script, /markDone\('copy'\)/);
  assert.match(script, /markDone\('share-opened'\)/);
  assert.match(script, /navigator\.share/);
  assert.match(script, /localStorage\.setItem\(NAMES_KEY/);
  assert.match(script, /localStorage\.removeItem\(NAMES_KEY/);
  assert.match(script, /localStorage\.setItem\(RESULTS_KEY/);
  assert.match(script, /localStorage\.removeItem\(RESULTS_KEY/);
  assert.match(script, /Hapus data/);
  assert.match(script, /PER_HALAMAN = 50/);
  assert.match(script, /BATAS_TAMU = 10000/);
  assert.match(script, /XLSX\.read/);
  assert.doesNotMatch(script, /fetch\s*\(/);
  assert.ok((await read('assets/js/vendor/xlsx.full.min.js')).length > 100_000);
  const manifest = JSON.parse(await read('generator/manifest.webmanifest'));
  assert.equal(manifest.start_url, '/generator/');
  assert.equal(manifest.scope, '/generator/');
  const mainManifest = JSON.parse(await read('manifest.webmanifest'));
  assert.notEqual(manifest.id, mainManifest.id);
  assert.match(manifest.name, /Generator Undangan Tamu Pribadi/);
  assert.match(script, /XLSX\.writeFile/);
  assert.match(page, /rel="manifest" href="\/generator\/manifest\.webmanifest\?v=generator-pwa-2"/);
  assert.match(page, /id="preview-example"/);
  assert.match(page, /id="example-dialog"/);
  assert.match(page, /Aep Saepuloh/);
  assert.doesNotMatch(page, /href="\/?\?to=Aep%20Saepuloh"/);
  assert.match(page, /Lihat Contoh Hasil di Undangan/);
  const xlsxSource = await read('assets/js/vendor/xlsx.full.min.js').then(String);
  const context = { console, window: null };
  context.window = context;
  context.globalThis = context;
  vm.createContext(context);
  vm.runInContext(xlsxSource, context);
  const workbookRows = vm.runInContext(`(() => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Nama'], ['Ibu Siti']]), 'Undangan');
    const encoded = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
    const parsed = XLSX.read(encoded, { type: 'base64' });
    return XLSX.utils.sheet_to_json(parsed.Sheets.Undangan, { header: 1 });
  })()`, context);
  assert.deepEqual(JSON.parse(JSON.stringify(workbookRows)), [['Nama'], ['Ibu Siti']]);
});

test('service worker khusus Generator melayani shell offline dan memakai scope terpisah', async () => {
  const origin = 'https://wedding.example';
  const handlers = {};
  const shell = new Response('generator shell offline');
  vm.runInNewContext(await read('generator/sw.js').then(String), {
    URL, Response,
    self: { location: { origin }, addEventListener: (name, fn) => { handlers[name] = fn; } },
    fetch: async () => { throw new Error('offline'); },
    caches: { open: async () => ({ match: async (key) => {
      const path = typeof key === 'string' ? key : new URL(key.url).pathname;
      return path === '/generator/' ? shell : null;
    } }) },
  });
  let response;
  handlers.fetch({ request: { url: `${origin}/generator/`, method: 'GET', mode: 'navigate' }, respondWith: (value) => { response = value; } });
  assert.equal(await (await response).text(), 'generator shell offline');
  let apiResponse;
  handlers.fetch({ request: { url: `${origin}/api/health`, method: 'GET', mode: 'cors' }, respondWith: (value) => { apiResponse = value; } });
  assert.equal(apiResponse, undefined);
});

test('service worker menampilkan fallback saat offline tanpa menyentuh API', async () => {
  const origin = 'https://wedding.example';
  const handlers = {};
  const offline = new Response('offline');
  const generatorOffline = new Response('generator-offline');
  let online = true;
  vm.runInNewContext(await read('sw.js').then(String), {
    URL, Response,
    self: { location: { origin }, addEventListener: (name, fn) => { handlers[name] = fn; } },
    fetch: async () => { if (!online) throw new Error('offline'); return new Response('live'); },
    caches: { open: async (key) => ({ match: async (path) => path === '/offline.html' ? offline : key === 'undangan-generator-offline-15' && path === '/generator/' ? generatorOffline : null }) },
  });
  function request(path, method = 'GET', mode = 'navigate') {
    let response;
    handlers.fetch({ request: { url: origin + path, method, mode }, respondWith: (r) => { response = r; } });
    return response;
  }
  assert.equal(await (await request('/ucapan/')).text(), 'live');
  online = false;
  assert.equal(await (await request('/generator/')).text(), 'generator-offline');
  assert.equal(await request('/jafar&iklimah?to=Tamu'), offline);
  assert.equal(request('/api/ucapan'), undefined);
  assert.equal(request('/api/ucapan', 'POST', 'cors'), undefined);
  assert.equal(request('/assets/audio/SueLius_-_Wedding_Nasheed_Muhammad_Al_Muqit-320.mp3', 'GET', 'no-cors'), undefined);
});
