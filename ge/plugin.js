// Removing the module tag in index.html disables both the switch and the regional loader.
const active = new URLSearchParams(location.search).get('atlas') === 'ge';
const root = document.documentElement;
const link = document.createElement('a');
link.id = 'act-switch-atlas';
link.className = 'more-pop-link';
link.setAttribute('role', 'menuitem');
document.getElementById('more-popover').prepend(link);

function updateSwitch() {
  const en = root.lang === 'en';
  const hant = root.lang === 'zh-Hant';
  const params = new URLSearchParams();
  if (!active) params.set('atlas', 'ge');
  if (en || hant) params.set('lang', en ? 'en' : 'zh-tw');
  link.href = params.size ? `./?${params}` : './';
  link.textContent = active
    ? en ? 'China' : hant ? '中國' : '中国'
    : en ? 'Georgia' : hant ? '格魯吉亞' : '格鲁吉亚';
}
updateSwitch();
new MutationObserver(updateSwitch).observe(root, { attributes: true, attributeFilter: ['lang'] });

async function loadGeorgia() {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'ge/region.css';
  document.head.appendChild(css);
  const [{ createController }] = await Promise.all([
    import('./region.js'),
    import('./ge_dynasty_data.js'),
    import('./ge_polities.js'),
    import('./borders-data.js'),
  ]);
  await import('./atlas-data.js');
  return createController(window.HistoricalAtlasController, window.GE_ATLAS_REGION);
}

if (active) {
  window.ATLAS_CONTROLLER_READY = loadGeorgia().catch((error) => {
    console.error('Georgia atlas could not load', error);
    root.classList.remove('deeplink-boot');
    const message = document.createElement('p');
    message.setAttribute('role', 'alert');
    message.textContent = '格鲁吉亚地图数据加载失败，请刷新。 / Could not load Georgia. Please reload.';
    document.getElementById('atlas-shell').replaceChildren(message);
    return null;
  });
}
