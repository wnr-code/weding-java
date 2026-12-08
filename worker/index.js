/**
 * Cloudflare Worker — API undangan pernikahan Ja'far & Iklimah.
 * ---------------------------------------------------------------------------
 * Rute:
 *   GET  /api/health           status worker + koneksi D1
 *   GET  /api/ucapan           daftar ucapan (paginated) + ringkasan kehadiran
 *   POST /api/ucapan           kirim ucapan & konfirmasi kehadiran
 *
 * Aset statis (HTML/CSS/JS/gambar) dilayani oleh binding `ASSETS`
 * (Cloudflare Static Assets). Worker menangani API dan alias tautan berbagi.
 */

import {
  BATAS,
  JEDA_DETIK,
  SQL,
  hashIp,
  validasiPaginasi,
  validasiUcapan,
} from "./ucapan.js";

import { ambilTandaKasih, terimaTrakteer } from "./trakteer.js";
import { getReminderKey, removeReminderSubscription, saveReminderSubscription, sendDueReminders, sendTestReminder } from "./reminders.js";

const HEADER_KEAMANAN = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "SAMEORIGIN",
};

function json(data, status = 200, tambahan = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...HEADER_KEAMANAN,
      ...tambahan,
    },
  });
}

function galat(pesan, status = 400) {
  return json({ ok: false, error: pesan }, status);
}

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(sendDueReminders(env));
  },
  async fetch(request, env) {
    const url = new URL(request.url);

    // Halaman ucapan sering dibuka dari tab lama; pastikan reload meminta markup panel terbaru.
    if (["/ucapan", "/ucapan/", "/ucapan/index.html"].includes(url.pathname) && request.method === "GET" && env.ASSETS) {
      url.pathname = "/ucapan/index.html";
      const asset = await env.ASSETS.fetch(new Request(url, request));
      const headers = new Headers(asset.headers);
      headers.set("cache-control", "no-store, max-age=0, must-revalidate");
      headers.set("cdn-cache-control", "no-store");
      return new Response(asset.body, { status: asset.status, statusText: asset.statusText, headers });
    }

    // Sajikan HTML undangan langsung, termasuk untuk crawler yang bukan navigasi browser.
    if (["/jafar&iklimah", "/jafar%26iklimah"].includes(url.pathname) && env.ASSETS) {
      url.pathname = "/";
      return env.ASSETS.fetch(new Request(url, request));
    }

    // Selain /api/* biarkan aset statis yang melayani.
    if (!url.pathname.startsWith("/api/")) {
      if (env.ASSETS) return env.ASSETS.fetch(request);
      return new Response("Tidak ditemukan", { status: 404, headers: HEADER_KEAMANAN });
    }

    const cors = {
      "access-control-allow-origin": url.origin,
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type",
      "access-control-max-age": "86400",
      vary: "origin",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: { ...HEADER_KEAMANAN, ...cors } });
    }

    const rute = `${request.method} ${url.pathname.replace(/\/+$/, "")}`;
    const rutePengingatTulis = ["POST /api/reminders/subscribe", "POST /api/reminders/unsubscribe", "POST /api/reminders/test"].includes(rute);
    const origin = request.headers.get("origin");
    const sameSiteFetch = request.headers.get("sec-fetch-site") === "same-origin";
    if (rutePengingatTulis && (origin ? origin !== url.origin : !sameSiteFetch)) return galat("Asal permintaan tidak diizinkan.", 403);

    try {
      if (rute === "GET /api/reminders/key") return await getReminderKey(env, json, cors);
      if (rute === "POST /api/reminders/subscribe") return await saveReminderSubscription(request, env, json, cors);
      if (rute === "POST /api/reminders/unsubscribe") return await removeReminderSubscription(request, env, json, cors);
      if (rute === "POST /api/reminders/test") return await sendTestReminder(request, env, json, cors);
      if (rute === "GET /api/health") {
        return json(
          { ok: true, layanan: "weding-java", database: Boolean(env.javar), waktu: new Date().toISOString() },
          200,
          cors
        );
      }

      if (rute === "POST /api/trakteer-webhook") return await terimaTrakteer(request, env, json);
      if (rute === "GET /api/tanda-kasih") return await ambilTandaKasih(env, json);
      if (rute === "GET /api/ucapan") return await ambilUcapan(url, env, cors);
      if (rute === "POST /api/ucapan") return await simpanUcapan(request, env, cors);

      return galat("Endpoint tidak ditemukan.", 404);
    } catch (err) {
      console.error("Kesalahan API:", err?.stack || err);
      return galat("Terjadi kesalahan pada server. Coba lagi sebentar.", 500);
    }
  },
};

async function ambilUcapan(url, env, cors) {
  if (!env.javar) return galat("Database belum terhubung.", 503);
  const { limit, offset } = validasiPaginasi(url);

  const [daftar, ringkas] = await Promise.all([
    env.javar.prepare(SQL.daftar).bind(limit, offset).all(),
    env.javar.prepare(SQL.ringkasan).first(),
  ]);

  return json(
    {
      ok: true,
      items: (daftar.results || []).map(petakan),
      total: Number(ringkas?.total || 0),
      hadir: Number(ringkas?.hadir || 0),
      tidakHadir: Number(ringkas?.tidakHadir || 0),
      ragu: Number(ringkas?.ragu || 0),
      tamu: Number(ringkas?.tamu || 0),
      limit,
      offset,
    },
    200,
    cors
  );
}

async function simpanUcapan(request, env, cors) {
  if (!env.javar) return galat("Database belum terhubung.", 503);

  const tipe = request.headers.get("content-type") || "";
  if (!tipe.includes("application/json")) {
    return galat("Kirim data dalam format JSON.", 415);
  }

  let body;
  try {
    const teks = await request.text();
    if (teks.length > 4000) return galat("Data terlalu besar.", 413);
    body = JSON.parse(teks);
  } catch {
    return galat("Format JSON tidak valid.", 400);
  }

  const hasil = validasiUcapan(body);
  if (!hasil.ok) return galat(hasil.pesan, hasil.status);

  const ip = request.headers.get("cf-connecting-ip") || "0.0.0.0";
  const sidik = await hashIp(ip, env.IP_SALT || "undangan-v1");

  const terakhir = await env.javar.prepare(SQL.terakhirDariIp).bind(sidik).first();
  if (terakhir?.created_at) {
    const beda = (Date.now() - new Date(terakhir.created_at).getTime()) / 1000;
    if (Number.isFinite(beda) && beda >= 0 && beda < JEDA_DETIK) {
      return galat(`Terlalu sering mengirim. Tunggu ${Math.ceil(JEDA_DETIK - beda)} detik lagi.`, 429);
    }
  }

  const id = crypto.randomUUID();
  const created_at = new Date().toISOString();
  const { nama, kehadiran, jumlah, pesan, jenis_pengirim, kota } = hasil.data;

  await env.javar.prepare(SQL.simpan)
    .bind(id, nama, kehadiran, jumlah, pesan, created_at, sidik, jenis_pengirim, kota)
    .run();

  const ringkas = await env.javar.prepare(SQL.ringkasan).first();

  return json(
    {
      ok: true,
      item: { id, nama, kehadiran, jumlah, pesan, created_at, jenis_pengirim, kota },
      total: Number(ringkas?.total || 0),
      hadir: Number(ringkas?.hadir || 0),
      tidakHadir: Number(ringkas?.tidakHadir || 0),
      ragu: Number(ringkas?.ragu || 0),
    },
    201,
    cors
  );
}

function petakan(row) {
  return {
    id: row.id,
    nama: row.nama,
    kehadiran: row.kehadiran,
    jumlah: Number(row.jumlah || 0),
    pesan: row.pesan || "",
    jenis_pengirim: row.jenis_pengirim ?? null,
    kota: row.kota || "",
    created_at: row.created_at,
  };
}

export { BATAS };
