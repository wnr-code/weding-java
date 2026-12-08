(() => {
  const button = document.querySelector('#reminder-toggle');
  const testButton = document.querySelector('#reminder-test');
  const testPanel = document.querySelector('#reminder-test-panel');
  const dialog = document.querySelector('#reminder-dialog');
  const status = document.querySelector('#reminder-status');
  document.querySelector('#reminder-float')?.addEventListener('click', () => dialog.showModal());
  document.querySelector('#reminder-close')?.addEventListener('click', () => dialog.close());
  document.querySelector('#reminder-voice-preview')?.addEventListener('click', () => {
    const preview = new Audio('/assets/audio/reminder-test-pengantin.mp3');
    preview.play().catch(() => setStatus('Contoh narasi belum bisa diputar. Pastikan volume media HP aktif.'));
  });
  dialog?.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  const voiceToggle = document.querySelector('#reminder-voice');
  if (!button || !status) return;
  const voiceKey = 'wedding:reminder-voice:v1';
  try { voiceToggle.checked = localStorage.getItem(voiceKey) === 'on'; } catch { /* Preferensi hanya tersimpan bila browser mengizinkan. */ }
  voiceToggle.addEventListener('change', () => { try { localStorage.setItem(voiceKey, voiceToggle.checked ? 'on' : 'off'); } catch { /* TTS tetap berjalan untuk sesi ini. */ } });
  const b64 = (value) => Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const encode = (value) => btoa(String.fromCharCode(...new Uint8Array(value))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const setStatus = (message) => { status.textContent = message; };
  async function loadSubscription() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
    const registration = await navigator.serviceWorker.ready;
    return registration.pushManager.getSubscription();
  }
  async function update() {
    try {
      const sub = await loadSubscription();
      button.textContent = sub ? 'Matikan pengingat' : 'Aktifkan pengingat';
      testPanel.hidden = !sub;
      if (sub) setStatus('Pengingat aktif. Jadwal berikutnya mengikuti hitung mundur acara; kirim tes untuk mencoba notifikasi sekarang.');
      else {
        const keyResponse = await fetch('/api/reminders/key');
        if (!keyResponse.ok) { button.disabled = true; setStatus('Pengingat otomatis sedang disiapkan dan belum bisa diaktifkan.'); }
        else setStatus("Anda akan menerima pengingat menjelang acara. Ja'far Shiddik & Iklimah Adawiyah.");
      }
    } catch { button.disabled = true; setStatus('Browser ini atau layanan pengingat belum mendukung notifikasi push.'); }
  }
  async function kirimTesPush(endpoint) {
    const konfirmasi = tungguKonfirmasiPush(15000);
    const response = await fetch('/api/reminders/test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint }) });
    let result = {};
    try { result = await response.json(); } catch { /* Rincian HTTP tetap ditampilkan. */ }
    if (!response.ok) throw new Error(result.error || `Push tes gagal (HTTP ${response.status}).`);
    return await konfirmasi;
  }
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) throw new Error('Browser ini belum mendukung push notification.');
      const registration = await navigator.serviceWorker.ready;
      const current = await registration.pushManager.getSubscription();
      if (current) {
        const response = await fetch('/api/reminders/unsubscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: current.endpoint }) });
        if (!response.ok) throw new Error('Belum bisa mematikan pengingat. Coba lagi.');
        await current.unsubscribe();
        setStatus('Pengingat dimatikan untuk perangkat ini.');
      } else {
        const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
        if (permission !== 'granted') {
          const guide = document.querySelector('.reminder-guide');
          if (guide) guide.open = true;
          if (permission === 'denied') throw new Error('Chrome sudah memblokir izin notifikasi. Situs tidak dapat menyalakannya sendiri; ikuti langkah pertama pada panduan di bawah, lalu tekan Aktifkan lagi.');
          throw new Error('Chrome belum memberikan izin notifikasi. Pilih Izinkan pada dialog browser untuk melanjutkan.');
        }
        const keyResponse = await fetch('/api/reminders/key');
        const keyData = await keyResponse.json();
        if (!keyResponse.ok || !keyData.publicKey) throw new Error(keyData.error || 'Layanan pengingat belum siap.');
        const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(keyData.publicKey) });
        const response = await fetch('/api/reminders/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ subscription: subscription.toJSON() }) });
        if (!response.ok) { await subscription.unsubscribe(); throw new Error('Pendaftaran pengingat gagal. Coba lagi nanti.'); }
        setStatus('Izin disetujui dan perangkat terdaftar. Mengirim satu tes notifikasi…');
        try {
          const reached = await kirimTesPush(subscription.endpoint);
          setStatus(reached ? 'Pengingat aktif. Satu notifikasi tes sudah ditampilkan; jadwal berikutnya berjalan otomatis.' : 'Perangkat terdaftar dan server menerima tes, tetapi browser belum mengonfirmasi tampilnya notifikasi. Periksa izin notifikasi Android/Chrome dan setelan Jangan Ganggu.');
        } catch (testError) {
          setStatus(`Perangkat terdaftar, tetapi tes push gagal: ${testError.message} Coba tombol tes lagi setelah memeriksa koneksi.`);
        }
      }
      await update();
    } catch (error) { setStatus(error.message || 'Pengingat belum bisa diaktifkan.'); }
    finally { button.disabled = false; }
  });
  function tungguKonfirmasiPush(timeout = 12000) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => { navigator.serviceWorker.removeEventListener('message', handler); resolve(false); }, timeout);
      const handler = (event) => {
        if (event.data?.type !== 'WEDDING_REMINDER' || event.data?.key !== 'test') return;
        clearTimeout(timer); navigator.serviceWorker.removeEventListener('message', handler); resolve(true);
      };
      navigator.serviceWorker.addEventListener('message', handler);
    });
  }
  testButton.addEventListener('click', async () => {
    testButton.disabled = true;
    try {
      const subscription = await loadSubscription();
      if (!subscription) throw new Error('Langganan perangkat tidak ditemukan. Aktifkan pengingat ulang.');
      const konfirmasiPush = tungguKonfirmasiPush();
      let response;
      try {
        response = await fetch('/api/reminders/test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: subscription.endpoint }) });
      } catch {
        throw new Error('Tidak dapat menghubungi server, jadi tes push tidak terkirim. Periksa koneksi lalu coba lagi.');
      }
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Tes push gagal (HTTP ${response.status}); notifikasi tidak dikirim.`);
      const diterima = await konfirmasiPush;
      if (diterima) setStatus('Push sampai ke service worker dan permintaan tampil berhasil. Jika tidak terlihat di HP, periksa izin/kategori notifikasi Android dan Chrome.');
      else {
        const guide = document.querySelector('.reminder-guide');
        if (guide) guide.open = true;
        setStatus('Server menerima tes, tetapi service worker belum melaporkan notifikasi ditampilkan. Periksa izin notifikasi Chrome dan Android.');
      }
    } catch (error) { setStatus(error.message || 'Notifikasi percobaan gagal dikirim.'); }
    finally { setTimeout(() => { testButton.disabled = false; }, 10000); }
  });
  let toastTimer;
  navigator.serviceWorker?.addEventListener('message', (event) => {
    if (event.data?.type !== 'WEDDING_REMINDER' || event.data?.key === 'probe') return;
    if (document.visibilityState === 'visible') {
      let toast = document.querySelector('#reminder-toast');
      if (!toast) {
        toast = document.createElement('aside');
        toast.id = 'reminder-toast';
        toast.className = 'reminder-toast';
        toast.setAttribute('role', 'status');
        toast.setAttribute('aria-live', 'polite');
        toast.innerHTML = '<strong></strong><span></span>';
        document.body.append(toast);
      }
      toast.querySelector('strong').textContent = event.data.title || 'Pengingat acara';
      toast.querySelector('span').textContent = event.data.body || 'Anda menerima pengingat acara.';
      toast.classList.add('is-visible');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 9000);
    }
    if (event.data?.key === 'test' || !voiceToggle.checked || document.visibilityState !== 'visible') return;
    const allowed = ['h-7', 'h-3', 'h-1', 'hari-h', 'h-2-jam', 'h-30-menit'];
    const key = event.data.key === 'probe' ? 'test' : (allowed.includes(event.data.key) ? event.data.key : 'h-1');
    const voiceFile = key === 'test' ? 'reminder-test-pengantin.mp3' : `reminder-${key}.mp3`;
    const voice = new Audio(`/assets/audio/${voiceFile}`);
    voice.play().catch(() => setStatus('Notifikasi masuk. Jika audio otomatis diblokir, ketuk Dengarkan contoh narasi.'));
  });
  update();
})();
