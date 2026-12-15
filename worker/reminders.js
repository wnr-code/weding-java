import { buildPushPayload } from "@block65/webcrypto-web-push";

const EVENT = new Date("2027-01-03T08:00:00+07:00");
export const AGENDA = [
  { key: "h-7", offset: -7 * 86400000, title: "Pernikahan tinggal 7 hari", body: "Assalamu'alaikum. Acara pernikahan Ja’far & Iklimah tinggal 7 hari lagi. Kami menantikan kehadiran dan doa restu Anda." },
  { key: "h-3", offset: -3 * 86400000, title: "Pernikahan tinggal 3 hari", body: "Assalamu'alaikum. Tiga hari lagi kita akan merayakan pernikahan Ja’far & Iklimah. Sampai bertemu di Gedung Islamic Center, Singaparna." },
  { key: "h-1", offset: -86400000, title: "Besok hari pernikahan", body: "Assalamu'alaikum. Besok akan dilaksanakan pernikahan Ja’far & Iklimah. Kami menantikan kehadiran dan doa restu Anda." },
  { key: "hari-h", at: "2027-01-03T05:00:00+07:00", title: "Hari ini hari pernikahan", body: "Assalamu'alaikum. Hari ini pernikahan Ja’far & Iklimah. Akad dimulai pukul 08.00 WIB di Gedung Islamic Center, Singaparna." },
  { key: "h-2-jam", offset: -2 * 3600000, title: "Acara dimulai 2 jam lagi", body: "Acara pernikahan Ja’far & Iklimah dimulai pukul 08.00 WIB. Semoga perjalanan Anda lancar." },
  { key: "h-30-menit", offset: -30 * 60000, title: "Acara dimulai 30 menit lagi", body: "Acara pernikahan Ja’far & Iklimah segera dimulai pukul 08.00 WIB. Hati-hati di perjalanan." },
].map((item) => ({ ...item, at: item.at ? new Date(item.at) : new Date(EVENT.getTime() + item.offset) }));

export const SQL_TEST_COOLDOWN = "INSERT INTO push_test_cooldowns(endpoint,sent_at) VALUES(?,?) ON CONFLICT(endpoint) DO UPDATE SET sent_at=excluded.sent_at WHERE ROUND((julianday(excluded.sent_at)-julianday(push_test_cooldowns.sent_at))*86400000,0) >= 10000";
const jsonBody = (title, body, key, options = {}) => JSON.stringify({ title, body, tag: options.tag || `wedding-reminder-${key}`, renotify: options.renotify === true, data: { url: "/", reminderKey: key, ...(options.data || {}) } });
const endpointValid = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (url.hostname === "fcm.googleapis.com" || url.hostname === "updates.push.services.mozilla.com" || url.hostname.endsWith(".push.apple.com"));
  } catch { return false; }
};

export async function getReminderKey(env, json, cors) {
  if (!env.VAPID_PUBLIC_KEY) return json({ ok: false, error: "Notifikasi belum dikonfigurasi." }, 503, cors);
  return json({ ok: true, publicKey: env.VAPID_PUBLIC_KEY }, 200, cors);
}

export async function saveReminderSubscription(request, env, json, cors) {
  if (!env.javar) return json({ ok: false, error: "Layanan belum tersedia." }, 503, cors);
  let data;
  try { data = await request.json(); } catch { return json({ ok: false, error: "Data langganan tidak valid." }, 400, cors); }
  const sub = data?.subscription;
  if (!sub || typeof sub.endpoint !== "string" || sub.endpoint.length > 2048 || !endpointValid(sub.endpoint) || typeof sub.keys?.p256dh !== "string" || typeof sub.keys?.auth !== "string" || sub.keys.p256dh.length > 200 || sub.keys.auth.length > 100) {
    return json({ ok: false, error: "Data langganan notifikasi tidak valid." }, 400, cors);
  }
  const now = new Date().toISOString();
  await env.javar.prepare(`INSERT INTO push_subscriptions(endpoint,p256dh,auth,created_at,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET p256dh=excluded.p256dh,auth=excluded.auth,updated_at=excluded.updated_at`).bind(sub.endpoint, sub.keys.p256dh, sub.keys.auth, now, now).run();
  return json({ ok: true }, 201, cors);
}

export async function removeReminderSubscription(request, env, json, cors) {
  if (!env.javar) return json({ ok: false, error: "Layanan belum tersedia." }, 503, cors);
  let endpoint;
  try { endpoint = (await request.json())?.endpoint; } catch { return json({ ok: false, error: "Data tidak valid." }, 400, cors); }
  if (typeof endpoint !== "string" || !endpointValid(endpoint) || endpoint.length > 2048) return json({ ok: false, error: "Alamat langganan tidak valid." }, 400, cors);
  await env.javar.prepare("DELETE FROM push_subscriptions WHERE endpoint = ?").bind(endpoint).run();
  return json({ ok: true }, 200, cors);
}

export async function sendTestReminder(request, env, json, cors, now = new Date()) {
  if (!env.javar || !env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return json({ ok: false, error: "Layanan pengingat belum siap." }, 503, cors);
  let endpoint;
  let requestId;
  try { ({ endpoint, requestId } = await request.json()); } catch { return json({ ok: false, error: "Data tidak valid." }, 400, cors); }
  if (typeof endpoint !== "string" || !endpointValid(endpoint) || endpoint.length > 2048) return json({ ok: false, error: "Alamat langganan tidak valid." }, 400, cors);
  if (typeof requestId !== "string" || !/^[0-9a-f-]{36}$/i.test(requestId)) return json({ ok: false, error: "ID permintaan tes tidak valid." }, 400, cors);
  const subscription = await env.javar.prepare("SELECT endpoint,p256dh,auth FROM push_subscriptions WHERE endpoint=?").bind(endpoint).first();
  if (!subscription) return json({ ok: false, error: "Langganan perangkat tidak ditemukan. Aktifkan ulang pengingat." }, 404, cors);
  const cooldown = await env.javar.prepare(SQL_TEST_COOLDOWN).bind(endpoint, now.toISOString()).run();
  if (cooldown.meta?.changes === 0) return json({ ok: false, error: "Tunggu 10 detik sebelum mengirim tes lagi." }, 429, cors);
  try {
    const vapid = { subject: env.VAPID_SUBJECT || "mailto:admin@wedding.cgs.my.id", publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY };
    const init = await buildPushPayload({ data: jsonBody("Tes pengingat Ja’far & Iklimah", "Ini percobaan pengingat pernikahan Ja’far dan Iklimah. Pengingat acara akan dikirim sesuai jadwal.", "test", { tag: `wedding-reminder-test-${now.getTime()}`, renotify: true, data: { requestId } }), options: { ttl: 60, urgency: "high" } }, { endpoint: subscription.endpoint, expirationTime: null, keys: { p256dh: subscription.p256dh, auth: subscription.auth } }, vapid);
    const response = await fetch(subscription.endpoint, init);
    if (response.status === 404 || response.status === 410) {
      await env.javar.prepare("DELETE FROM push_subscriptions WHERE endpoint=?").bind(endpoint).run();
      return json({ ok: false, error: "Langganan notifikasi sudah kedaluwarsa. Aktifkan ulang." }, 410, cors);
    }
    if (!response.ok) {
      console.error("Push terenkripsi ditolak", response.status);
      return json({ ok: false, error: `Push terenkripsi ditolak (kode ${response.status}).` }, 502, cors);
    }
    return json({ ok: true }, 202, cors);
  } catch (error) {
    console.error("Test push gagal", error);
    return json({ ok: false, error: "Notifikasi percobaan gagal dibuat atau dikirim." }, 502, cors);
  }
}

export async function sendDueReminders(env, now = new Date()) {
  if (!env.javar || !env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return { skipped: true };
  const due = AGENDA.filter(({ at }) => at <= now && at > new Date(now.getTime() - 10 * 60000));
  if (!due.length) return { sent: 0 };
  const subscriptions = await env.javar.prepare("SELECT endpoint,p256dh,auth FROM push_subscriptions LIMIT 5000").all();
  let sent = 0;
  for (const reminder of due) {
    for (const sub of subscriptions.results || []) {
      const exists = await env.javar.prepare("SELECT 1 AS sent FROM push_reminder_deliveries WHERE endpoint=? AND reminder_key=?").bind(sub.endpoint, reminder.key).first();
      if (exists) continue;
      try {
        const init = await buildPushPayload({ data: jsonBody(reminder.title, reminder.body, reminder.key), options: { ttl: 86400, urgency: "high" } }, { endpoint: sub.endpoint, expirationTime: null, keys: { p256dh: sub.p256dh, auth: sub.auth } }, { subject: env.VAPID_SUBJECT || "mailto:admin@wedding.cgs.my.id", publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY });
        const response = await fetch(sub.endpoint, init);
        if (response.status === 404 || response.status === 410) {
          await env.javar.prepare("DELETE FROM push_subscriptions WHERE endpoint=?").bind(sub.endpoint).run();
          continue;
        }
        if (!response.ok) continue;
        await env.javar.prepare("INSERT OR IGNORE INTO push_reminder_deliveries(endpoint,reminder_key,sent_at) VALUES(?,?,?)").bind(sub.endpoint, reminder.key, now.toISOString()).run();
        sent++;
      } catch (error) { console.error("Push reminder delivery failed", reminder.key, error); }
    }
  }
  return { sent };
}
