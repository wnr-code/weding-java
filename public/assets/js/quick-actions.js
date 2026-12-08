const panelPintasan = document.querySelector('#quickActions');
const tombolPintasan = document.querySelector('#quickActionsToggle');

if (panelPintasan && tombolPintasan) {
  let tertutup = false;
  try {
    tertutup = localStorage.getItem('wedding:quick-actions-collapsed') === 'true';
  } catch {}

  const aturPanel = (collapsed) => {
    panelPintasan.dataset.collapsed = String(collapsed);
    tombolPintasan.setAttribute('aria-expanded', String(!collapsed));
    tombolPintasan.setAttribute('aria-label', collapsed ? 'Buka panel pintasan' : 'Tutup panel pintasan');
  };

  aturPanel(tertutup);
  tombolPintasan.addEventListener('click', () => {
    tertutup = panelPintasan.dataset.collapsed !== 'true';
    aturPanel(tertutup);
    try {
      localStorage.setItem('wedding:quick-actions-collapsed', String(tertutup));
    } catch {}
  });
}
