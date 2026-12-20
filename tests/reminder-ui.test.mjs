import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import vm from "node:vm";

test("pengingat tidak mengambil tempat di desain undangan dan dapat dites dari dialog", async () => {
  const page = await readFile(new URL("../public/ucapan/index.html", import.meta.url), "utf8");
  const home = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.doesNotMatch(home, /id="reminder-float"|id="reminder-dialog"|assets\/js\/reminder\.js/);
  const js = await readFile(new URL("../public/assets/js/reminder.js", import.meta.url), "utf8");
  const sw = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
  const css = await readFile(new URL("../public/assets/css/style.css", import.meta.url), "utf8");
  const reminders = await readFile(new URL("../worker/reminders.js", import.meta.url), "utf8");
  const wrangler = await readFile(new URL("../wrangler.toml", import.meta.url), "utf8");
  const pwaJs = await readFile(new URL("../public/assets/js/pwa.js", import.meta.url), "utf8");
  assert.match(page, /id="reminder-float"/);
  assert.match(page, /assets\/img\/ikon\/pengingat\.png/);
  assert.match(page, /<dialog class="reminder-dialog"/);
  assert.match(page, /id="reminder-close"[^>]*aria-label="Tutup pengingat"><img class="gold-icon" src="\/assets\/img\/ikon\/tutup\.webp"/);
  assert.match(css, /@keyframes reminderSlideDown\{from\{transform:translateY\(-100%\)\}/);
  assert.match(page, /id="reminder-test-panel"[^>]*hidden/);
  assert.match(page, /id="reminder-pwa-card"[^>]*hidden/);
  assert.match(page, /id="reminder-pwa-controls" hidden/);
  assert.match(js, /if \(pwaControls\) pwaControls\.hidden = false/);
  assert.doesNotMatch(js, /!isPwa\) return/);
  assert.match(js, /Notification\.permission === 'granted'/);
  assert.match(js, /Pengingat aktif di browser ini/);
  assert.match(page, /data-pwa-install hidden>Pasang PWA/);
  const footer = page.slice(page.indexOf('<footer'), page.indexOf('</footer>') + '</footer>'.length);
  assert.doesNotMatch(footer, /data-pwa-install/);
  assert.match(pwaJs, /kartuPwa\.hidden = false/);
  assert.match(pwaJs, /if \(kartuPwa\) kartuPwa\.hidden = true/);
  assert.match(page, /id="reminder-push-banner"[^>]*aria-live="assertive" hidden/);
  assert.match(js, /pushBanner\.hidden = false/);
  assert.match(css, /\.reminder-push-banner\[hidden\]\{display:none\}/);
  assert.match(page, /Contoh suara/);
  assert.doesNotMatch(page, /class="reminder-card/);
  assert.match(css, /\.reminder-float\{position:fixed/);
  assert.match(css, /@keyframes reminderBellRing/);
  assert.match(page, /<details class="reminder-guide">/);
  assert.match(page, /Izin notifikasi browser/);
  assert.match(page, /Notifikasi lebih andal melalui PWA/);
  assert.match(js, /Aktifkan pengingat acara di browser ini/);
  assert.match(page, /Pasang undangan, lalu aktifkan pengingat di aplikasinya/);
  assert.match(js, /Notification\.permission === 'default'/);
  assert.match(js, /guide\.open = true/);
  assert.match(js, /Chrome sudah memblokir izin notifikasi/);
  assert.match(js, /async function kirimTesPush\(endpoint\)/);
  assert.match(js, /crypto\.randomUUID\(\)/);
  assert.match(js, /event\.data\?\.requestId !== requestId/);
  assert.match(sw, /const requestId = payload\.data\?\.requestId/);
  assert.match(sw, /getNotifications\(\{ tag: options\.tag \}\)/);
  assert.match(reminders, /requestId/);
  assert.match(wrangler, /crons = \["\* \* \* \* \*"\]/);
  assert.match(js, /Mengirim satu tes notifikasi/);
  assert.match(js, /Tes diterima; notifikasi tercatat di browser/);
  assert.match(js, /api\/reminders\/test/);
  assert.doesNotMatch(js, /tesLokalJikaPushGagal|wedding-local-diagnostic/);
  assert.match(reminders, /push_test_cooldowns\(endpoint,sent_at\).*WHERE ROUND\(\(julianday\(excluded\.sent_at\)-julianday\(push_test_cooldowns\.sent_at\)\)\*86400000,0\) >= 10000/);
  assert.match(reminders, /Tunggu 10 detik sebelum mengirim tes lagi/);
  assert.match(reminders, /Tes pengingat Ja’far & Iklimah/);
  assert.match(js, /reminder-test-pengantin\.mp3/);
  assert.match(js, /if \(!voiceToggle\.checked \|\| document\.visibilityState !== 'visible'\) return;/);
  assert.match(js, /'h-30-menit', 'test'\]/);
  assert.match(js, /latestPushMessage = event\.data\.displayRegistered/);
  assert.match(js, /resolve\(event\.data\)/);
  assert.match(js, /key === 'test' \? 'reminder-test-pengantin\.mp3'/);
  assert.match(sw, /self\.skipWaiting\(\)/);
  assert.doesNotMatch(js, /reminder-test\.mp3/);
  assert.doesNotMatch(reminders, /Tes pengingat Wedding CGS/);
  assert.match(js, /tungguKonfirmasiPush/);
  assert.match(sw, /addEventListener\('push'/);
  assert.match(sw, /client\.postMessage\(\{ type: 'WEDDING_REMINDER'/);
  assert.match(sw, /renotify: payload\.renotify === true/);
  assert.match(sw, /requireInteraction: true, silent: false, vibrate: \[250, 100, 250\]/);
  assert.match(sw, /image: NOTIFICATION_IMAGE/);
  assert.match(sw, /NOTIFICATION_IMAGE = '\/assets\/img\/pratinjau-mempelai-baru\.jpg'/);
  assert.match(reminders, /wedding-reminder-test-\$\{now\.getTime\(\)\}/);
});

test("pintasan halaman ucapan tersusun dalam panel samping yang dapat ditutup dan dibuka", async () => {
  const page = await readFile(new URL("../public/ucapan/index.html", import.meta.url), "utf8");
  const css = await readFile(new URL("../public/assets/css/style.css", import.meta.url), "utf8");
  const js = await readFile(new URL("../public/assets/js/quick-actions.js", import.meta.url), "utf8");
  assert.match(page, /<aside class="quick-actions"[^>]*aria-label="Pintasan undangan"/);
  assert.ok(page.includes('<style id="quick-actions-critical">'));
  assert.ok(page.includes('#quickActions{position:fixed;z-index:90;top:50%'));
  assert.match(page, /id="quickActionsToggle"[^>]*aria-expanded="true"[^>]*aria-controls="quickActionsItems"/);
  for (const id of ["hadiahFloat", "kehadiranFloat", "reminder-float", "bagikanUcapan"]) assert.match(page, new RegExp(`id="${id}"`));
  assert.match(css, /\.page-ucapan #quickActions\{top:50%;right:\.55rem;bottom:auto;left:auto;transform:translateY\(-50%\)\}/);
  assert.match(css, /\.page-ucapan #quickActionsItems>:is\(\.ucapan-float,\.reminder-float\)\{position:relative/);
  assert.match(css, /\.quick-actions\[data-collapsed="true"\]\{transform:translate\(calc\(100% - 19px\),-50%\)/);
  assert.match(page, /src="\/assets\/img\/ikon\/gold\/panah-kanan\.png"/);
  assert.match(css, /\.quick-actions\[data-collapsed="true"\] \.quick-actions__toggle img\{transform:rotate\(180deg\)\}/);
  assert.match(js, /wedding:quick-actions-collapsed/);
  assert.match(js, /aria-expanded/);
});

test("sprite ikon emas sudah dipisah menjadi 25 file PNG mandiri", async () => {
  const names = ["masjid", "mempelai", "kalender", "lokasi-hati", "amplop", "hadiah", "musik", "cincin", "kamera", "informasi", "bagikan", "tutup", "putar", "jeda", "maju-ganda", "mundur-ganda", "volume", "senyap", "atas", "turut-mengundang", "kirim-doa", "konfirmasi-kehadiran", "lihat-lokasi", "panah-kanan", "panah-kanan-ganda"];
  for (const name of names) {
    const file = new URL(`../public/assets/img/ikon/gold/${name}.png`, import.meta.url);
    assert.ok((await stat(file)).size > 1000, `${name}.png exists and is non-empty`);
  }
});

test("service worker benar-benar membuat notifikasi push dan mengirim teks tes ke tab/PWA", async () => {
  const source = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
  const handlers = new Map();
  const shown = [];
  const messages = [];
  let failDisplay = false;
  const clients = [
    { postMessage(message) { messages.push({ client: "web", message }); } },
    { postMessage(message) { messages.push({ client: "pwa", message }); } },
  ];
  const self = {
    addEventListener(type, handler) { handlers.set(type, handler); },
    registration: {
      async showNotification(title, options) { if (failDisplay) throw new Error("device notification rejected"); shown.push({ title, options }); },
      async getNotifications({ tag }) { return shown.filter((notification) => notification.options.tag === tag).map((notification) => ({ tag })); },
    },
    clients: { async matchAll() { return clients; } },
    location: { origin: "https://wedding.test" },
  };
  vm.runInNewContext(source, { self, caches: {}, Request, Response, URL, Promise, console });
  let work;
  handlers.get("push")({
    data: { json: () => ({ title: "Tes push", body: "Isi pesan tes", tag: "tes-unik", renotify: true, data: { reminderKey: "test", requestId: "123e4567-e89b-12d3-a456-426614174000" } }) },
    waitUntil(promise) { work = promise; },
  });
  await work;
  assert.equal(shown.length, 1);
  assert.equal(shown[0].title, "Tes push");
  assert.equal(shown[0].options.body, "Isi pesan tes");
  assert.equal(shown[0].options.tag, "tes-unik");
  assert.equal(shown[0].options.renotify, true);
  assert.equal(shown[0].options.image, "/assets/img/pratinjau-mempelai-baru.jpg");
  assert.equal(shown[0].options.silent, false);
  assert.deepEqual(Array.from(shown[0].options.vibrate), [250, 100, 250]);
  assert.equal(messages.length, 2);
  assert.equal(messages[0].message.displayRegistered, true);
  assert.deepEqual(messages.map(({ message }) => message.requestId), ["123e4567-e89b-12d3-a456-426614174000", "123e4567-e89b-12d3-a456-426614174000"]);
  failDisplay = true;
  handlers.get("push")({
    data: { json: () => ({ title: "Tes gagal", body: "Isi gagal", tag: "gagal", data: { reminderKey: "test", requestId: "123e4567-e89b-12d3-a456-426614174001" } }) },
    waitUntil(promise) { work = promise; },
  });
  await work;
  assert.equal(messages[2].message.displayRegistered, false);
  assert.equal(messages[2].message.displayError, "device notification rejected");
});

test("voice reminder memuat rekaman Indonesia untuk seluruh jadwal dan contoh", async () => {
  const worker = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
  for (const key of ["h-7", "h-3", "h-1", "hari-h", "h-2-jam", "h-30-menit", "test"]) {
    const filename = key === "test" ? "reminder-test-pengantin.mp3" : `reminder-${key}.mp3`;
    const file = new URL(`../public/assets/audio/${filename}`, import.meta.url);
    assert.ok((await stat(file)).size > 1000, `${key} voice recording exists`);
    assert.ok(worker.includes(`/assets/audio/${filename}`), `${key} recording is cached offline`);
  }
});
