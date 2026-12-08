(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const SAMPLE = `Assalamu’alaikum {nama}, kami mengundang Anda ke pernikahan Ja’far & Iklimah pada Minggu, 3 Januari 2027. Kehadiran dan doa restu Anda sangat berarti bagi kami.`;
  const CUSTOM_SAMPLE = `Assalamu’alaikum {nama},\n\nDengan hormat, kami mengundang Anda untuk hadir di acara pernikahan Ja’far & Iklimah. Merupakan kebahagiaan bagi kami apabila Anda berkenan hadir dan memberikan doa restu.\n\nMohon maaf apabila ada kekeliruan penulisan nama.`;
  const URL_DASAR = 'https://wedding.cgs.my.id/jafar&iklimah';
  const NAMES_KEY = 'weding-java:generator:nama-tamu:v1';
  const RESULTS_KEY = 'weding-java:generator:hasil:v1';
  const BATAS_TAMU = 10000;
  const PER_HALAMAN = 50;
  const names = $('#names');
  const message = $('#message');
  const file = $('#file');
  const status = $('#status');
  const resultsEl = $('#results');
  const installButton = $('#install-app');
  const installFab = $('#install-fab');
  const installDismiss = $('#dismiss-install');
  const installHelp = $('#install-help');
  const exampleDialog = $('#example-dialog');
  const bersih = (v) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  const daftarNama = () => [...new Set(names.value.split(/[\r\n]+/).map(bersih).filter(Boolean))];
  const updateCount = () => { $('#count').textContent = `${daftarNama().length} nama`; };
  const INSTALL_DISMISSED_KEY = 'weding-java:generator:install-dismissed:v1';
  try { if (localStorage.getItem(INSTALL_DISMISSED_KEY) === '1') installFab.hidden = true; } catch { /* Tombol tetap bisa disembunyikan untuk sesi ini. */ }
  installDismiss.addEventListener('click', () => {
    installFab.hidden = true;
    try { localStorage.setItem(INSTALL_DISMISSED_KEY, '1'); } catch { /* Tetap sembunyikan sampai halaman dimuat ulang. */ }
  });
  let installPrompt = window.__generatorInstallPrompt || null;
  let records = [];
  let currentPage = 0;
  let templateHasil = '';
  try {
    const saved = JSON.parse(localStorage.getItem(NAMES_KEY) || '[]');
    if (Array.isArray(saved)) names.value = [...new Set(saved.map(bersih).filter(Boolean))].slice(0, BATAS_TAMU).join('\n');
  } catch { /* Penyimpanan lokal mungkin dinonaktifkan browser. */ }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); installPrompt = event; window.__generatorInstallPrompt = event; installButton.hidden = false;
  });
  window.addEventListener('appinstalled', () => { installPrompt = null; installButton.textContent = 'Generator sudah terpasang ✓'; installButton.disabled = true; });
  installButton.addEventListener('click', async () => {
    if (!installPrompt) { installHelp.showModal(); return; }
    installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice?.outcome === 'accepted') { installButton.textContent = 'Generator sedang dipasang…'; }
    installPrompt = null; window.__generatorInstallPrompt = null;
  });
  $('#preview-example').addEventListener('click', () => exampleDialog.showModal());
  exampleDialog.querySelector('[data-example-close]').addEventListener('click', () => exampleDialog.close());
  exampleDialog.addEventListener('click', (event) => { if (event.target === exampleDialog) exampleDialog.close(); });
  let saveTimer;
  function simpanNama() {
    clearTimeout(saveTimer);
    try { localStorage.setItem(NAMES_KEY, JSON.stringify(daftarNama().slice(0, BATAS_TAMU))); return true; }
    catch { status.textContent = 'Browser tidak bisa menyimpan daftar secara lokal. Coba ekspor CSV sebagai cadangan.'; return false; }
  }
  function sidikNama(daftar) {
    let hash = 2166136261;
    for (const char of daftar.join('\n')) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    return (hash >>> 0).toString(16);
  }
  function hapusHasilTersimpan() {
    try { localStorage.removeItem(RESULTS_KEY); } catch { /* Hasil tetap dibersihkan di halaman. */ }
  }
  function simpanHasil() {
    if (!records.length) { hapusHasilTersimpan(); return; }
    try {
      localStorage.setItem(RESULTS_KEY, JSON.stringify({
        sidik: sidikNama(records.map((r) => r.name)),
        template: templateHasil,
        status: records.map((r) => r.done || ''),
        halaman: currentPage,
      }));
    } catch { status.textContent = 'Hasil belum dapat disimpan browser. Unduh Excel/CSV sebagai cadangan.'; }
  }
  names.addEventListener('input', () => {
    updateCount(); clearTimeout(saveTimer); saveTimer = setTimeout(simpanNama, 300);
    records = []; currentPage = 0; templateHasil = ''; resultsEl.hidden = true; hapusHasilTersimpan();
  });
  window.addEventListener('pagehide', simpanNama);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') simpanNama(); });
  $('#clear-names').addEventListener('click', () => {
    names.value = ''; records = []; currentPage = 0; templateHasil = '';
    try { localStorage.removeItem(NAMES_KEY); } catch { /* Tetap kosong pada halaman ini. */ }
    hapusHasilTersimpan();
    $('#file-name').textContent = 'Belum ada file dipilih'; updateCount(); resultsEl.hidden = true; status.textContent = 'Daftar nama dan hasil dihapus dari halaman dan penyimpanan perangkat.';
  });
  $('#preset').addEventListener('change', () => {
    if ($('#preset').value === 'singkat') message.value = SAMPLE;
    else { message.value = CUSTOM_SAMPLE; message.focus(); }
    status.textContent = $('#preset').value === 'singkat' ? 'Contoh pesan singkat dipilih.' : 'Silakan sesuaikan pesan Anda.';
  });
  message.addEventListener('input', () => { $('#preset').value = 'khusus'; });
  $('#reset-message').addEventListener('click', () => {
    message.value = $('#preset').value === 'singkat' ? SAMPLE : CUSTOM_SAMPLE;
    status.textContent = 'Contoh pesan pilihan dipulihkan.';
  });

  function parseCSV(text) {
    const rows = [];
    let row = [], field = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
        else if (c === '"') quoted = false;
        else field += c;
      } else if (c === '"') quoted = true;
      else if (c === ',' || c === ';' || c === '\t') { row.push(field); field = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(field); rows.push(row); row = []; field = ''; }
      else field += c;
    }
    row.push(field); rows.push(row);
    return rows;
  }

  function importRows(rows) {
    const nonempty = rows.filter((r) => r.some((v) => bersih(v)));
    if (!nonempty.length) throw new Error('File tidak berisi nama.');
    let col = 0;
    const header = nonempty[0].map((x) => bersih(x).toLowerCase());
    const found = header.findIndex((x) => ['nama', 'name', 'tamu', 'nama tamu', 'guest'].includes(x));
    if (found >= 0) { col = found; nonempty.shift(); }
    const parsed = nonempty.map((r) => bersih(r[col])).filter(Boolean);
    if (!parsed.length) throw new Error('Kolom nama belum berisi data. Pastikan nama ada di kolom pertama atau kolom bernama “Nama”.');
    names.value = [...new Set([...daftarNama(), ...parsed])].slice(0, BATAS_TAMU).join('\n');
    records = []; currentPage = 0; templateHasil = ''; hapusHasilTersimpan();
    updateCount(); simpanNama();
    resultsEl.hidden = true;
    status.textContent = `${parsed.length} nama berhasil dimuat. Nama duplikat akan digabung.`;
  }

  file.addEventListener('change', async () => {
    const f = file.files?.[0]; if (!f) return;
    $('#file-name').textContent = f.name;
    try {
      const ext = f.name.split('.').pop().toLowerCase();
      if (ext === 'xlsx' || ext === 'xls') {
        if (!window.XLSX) throw new Error('Pembaca Excel belum siap. Pastikan halaman sempat dibuka saat online, lalu coba lagi.');
        const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', cellDates: false });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        importRows(XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: false }));
      } else {
        const text = await f.text();
        const decoded = text.includes('\uFFFD') ? new TextDecoder('windows-1252').decode(await f.arrayBuffer()) : text;
        importRows(parseCSV(decoded.replace(/^\uFEFF/, '')));
      }
    } catch (e) { status.textContent = e.message || 'File tidak dapat dibaca.'; }
    file.value = '';
  });

  function makeRecord(name, template = message.value) {
    const personal = template.replaceAll('{nama}', name).trim();
    const url = new URL(URL_DASAR);
    url.searchParams.set('to', name);
    return { name, url: url.href, message: `${personal}\n\n${url.href}` };
  }
  function render() {
    const list = $('#result-list'); list.replaceChildren();
    const totalPages = Math.max(1, Math.ceil(records.length / PER_HALAMAN));
    const start = currentPage * PER_HALAMAN;
    for (const record of records.slice(start, start + PER_HALAMAN)) {
      const li = document.createElement('li');
      const card = document.createElement('article'); card.className = 'result-card';
      const head = document.createElement('div'); head.className = 'result-card__head';
      const name = document.createElement('strong'); name.textContent = record.name;
      const badge = document.createElement('span'); badge.className = 'result-card__badge';
      badge.textContent = record.done === 'copy' ? '✓ Tersalin' : record.done === 'shared' ? '✓ Dibagikan' : record.done === 'share-opened' ? '✓ Siap dibagikan' : 'Belum dibagikan';
      if (record.done) badge.classList.add('is-done');
      if (record.done) card.classList.add('is-done');
      const markDone = (kind) => {
        record.done = kind;
        badge.textContent = kind === 'copy' ? '✓ Tersalin' : kind === 'shared' ? '✓ Dibagikan' : '✓ Siap dibagikan';
        badge.classList.add('is-done'); card.classList.add('is-done');
        simpanHasil();
      };
      const copy = document.createElement('button'); copy.type = 'button'; copy.className = 'secondary'; copy.textContent = 'Salin';
      copy.addEventListener('click', async () => { if (await copyText(record.message, copy)) markDone('copy'); });
      const text = document.createElement('pre'); text.textContent = record.message;
      const actions = document.createElement('div'); actions.className = 'result-card__actions';
      const linkButton = (label, href) => {
        const a = document.createElement('a'); a.className = 'secondary'; a.textContent = label;
        a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
        a.addEventListener('click', () => markDone('share-opened'));
        return a;
      };
      const personalText = record.message.slice(0, record.message.lastIndexOf(`\n\n${record.url}`)).trim();
      actions.append(
        linkButton('WhatsApp', `https://wa.me/?text=${encodeURIComponent(record.message)}`),
        linkButton('Facebook', `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(record.url)}`),
        linkButton('Telegram', `https://t.me/share/url?url=${encodeURIComponent(record.url)}&text=${encodeURIComponent(personalText)}`),
      );
      const share = document.createElement('button'); share.type = 'button'; share.className = 'secondary'; share.textContent = 'Bagikan…';
      share.addEventListener('click', async () => {
        if (navigator.share) {
          try { await navigator.share({ title: 'Undangan Ja’far & Iklimah', text: personalText, url: record.url }); markDone('shared'); return; }
          catch (e) { if (e.name === 'AbortError') return; }
        }
        if (await copyText(record.message, share)) markDone('copy');
      });
      actions.append(share);
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'secondary secondary--danger'; remove.textContent = 'Hapus data';
      remove.addEventListener('click', () => {
        records = records.filter((item) => item.name !== record.name);
        names.value = daftarNama().filter((item) => item !== record.name).join('\n');
        updateCount(); simpanNama();
        currentPage = Math.min(currentPage, Math.max(0, Math.ceil(records.length / PER_HALAMAN) - 1));
        if (records.length) { simpanHasil(); render(); }
        else { templateHasil = ''; hapusHasilTersimpan(); resultsEl.hidden = true; }
        status.textContent = `Data “${record.name}” dihapus dari daftar dan hasil.`;
      });
      actions.append(remove);
      head.append(name, badge, copy); card.append(head, text, actions); li.append(card); list.append(li);
    }
    $('#result-count').textContent = `${records.length} pesan siap`;
    const pager = $('#result-pages');
    pager.hidden = totalPages <= 1;
    $('#page-label').textContent = `Halaman ${currentPage + 1} dari ${totalPages}`;
    $('#page-prev').disabled = currentPage <= 0;
    $('#page-next').disabled = currentPage >= totalPages - 1;
    resultsEl.hidden = false;
  }
  $('#page-prev').addEventListener('click', () => { if (currentPage > 0) { currentPage--; simpanHasil(); render(); } });
  $('#page-next').addEventListener('click', () => { if (currentPage < Math.ceil(records.length / PER_HALAMAN) - 1) { currentPage++; simpanHasil(); render(); } });
  $('#generate').addEventListener('click', () => {
    const all = daftarNama();
    if (!all.length) { status.textContent = 'Masukkan nama tamu atau unggah file terlebih dahulu.'; resultsEl.hidden = true; return; }
    if (!message.value.trim()) { status.textContent = 'Isi pesan undangan terlebih dahulu.'; return; }
    if (all.length > BATAS_TAMU) { status.textContent = `Maksimal ${BATAS_TAMU.toLocaleString('id-ID')} tamu per daftar.`; return; }
    currentPage = 0; simpanNama();
    templateHasil = message.value;
    records = all.map((name) => makeRecord(name, templateHasil));
    simpanHasil(); render(); status.textContent = 'Selesai. Hasil dan tanda salin/bagikan tersimpan di perangkat sampai Anda hapus/reset.';
  });
  async function copyText(text, button) {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const area = document.createElement('textarea'); area.value = text; area.style.position = 'fixed'; area.style.opacity = '0'; document.body.append(area); area.select();
      try { if (!document.execCommand('copy')) throw new Error('Clipboard tidak tersedia'); }
      catch { status.textContent = 'Salin otomatis tidak tersedia di browser ini.'; return false; }
      finally { area.remove(); }
    }
    const old = button.textContent; button.textContent = 'Tersalin ✓'; setTimeout(() => { button.textContent = old; }, 1300);
    return true;
  }
  $('#copy-all').addEventListener('click', async () => {
    const ok = await copyText(records.map((r) => `Kepada: ${r.name}\n${r.message}`).join('\n\n────────────────────\n\n'), $('#copy-all'));
    if (ok) { for (const record of records) record.done = 'copy'; simpanHasil(); }
    if (ok) { document.querySelectorAll('.result-card').forEach((card) => { const badge = card.querySelector('.result-card__badge'); badge.textContent = '✓ Tersalin'; badge.classList.add('is-done'); card.classList.add('is-done'); }); }
  });
  $('#download').addEventListener('click', () => {
    const quote = (x) => `"${String(x).replaceAll('"', '""')}"`;
    const csv = '\uFEFFNama,Pesan,Tautan\r\n' + records.map((r) => [r.name, r.message, r.url].map(quote).join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'undangan-personal.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('#download-xlsx').addEventListener('click', () => {
    if (!records.length || !window.XLSX) { status.textContent = 'Belum ada hasil untuk diunduh sebagai Excel.'; return; }
    const rows = [['Nama Tamu', 'Pesan Undangan', 'Tautan Personal'], ...records.map((r) => [r.name, r.message, r.url])];
    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    sheet['!cols'] = [{ wch: 28 }, { wch: 64 }, { wch: 52 }];
    XLSX.utils.book_append_sheet(workbook, sheet, 'Undangan');
    XLSX.writeFile(workbook, 'undangan-personal.xlsx');
  });
  updateCount();
  try {
    const saved = JSON.parse(localStorage.getItem(RESULTS_KEY) || 'null');
    const sourceNames = daftarNama();
    if (saved && Array.isArray(saved.status) && saved.status.length === sourceNames.length
        && saved.sidik === sidikNama(sourceNames) && typeof saved.template === 'string') {
      templateHasil = saved.template;
      message.value = templateHasil;
      $('#preset').value = 'khusus';
      records = sourceNames.map((name, i) => {
        const record = makeRecord(name, templateHasil);
        if (['copy', 'shared', 'share-opened'].includes(saved.status[i])) record.done = saved.status[i];
        return record;
      });
      currentPage = Math.min(Math.max(0, Number(saved.halaman) || 0), Math.max(0, Math.ceil(records.length / PER_HALAMAN) - 1));
      render();
      status.textContent = `Hasil ${records.length.toLocaleString('id-ID')} tamu dan tanda salin/bagikan dipulihkan dari perangkat.`;
    } else {
      if (saved) hapusHasilTersimpan();
      if (sourceNames.length) status.textContent = `Daftar ${sourceNames.length.toLocaleString('id-ID')} nama dipulihkan dari penyimpanan perangkat.`;
    }
  } catch {
    if (daftarNama().length) status.textContent = `Daftar ${daftarNama().length.toLocaleString('id-ID')} nama tersimpan di perangkat.`;
  }
})();
