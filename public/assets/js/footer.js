const tahunHakCipta = document.querySelector('[data-copyright-year]');
if (tahunHakCipta) {
  tahunHakCipta.textContent = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Jakarta', year: 'numeric' }).format(new Date());
}

if (document.querySelector('[data-site-clock]')) {
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  let timer;
  function perbarui() {
    clearTimeout(timer);
    if (document.hidden) return;
    const sekarang = new Date();
    const teks = format.format(sekarang);
    for (const jam of document.querySelectorAll('[data-site-clock]')) {
      jam.dateTime = `${teks}+07:00`;
      jam.textContent = `${teks} WIB`;
    }
    timer = setTimeout(perbarui, 1000 - sekarang.getMilliseconds());
  }
  document.addEventListener('visibilitychange', perbarui);
  perbarui();
}
