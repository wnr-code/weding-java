(() => {
  const button = document.querySelector('#reminder-toggle');
  const status = document.querySelector('#reminder-status');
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
      if (sub) setStatus('Pengingat acara aktif di perangkat ini. Anda bisa berhenti kapan saja.');
      else {
        const keyResponse = await fetch('/api/reminders/key');
        if (!keyResponse.ok) { button.disabled = true; setStatus('Pengingat otomatis sedang disiapkan dan belum bisa diaktifkan.'); }
        else setStatus('Anda akan menerima enam pengingat menjelang acara. Anda bisa berhenti kapan saja.');
      }
    } catch { button.disabled = true; setStatus('Browser ini atau layanan pengingat belum mendukung notifikasi push.'); }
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
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') throw new Error('Izin notifikasi belum diberikan. Aktifkan dari pengaturan browser untuk berlangganan.');
        const keyResponse = await fetch('/api/reminders/key');
        const keyData = await keyResponse.json();
        if (!keyResponse.ok || !keyData.publicKey) throw new Error(keyData.error || 'Layanan pengingat belum siap.');
        const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(keyData.publicKey) });
        const response = await fetch('/api/reminders/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ subscription: subscription.toJSON() }) });
        if (!response.ok) { await subscription.unsubscribe(); throw new Error('Pendaftaran pengingat gagal. Coba lagi nanti.'); }
        setStatus('Berhasil aktif. Pengingat akan dikirim ke perangkat ini sesuai jadwal.');
      }
      await update();
    } catch (error) { setStatus(error.message || 'Pengingat belum bisa diaktifkan.'); }
    finally { button.disabled = false; }
  });
  navigator.serviceWorker?.addEventListener('message', (event) => {
    if (event.data?.type !== 'WEDDING_REMINDER' || !voiceToggle.checked || document.visibilityState !== 'visible' || !('speechSynthesis' in window)) return;
    const utterance = new SpeechSynthesisUtterance(`${event.data.title}. ${event.data.body}`);
    utterance.lang = 'id-ID';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  });
  update();
})();
