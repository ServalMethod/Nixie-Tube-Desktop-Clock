(() => {
'use strict';
const api = window.nixie;
let S = null;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const GLOWS = [['#ff7a1a', 'Neon orange'], ['#ffb02e', 'Amber'], ['#ff4d6d', 'Ruby'], ['#ff3da0', 'Pink'], ['#b06bff', 'Violet'],
  ['#3a9bff', 'Blue'], ['#2fe6ff', 'Cyan'], ['#3dff8a', 'Green'], ['#f3f6ff', 'White']];
const THEMES = [['brass', 'Brass & walnut'], ['steel', 'Brushed steel'], ['matte', 'Matte black'], ['carbon', 'Carbon'], ['copper', 'Hammered copper'], ['marble', 'Black marble'], ['glass', 'Glass']];
const PRESETS = {
  classic:   { glow: '#ff7a1a', theme: 'brass', bg: 'gradient', brightness: 1, transition: 'cycle', flicker: true },
  cyberpunk: { glow: '#ff3da0', theme: 'carbon', bg: 'solid', bgColor: '#0b0618', brightness: 1, transition: 'cycle', flicker: true },
  night:     { glow: '#ff5a14', theme: 'matte', bg: 'solid', bgColor: '#050304', brightness: 0.45, transition: 'fade', flicker: false },
  arctic:    { glow: '#2fe6ff', theme: 'steel', bg: 'gradient', brightness: 1, transition: 'fade', flicker: true }
};

const tz = $('#tz');
tz.add(new Option('Local time (this computer)', 'local'));
(typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []).forEach((z) => tz.add(new Option(z.replace(/_/g, ' '), z)));
tz.addEventListener('change', () => api.patch({ timezone: tz.value }));
$('#nightStart').addEventListener('change', (e) => e.target.value && api.patch({ nightStart: e.target.value }));
$('#nightEnd').addEventListener('change', (e) => e.target.value && api.patch({ nightEnd: e.target.value }));
$('#volume').addEventListener('input', (e) => api.patch({ volume: +e.target.value / 100 }));
$('#nightLevel').addEventListener('input', (e) => api.patch({ nightLevel: +e.target.value / 100 }));

GLOWS.forEach(([c, name]) => {
  const b = document.createElement('button'); b.style.setProperty('--c', c); b.dataset.color = c; b.title = name; b.setAttribute('aria-label', name);
  $('#swatches').appendChild(b);
});
THEMES.forEach(([id, name]) => {
  const b = document.createElement('button'); b.dataset.theme = id; b.textContent = name; $('#themes').appendChild(b);
});

const parse = (v) => (v === 'true' ? true : v === 'false' ? false : /^\d+$/.test(v) ? +v : v);

$$('[data-seg]').forEach((el) => el.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-val]'); if (b) api.patch({ [el.dataset.seg]: parse(b.dataset.val) });
}));
$$('[data-toggle]').forEach((el) => el.addEventListener('click', () => api.patch({ [el.dataset.toggle]: !S[el.dataset.toggle] })));
$('#presets').addEventListener('click', (e) => { const b = e.target.closest('[data-preset]'); if (b) api.patch(PRESETS[b.dataset.preset]); });
$('#swatches').addEventListener('click', (e) => { const b = e.target.closest('[data-color]'); if (b) api.patch({ glow: b.dataset.color }); });
$('#themes').addEventListener('click', (e) => { const b = e.target.closest('[data-theme]'); if (b) api.patch({ theme: b.dataset.theme }); });
$('#snap').addEventListener('click', (e) => { const b = e.target.closest('[data-snap]'); if (b) api.snap(b.dataset.snap); });
$('#glowCustom').addEventListener('input', (e) => api.patch({ glow: e.target.value }));
$('#bgColor').addEventListener('input', (e) => api.patch({ bgColor: e.target.value }));
$('#size').addEventListener('input', (e) => api.patch({ scale: { [S.view]: +e.target.value / 100 } }));
$('#opacity').addEventListener('input', (e) => api.patch({ opacity: +e.target.value / 100 }));
$('#brightness').addEventListener('input', (e) => api.patch({ brightness: +e.target.value / 100 }));
$('#reset').addEventListener('click', () => api.reset());
$('#close').addEventListener('click', () => api.closeSettings());
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.closeSettings(); });

function render(s) {
  S = s;
  document.documentElement.style.setProperty('--glow', s.glow);
  $$('[data-seg]').forEach((el) => $$('button', el).forEach((b) => b.classList.toggle('on', String(s[el.dataset.seg]) === b.dataset.val)));
  $$('[data-toggle]').forEach((el) => el.setAttribute('aria-checked', String(!!s[el.dataset.toggle])));
  $$('#swatches button').forEach((b) => b.classList.toggle('on', b.dataset.color.toLowerCase() === s.glow.toLowerCase()));
  $$('#themes button').forEach((b) => b.classList.toggle('on', b.dataset.theme === s.theme));
  const setRange = (id, v) => { const el = $('#' + id); if (document.activeElement !== el) el.value = Math.round(v * 100); $('#' + id + 'Out').textContent = Math.round(v * 100) + '%'; };
  setRange('size', s.scale[s.view]); setRange('opacity', s.opacity); setRange('brightness', s.brightness);
  setRange('volume', s.volume); setRange('nightLevel', s.nightLevel);
  if (document.activeElement !== tz) tz.value = [...tz.options].some((o) => o.value === s.timezone) ? s.timezone : 'local';
  if (document.activeElement !== $('#nightStart')) $('#nightStart').value = s.nightStart;
  if (document.activeElement !== $('#nightEnd')) $('#nightEnd').value = s.nightEnd;
  $('#doRow').classList.toggle('off', s.dateMode === 'off');
  $('#volRow').classList.toggle('off', !(s.tick || s.hum || s.chime));
  $('#ndTimes').classList.toggle('off', !s.nightDim); $('#ndLevel').classList.toggle('off', !s.nightDim);
  $('#mtRow').classList.toggle('off', !s.tray);
  if (document.activeElement !== $('#glowCustom')) $('#glowCustom').value = s.glow;
  if (document.activeElement !== $('#bgColor')) $('#bgColor').value = s.bgColor;
  $('#bgColorRow').classList.toggle('off', s.bg !== 'solid' || s.view === 'mini');
  $('#lzRow').classList.toggle('off', !s.hour12);
  $('#apRow').classList.toggle('off', !s.hour12);
  $('#opacity').closest('.row').classList.toggle('off', !s.pin);
  $('[data-seg="bg"]').closest('.row').classList.toggle('off', s.view === 'mini');
}

api.onSettings(render);
api.getSettings().then(render);
})();
