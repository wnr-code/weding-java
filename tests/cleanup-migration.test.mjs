import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('migrasi penghapusan hanya mengosongkan Ucapan & Doa', async () => {
  for (const file of ['migrations/0007_clear_ucapan.sql', 'migrations/0008_clear_ucapan.sql', 'migrations/0009_clear_ucapan.sql', 'migrations/0010_clear_ucapan.sql']) {
    const sql = (await read(file)).replace(/--[^\n]*/g, '').trim();
    assert.match(sql, /^DELETE\s+FROM\s+ucapan\s*;$/i);
    assert.doesNotMatch(sql, /tanda_kasih|DROP\s+TABLE|DELETE\s+FROM\s+(?!ucapan)/i);
  }
});
