'use strict';
const { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage, screen, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');
const Layout = require('./renderer/layout.js');

if (process.argv.includes('--disable-gpu')) app.disableHardwareAcceleration();
if (!app.requestSingleInstanceLock()) app.quit();
app.setAppUserModelId('com.nixieclock.app');

const DEFAULTS = {
  view: 'normal', scale: { normal: 0.8, mini: 0.7 }, pos: null,
  pin: false, opacity: 0.9, clickThrough: false,
  glow: '#ff7a1a', theme: 'brass', bg: 'gradient', bgColor: '#14100d', brightness: 1,
  hour12: false, leadingZero: true, showSeconds: true, ampm: true, blink: true,
  transition: 'cycle', flicker: true, plasma: false, plasmaMouse: true, fps: 60,
  // V2
  timezone: 'local', dateMode: 'off', dateOrder: 'mdy', hourlyBurst: false,
  tick: false, hum: false, chime: false, volume: 0.5,
  nightDim: false, nightStart: '22:00', nightEnd: '07:00', nightLevel: 0.35,
  tray: true, minimizeToTray: true, startWithWindows: false
};

let settings = JSON.parse(JSON.stringify(DEFAULTS));
let win = null, setWin = null, tray = null, saveTimer = null, posTimer = null, dragTimer = null;

// ---------- persistence (next to the portable exe, else AppData) ----------
function storageDir() {
  const p = process.env.PORTABLE_EXECUTABLE_DIR;
  if (p) { try { fs.accessSync(p, fs.constants.W_OK); return p; } catch (e) { /* fall through */ } }
  return app.getPath('userData');
}
const settingsFile = () => path.join(storageDir(), 'nixie-clock-settings.json');

function merge(base, patch) {
  const out = { ...base };
  for (const k of Object.keys(patch)) {
    const v = patch[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object') out[k] = merge(base[k], v);
    else out[k] = v;
  }
  return out;
}
function load() {
  try { settings = merge(DEFAULTS, JSON.parse(fs.readFileSync(settingsFile(), 'utf8'))); } catch (e) { /* defaults */ }
  settings.clickThrough = false; // never start locked out
}
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { fs.writeFileSync(settingsFile(), JSON.stringify({ ...settings, clickThrough: false }, null, 2)); } catch (e) { /* ignore */ }
  }, 300);
}

// ---------- window sizing ----------
const maxScale = () => {
  const g = Layout.geometry(settings.view, settings.showSeconds);
  const wa = (win ? screen.getDisplayMatching(win.getBounds()) : screen.getPrimaryDisplay()).workArea;
  return Math.min(2.4, (wa.width * 0.98) / g.W, (wa.height * 0.98) / g.H);
};
const clampScale = (s) => Math.min(maxScale(), Math.max(0.3, s));

function targetSize() {
  const g = Layout.geometry(settings.view, settings.showSeconds);
  const sc = clampScale(settings.scale[settings.view]);
  return { w: Math.round(g.W * sc), h: Math.round(g.H * sc) };
}
function resizeWindow() {
  if (!win) return;
  const b = win.getBounds(), { w, h } = targetSize();
  win.setBounds({ x: Math.round(b.x + b.width / 2 - w / 2), y: Math.round(b.y + b.height / 2 - h / 2), width: w, height: h });
}
function validPos(p, w, h) {
  return !!p && screen.getAllDisplays().some((d) => {
    const a = d.workArea;
    return p.x + w > a.x + 40 && p.x < a.x + a.width - 40 && p.y + h > a.y + 40 && p.y < a.y + a.height - 40;
  });
}

// ---------- applying settings ----------
const applyPin = () => {
  if (!win) return;
  win.setAlwaysOnTop(settings.pin, 'screen-saver');
  win.setOpacity(settings.pin ? settings.opacity : 1);
};
const applyClick = () => win && win.setIgnoreMouseEvents(settings.clickThrough, { forward: true });

function broadcast() {
  for (const w of [win, setWin]) if (w && !w.isDestroyed()) w.webContents.send('settings:changed', settings);
}
function patch(p) {
  const prev = settings;
  if (p.scale) {
    p = { ...p, scale: Object.fromEntries(Object.entries(p.scale).map(([k, v]) => [k, Math.max(0.3, Math.min(2.4, v))])) };
  }
  settings = merge(settings, p);
  const sizeChanged = prev.view !== settings.view || prev.showSeconds !== settings.showSeconds ||
    prev.scale.normal !== settings.scale.normal || prev.scale.mini !== settings.scale.mini;
  if (sizeChanged) resizeWindow();
  if (prev.pin !== settings.pin || prev.opacity !== settings.opacity) applyPin();
  if (prev.clickThrough !== settings.clickThrough) applyClick();
  if (prev.tray !== settings.tray) syncTray();
  if (prev.startWithWindows !== settings.startWithWindows) applyLogin();
  broadcast();
  scheduleSave();
}

function snap(corner) {
  if (!win) return;
  const b = win.getBounds(), wa = screen.getDisplayMatching(b).workArea, m = 16;
  win.setBounds({
    x: corner.includes('l') ? wa.x + m : wa.x + wa.width - b.width - m,
    y: corner.includes('t') ? wa.y + m : wa.y + wa.height - b.height - m,
    width: b.width, height: b.height
  });
}

// ---------- windows ----------
function createMain() {
  const { w, h } = targetSize();
  const wa = screen.getPrimaryDisplay().workArea;
  let x = Math.round(wa.x + (wa.width - w) / 2), y = Math.round(wa.y + (wa.height - h) / 2);
  if (validPos(settings.pos, w, h)) { x = settings.pos.x; y = settings.pos.y; }

  win = new BrowserWindow({
    width: w, height: h, x, y, show: false,
    frame: false, transparent: true, hasShadow: false, resizable: false,
    maximizable: false, fullscreenable: false, backgroundColor: '#00000000',
    title: 'Nixie Clock',
    icon: path.join(__dirname, 'build', 'icon.ico'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false }
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  applyPin();
  win.on('move', () => {
    clearTimeout(posTimer);
    posTimer = setTimeout(() => { if (!win) return; const b = win.getBounds(); settings.pos = { x: b.x, y: b.y }; scheduleSave(); }, 400);
  });
  win.on('closed', () => { win = null; app.quit(); });
}

function openSettings() {
  if (setWin && !setWin.isDestroyed()) { setWin.show(); setWin.focus(); return; }
  const cb = win.getBounds(), wa = screen.getDisplayMatching(cb).workArea;
  const w = 372, h = Math.min(720, wa.height - 32);
  let x = cb.x + cb.width + 12;
  if (x + w > wa.x + wa.width) x = cb.x - w - 12;
  x = Math.max(wa.x + 8, Math.min(x, wa.x + wa.width - w - 8));
  const y = Math.max(wa.y + 16, Math.min(cb.y + cb.height / 2 - h / 2, wa.y + wa.height - h - 16));
  setWin = new BrowserWindow({
    width: w, height: h, x: Math.round(x), y: Math.round(y), show: false,
    frame: false, resizable: false, maximizable: false, fullscreenable: false,
    backgroundColor: '#14100d', title: 'Nixie Clock settings', alwaysOnTop: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  setWin.setMenuBarVisibility(false);
  setWin.loadFile(path.join(__dirname, 'renderer', 'settings.html'));
  setWin.once('ready-to-show', () => setWin.show());
  setWin.on('closed', () => { setWin = null; });
}

function menuItems() {
  const s = settings;
  return [
    { label: 'Settings…', click: openSettings },
    { type: 'separator' },
    { label: 'Mini mode', type: 'checkbox', checked: s.view === 'mini', click: () => patch({ view: s.view === 'mini' ? 'normal' : 'mini' }) },
    { label: 'Pin on top', type: 'checkbox', checked: s.pin, click: () => patch({ pin: !s.pin }) },
    { label: 'Click-through (undo: Ctrl+Alt+C)', type: 'checkbox', checked: s.clickThrough, click: () => patch({ clickThrough: !s.clickThrough }) },
    { label: 'Plasma mode', type: 'checkbox', checked: s.plasma, click: () => patch({ plasma: !s.plasma }) },
    { label: '12-hour time', type: 'checkbox', checked: s.hour12, click: () => patch({ hour12: !s.hour12 }) },
    { label: 'Show date', submenu: [
      { label: 'Off', type: 'radio', checked: s.dateMode === 'off', click: () => patch({ dateMode: 'off' }) },
      { label: 'Every minute', type: 'radio', checked: s.dateMode === 'periodic', click: () => patch({ dateMode: 'periodic' }) },
      { label: 'Always', type: 'radio', checked: s.dateMode === 'always', click: () => patch({ dateMode: 'always' }) }] },
    { label: 'Snap to corner', submenu: [
      { label: 'Top left', click: () => snap('tl') }, { label: 'Top right', click: () => snap('tr') },
      { label: 'Bottom left', click: () => snap('bl') }, { label: 'Bottom right', click: () => snap('br') }] },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() }
  ];
}
function showMenu() { Menu.buildFromTemplate(menuItems()).popup({ window: win }); }

// ---------- tray ----------
function toggleVisible() {
  if (!win) return;
  if (win.isVisible() && !win.isMinimized()) win.hide();
  else { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
}
function syncTray() {
  if (settings.tray && !tray) {
    const img = nativeImage.createFromPath(path.join(__dirname, 'build', 'icon.png'));
    tray = new Tray(img.isEmpty() ? img : img.resize({ width: 16, height: 16 }));
    tray.setToolTip('Nixie Clock');
    tray.on('click', toggleVisible);
    tray.on('right-click', () => tray && tray.popUpContextMenu(Menu.buildFromTemplate([
      { label: win && win.isVisible() ? 'Hide clock' : 'Show clock', click: toggleVisible },
      { type: 'separator' }, ...menuItems()])));
  } else if (!settings.tray && tray) {
    tray.destroy(); tray = null;
    if (win && !win.isVisible()) win.show(); // never strand a hidden clock without a tray icon
  }
}

// ---------- start with Windows ----------
function applyLogin() {
  if (!app.isPackaged) return;
  try {
    app.setLoginItemSettings({ openAtLogin: !!settings.startWithWindows, path: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath });
  } catch (e) { /* ignore */ }
}

// ---------- IPC ----------
ipcMain.handle('settings:get', () => settings);
ipcMain.on('settings:patch', (_, p) => patch(p));
ipcMain.on('settings:reset', () => {
  const keep = { pos: settings.pos };
  patch({ ...JSON.parse(JSON.stringify(DEFAULTS)), ...keep, scale: { ...DEFAULTS.scale } });
});
ipcMain.on('drag:start', () => {
  if (!win) return;
  const c = screen.getCursorScreenPoint(), b = win.getBounds();
  clearInterval(dragTimer);
  dragTimer = setInterval(() => {
    if (!win) return clearInterval(dragTimer);
    const p = screen.getCursorScreenPoint();
    win.setBounds({ x: b.x + p.x - c.x, y: b.y + p.y - c.y, width: b.width, height: b.height });
  }, 8);
});
ipcMain.on('drag:end', () => clearInterval(dragTimer));
ipcMain.on('win:wheel', (_, dy) => {
  patch({ scale: { [settings.view]: clampScale(settings.scale[settings.view] * Math.exp(-dy * 0.0012)) } });
});
ipcMain.on('ui:menu', showMenu);
ipcMain.on('ui:settings', openSettings);
ipcMain.on('ui:settings-close', () => setWin && setWin.close());
ipcMain.on('ui:minimize', () => { if (!win) return; if (settings.tray && settings.minimizeToTray) win.hide(); else win.minimize(); });
ipcMain.on('ui:quit', () => app.quit());
ipcMain.on('ui:snap', (_, c) => snap(c));

// ---------- lifecycle ----------
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
app.whenReady().then(() => {
  load();
  createMain();
  syncTray();
  applyLogin();
  const keys = {
    'CommandOrControl+Alt+H': toggleVisible,
    'CommandOrControl+Alt+P': () => patch({ pin: !settings.pin }),
    'CommandOrControl+Alt+C': () => patch({ clickThrough: !settings.clickThrough }),
    'CommandOrControl+Alt+M': () => patch({ view: settings.view === 'mini' ? 'normal' : 'mini' }),
    'CommandOrControl+Alt+G': () => patch({ plasma: !settings.plasma }),
    'CommandOrControl+Alt+S': openSettings
  };
  for (const [k, fn] of Object.entries(keys)) { try { globalShortcut.register(k, fn); } catch (e) { /* ignore */ } }
});
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
