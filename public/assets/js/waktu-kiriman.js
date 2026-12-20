const FORMAT_TANGGAL = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const FORMAT_RELATIF = typeof Intl.RelativeTimeFormat === "function"
  ? new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" })
  : null;

/** Tampilkan waktu relatif saat masih baru, lalu tanggal lokal WIB setelah 24 jam. */
export function teksWaktuKiriman(nilai, sekarang = Date.now()) {
  const tanggal = nilai instanceof Date ? nilai : new Date(nilai);
  if (!Number.isFinite(tanggal.getTime())) return "";
  const selisih = Math.max(0, sekarang - tanggal.getTime());
  if (selisih < 60_000) return "Baru saja";
  if (selisih < 3_600_000) {
    const menit = Math.floor(selisih / 60_000);
    return FORMAT_RELATIF ? FORMAT_RELATIF.format(-menit, "minute") : `${menit} menit lalu`;
  }
  if (selisih < 86_400_000) {
    const jam = Math.floor(selisih / 3_600_000);
    return FORMAT_RELATIF ? FORMAT_RELATIF.format(-jam, "hour") : `${jam} jam lalu`;
  }
  return `${FORMAT_TANGGAL.format(tanggal)} WIB`;
}
