import test from 'node:test';
import assert from 'node:assert/strict';
import { teksWaktuKiriman } from '../public/assets/js/waktu-kiriman.js';

test('waktu ucapan baru tampil relatif, tanggal tampil setelah 24 jam', () => {
  const sekarang = Date.parse('2026-11-20T12:00:00Z');
  assert.equal(teksWaktuKiriman('2026-11-20T11:59:45Z', sekarang), 'Baru saja');
  assert.match(teksWaktuKiriman('2026-11-20T11:55:00Z', sekarang), /5 menit/);
  assert.match(teksWaktuKiriman('2026-11-20T09:00:00Z', sekarang), /3 jam/);
  assert.match(teksWaktuKiriman('2026-11-19T11:59:59Z', sekarang), /\d{1,2} \w+ 2026/);
});

test('waktu invalid tidak ditampilkan dan timestamp masa depan dianggap baru saja', () => {
  const sekarang = Date.parse('2026-11-20T12:00:00Z');
  assert.equal(teksWaktuKiriman('bukan-tanggal', sekarang), '');
  assert.equal(teksWaktuKiriman('2026-11-21T12:00:00Z', sekarang), 'Baru saja');
});
