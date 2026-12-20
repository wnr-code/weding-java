import test from 'node:test';
import assert from 'node:assert/strict';
import { Music } from '../public/assets/js/music.js';

test('musik undangan memakai berkas Arab dari Drive dan asetnya tersedia', async () => {
  const CONFIG = (await import('../public/assets/js/config.js?music-test')).default;
  assert.equal(CONFIG.musik.berkas, '/assets/audio/SueLius_-_Wedding_Nasheed_Muhammad_Al_Muqit-320.mp3');
  assert.equal(CONFIG.musik.judul, 'Wedding Nasheed — Muhammad Al Muqit');
  assert.equal(CONFIG.musik.mulaiPada, 4);
  const { stat } = await import('node:fs/promises');
  assert.ok((await stat(new URL('../public/assets/audio/SueLius_-_Wedding_Nasheed_Muhammad_Al_Muqit-320.mp3', import.meta.url))).size > 1_000_000);
});

test('Musik memulihkan posisi setelah metadata siap pada browser mobile', async (t) => {
  const asli = globalThis.Audio;
  const listeners = {};
  t.after(() => { if (asli === undefined) delete globalThis.Audio; else globalThis.Audio = asli; });
  globalThis.Audio = class {
    readyState = 0;
    paused = true;
    currentTime = 0;
    addEventListener(type, handler) { listeners[type] = handler; }
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
  };
  const musik = new Music({ berkas: '/assets/audio/test.mp3', posisiAwal: 123, mulaiPada: 4 });
  assert.equal(await musik.start(), true);
  assert.equal(musik.el.currentTime, 0);
  listeners.loadedmetadata();
  assert.equal(musik.el.currentTime, 123);
});

test('Musik: menolak autoplay, mencoba lagi dengan audio yang sama, dan tetap mengulang', async (t) => {
  let percobaan = 0;
  const asli = globalThis.Audio;
  let ended;
  t.after(() => { if (asli === undefined) delete globalThis.Audio; else globalThis.Audio = asli; });
  globalThis.Audio = class {
    paused = true;
    readyState = 1;
    currentTime = 0;
    addEventListener(type, handler) { if (type === 'ended') ended = handler; }
    play() {
      if (++percobaan === 1) return Promise.reject(new DOMException('Perlu ketukan', 'NotAllowedError'));
      this.paused = false;
      return Promise.resolve();
    }
    pause() { this.paused = true; }
  };
  const musik = new Music({ berkas: '/assets/audio/ney-dinletisi.mp3', posisiAwal: 0, mulaiPada: 4 });
  assert.equal(await musik.start(), false);
  const audio = musik.el;
  assert.equal(audio.loop, false);
  assert.equal(audio.currentTime, 4);
  assert.equal(await musik.start(), true);
  assert.equal(musik.el, audio);
  audio.pause(); // Interupsi oleh browser atau sistem.
  assert.equal(await musik.start(), true);
  assert.equal(audio.paused, false);
  ended();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(audio.currentTime, 4);
  assert.equal(percobaan, 4);
  musik.pause();
  assert.equal(audio.paused, true);
});
