import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { readFile } from "node:fs/promises";
import worker from "../worker/index.js";
import { AGENDA, sendDueReminders, SQL_TEST_COOLDOWN } from "../worker/reminders.js";

const makeDb = () => {
  const rows = [];
  return { rows, prepare(sql) {
    let args = [];
    return { bind(...values) { args = values; return this; }, async run() { if (sql.includes("INSERT INTO push_subscriptions")) rows.push(args); return {}; }, async all() { return { results: [] }; }, async first() { return null; } };
  } };
};
const call = (path, env = {}, init = {}) => worker.fetch(new Request(`https://wedding.test${path}`, init), { ASSETS: { fetch: async () => new Response("asset") }, ...env });

test("halaman ucapan tidak disimpan di cache agar deployment terbaru termuat", async () => {
  const headers = await readFile(new URL("../public/_headers", import.meta.url), "utf8");
  assert.ok(headers.includes("/ucapan\n  Cache-Control: no-store, max-age=0, must-revalidate"));
  assert.ok(headers.includes("/ucapan/*\n  Cache-Control: no-store, max-age=0, must-revalidate"));
});

test("jadwal pengingat mencakup enam waktu yang disepakati pada WIB", () => {
  assert.deepEqual(AGENDA.map(({ key }) => key), ["h-7", "h-3", "h-1", "hari-h", "h-2-jam", "h-30-menit"]);
  assert.equal(AGENDA[0].at.toISOString(), "2026-12-27T01:00:00.000Z");
  assert.equal(AGENDA[1].at.toISOString(), "2026-12-31T01:00:00.000Z");
  assert.equal(AGENDA[2].at.toISOString(), "2027-01-02T01:00:00.000Z");
  assert.equal(AGENDA[3].at.toISOString(), "2027-01-02T22:00:00.000Z");
  assert.equal(AGENDA[4].at.toISOString(), "2027-01-02T23:00:00.000Z");
  assert.equal(AGENDA[5].at.toISOString(), "2027-01-03T00:30:00.000Z");
});

test("jadwal mendekati waktu kirim satu push tepat waktu dan mencegah duplikat", async (t) => {
  const endpoint = "https://fcm.googleapis.com/fcm/send/schedule-device";
  const decode = (value) => Buffer.from(value, "base64url");
  const pair = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const publicJwk = pair.publicKey.export({ format: "jwk" });
  const vapidPublic = Buffer.concat([Buffer.from([4]), decode(publicJwk.x), decode(publicJwk.y)]).toString("base64url");
  const vapidPrivate = pair.privateKey.export({ format: "jwk" }).d;
  const subJwk = generateKeyPairSync("ec", { namedCurve: "prime256v1" }).publicKey.export({ format: "jwk" });
  const p256dh = Buffer.concat([Buffer.from([4]), decode(subJwk.x), decode(subJwk.y)]).toString("base64url");
  const auth = randomBytes(16).toString("base64url");
  const deliveries = new Set();
  const db = {
    prepare(sql) {
      let args = [];
      return {
        bind(...values) { args = values; return this; },
        async all() { return { results: [{ endpoint, p256dh, auth }] }; },
        async first() { return sql.includes("SELECT 1 AS sent") && deliveries.has(`${args[0]}:${args[1]}`) ? { sent: 1 } : null; },
        async run() { if (sql.includes("INSERT OR IGNORE INTO push_reminder_deliveries")) deliveries.add(`${args[0]}:${args[1]}`); return {}; },
      };
    },
  };
  const sent = [];
  t.mock.method(globalThis, "fetch", async (url, init) => { sent.push({ url, init }); return new Response(null, { status: 201 }); });
  const env = { javar: db, VAPID_PUBLIC_KEY: vapidPublic, VAPID_PRIVATE_KEY: vapidPrivate };
  const target = AGENDA[0].at;
  assert.deepEqual(await sendDueReminders(env, new Date(target.getTime() - 1)), { sent: 0 });
  assert.deepEqual(await sendDueReminders(env, new Date(target.getTime() + 60000)), { sent: 1 });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, endpoint);
  assert.equal(sent[0].init.headers.urgency, "high");
  assert.deepEqual(await sendDueReminders(env, new Date(target.getTime() + 120000)), { sent: 0 });
  assert.equal(sent.length, 1, "the same device and schedule must not receive a duplicate");
});

test("VAPID public key API reports missing configuration as disabled", async () => {
  const response = await call("/api/reminders/key");
  assert.equal(response.status, 503);
  assert.equal((await response.json()).ok, false);
});

test("VAPID public key API returns public key when configured", async () => {
  const response = await call("/api/reminders/key", { VAPID_PUBLIC_KEY: "public-test" });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).publicKey, "public-test");
});

test("test notification requires a subscription owned by this device", async () => {
  const response = await call("/api/reminders/test", { javar: makeDb(), VAPID_PUBLIC_KEY: "public", VAPID_PRIVATE_KEY: "private" }, { method: "POST", headers: { "content-type": "application/json", origin: "https://wedding.test" }, body: JSON.stringify({ endpoint: "https://fcm.googleapis.com/fcm/send/not-found", requestId: "123e4567-e89b-12d3-a456-426614174000" }) });
  assert.equal(response.status, 404);
});

test("cooldown tes push diklaim atomik agar dua permintaan serentak tidak mengirim duplikat", async () => {
  const endpoint = "https://fcm.googleapis.com/fcm/send/known-device";
  let cooldownSql = "";
  const db = { prepare(sql) {
    return { bind() { return this; }, async first() { return sql.includes("FROM push_subscriptions") ? { endpoint, p256dh: "p256dh", auth: "auth" } : null; }, async run() {
      if (sql.includes("INSERT INTO push_test_cooldowns")) { cooldownSql = sql; return { meta: { changes: 0 } }; }
      return {};
    }, async all() { return { results: [] }; } };
  } };
  const response = await call("/api/reminders/test", { javar: db, VAPID_PUBLIC_KEY: "public", VAPID_PRIVATE_KEY: "private" }, { method: "POST", headers: { "content-type": "application/json", origin: "https://wedding.test" }, body: JSON.stringify({ endpoint, requestId: "123e4567-e89b-12d3-a456-426614174000" }) });
  assert.equal(response.status, 429);
  assert.ok(cooldownSql.includes("ON CONFLICT(endpoint) DO UPDATE"));
  assert.ok(cooldownSql.includes("julianday(excluded.sent_at)"));
});

test("SQL cooldown mengizinkan tes tepat setelah 10 detik tanpa galat pembulatan", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE push_test_cooldowns(endpoint TEXT PRIMARY KEY, sent_at TEXT NOT NULL)");
  const claim = db.prepare(SQL_TEST_COOLDOWN);
  const base = Date.parse("2026-12-15T12:00:00.000Z");
  assert.equal(claim.run("device", new Date(base).toISOString()).changes, 1);
  assert.equal(claim.run("device", new Date(base + 9999).toISOString()).changes, 0);
  assert.equal(claim.run("device", new Date(base + 10000).toISOString()).changes, 1);
  assert.equal(claim.run("device", new Date(base + 19999).toISOString()).changes, 0);
});

test("test push membentuk Web Push terenkripsi dan mengembalikan sukses", async (t) => {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const priv = privateKey.export({ format: "jwk" });
  const pub = publicKey.export({ format: "jwk" });
  const decode = (value) => Buffer.from(value, "base64url");
  const vapidPublic = Buffer.concat([Buffer.from([4]), decode(pub.x), decode(pub.y)]).toString("base64url");
  const subPrivate = generateKeyPairSync("ec", { namedCurve: "prime256v1" }).publicKey.export({ format: "jwk" });
  const p256dh = Buffer.concat([Buffer.from([4]), decode(subPrivate.x), decode(subPrivate.y)]).toString("base64url");
  const endpoint = "https://fcm.googleapis.com/fcm/send/opaque-device-endpoint";
  const row = { endpoint, p256dh, auth: randomBytes(16).toString("base64url") };
  const db = { prepare(sql) { let args=[]; return { bind(...values) { args=values; return this; }, async first() { if (sql.includes("FROM push_subscriptions")) return row; return null; }, async run() { return {}; }, async all() { return { results: [] }; } }; } };
  const outgoing=[];
  t.mock.method(globalThis, "fetch", async (url, init) => { outgoing.push({url,init}); return new Response(null,{status:201}); });
  const response = await call("/api/reminders/test", { javar: db, VAPID_PUBLIC_KEY: vapidPublic, VAPID_PRIVATE_KEY: priv.d }, { method: "POST", headers: { "content-type": "application/json", origin: "https://wedding.test" }, body: JSON.stringify({ endpoint, requestId: "123e4567-e89b-12d3-a456-426614174000" }) });
  assert.equal(response.status, 202);
  assert.equal((await response.json()).ok, true);
  assert.equal(outgoing.length, 1);
  assert.equal(outgoing[0].url, endpoint);
  assert.match(outgoing[0].init.headers.authorization, /vapid/);
  assert.equal(outgoing[0].init.body.byteLength, 4096);
  assert.equal(outgoing[0].init.headers["content-encoding"], "aes128gcm");
  assert.equal(outgoing[0].init.headers.urgency, "high");
});

test("subscription accepts only same-origin requests and trusted push services", async () => {
  const db = makeDb();
  const body = { subscription: { endpoint: "https://fcm.googleapis.com/fcm/send/opaque", keys: { p256dh: "abc", auth: "xyz" } } };
  const blocked = await call("/api/reminders/subscribe", { javar: db }, { method: "POST", headers: { "content-type": "application/json", origin: "https://attacker.example" }, body: JSON.stringify(body) });
  assert.equal(blocked.status, 403);
  const accepted = await call("/api/reminders/subscribe", { javar: db }, { method: "POST", headers: { "content-type": "application/json", origin: "https://wedding.test" }, body: JSON.stringify(body) });
  assert.equal(accepted.status, 201);
  assert.equal(db.rows.length, 1);
  const sameSiteWithoutOrigin = await call("/api/reminders/subscribe", { javar: db }, { method: "POST", headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" }, body: JSON.stringify(body) });
  assert.equal(sameSiteWithoutOrigin.status, 201);
  const invalid = await call("/api/reminders/subscribe", { javar: db }, { method: "POST", headers: { "content-type": "application/json", origin: "https://wedding.test" }, body: JSON.stringify({ subscription: { ...body.subscription, endpoint: "https://127.0.0.1/private" } }) });
  assert.equal(invalid.status, 400);
});
