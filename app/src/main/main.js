// Desktop Pets: starts the app, the see-through desktop layer and the tray icon.
const { app, BrowserWindow, Tray, Menu, ipcMain, screen, protocol, net, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { listWindows } = require('./windows-list');
const { ledges, isFullscreen } = require('./ledges');

const ROOT = path.join(__dirname, '..', '..');
const SELFTEST = process.argv.includes('--selftest');
const FILE = () => path.join(app.getPath('userData'), 'pets.json');
const DEFAULTS = {
  ready: false, size: 'medium', chase: true, autostart: false,
  pets: [
    { breed: 'lab', coat: 'chocolate', name: '', on: true },
    { breed: 'tabby', coat: 'tabby', name: '', on: true },
    { breed: 'orange', coat: 'orange', name: '', on: true },
  ],
};
let data, desk, home, tray, timer, quitting = false, resend = true;

app.commandLine.appendSwitch('enable-unsafe-swiftshader'); // lets computers without a graphics card run it too
if (SELFTEST) app.setPath('userData', path.join(app.getPath('temp'), 'desktop-pets-selftest'));
if (!SELFTEST && !app.requestSingleInstanceLock()) app.quit();
protocol.registerSchemesAsPrivileged([{ scheme: 'pets', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
process.on('uncaughtException', (e) => fail(e));

function fail(e) {
  try { fs.appendFileSync(path.join(app.getPath('userData'), 'error.log'), `${new Date().toISOString()} ${e && e.stack ? e.stack : e}\n`); } catch {}
  if (SELFTEST) { console.error('SELFTEST FAIL', e); app.exit(1); }
}

function load() {
  try { return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(FILE(), 'utf8')) }; } catch {}
  const d = structuredClone(DEFAULTS);
  try { // bring over the dog's name from the first version of the app
    const old = JSON.parse(fs.readFileSync(path.join(app.getPath('appData'), 'DesktopPets', 'settings.json'), 'utf8')).pets[0];
    d.pets[0].name = String(old.name || ''); if (['black', 'chocolate'].includes(old.coat)) d.pets[0].coat = old.coat;
  } catch {}
  return d;
}
function save() { fs.mkdirSync(path.dirname(FILE()), { recursive: true }); fs.writeFileSync(FILE() + '.tmp', JSON.stringify(data, null, 2)); fs.renameSync(FILE() + '.tmp', FILE()); }

const page = (win, name) => win.loadURL(`pets://app/src/${name}/index.html`);
const prefs = { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false };
function watch(win) {
  win.webContents.on('console-message', (e) => { if (e.level === 'error') fail(`page: ${e.message}`); });
  win.webContents.on('render-process-gone', (_, d) => { if (!quitting) fail(`page stopped: ${d.reason}`); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
}

// ------------------------------------------------------------ the desktop layer
function openDesk() {
  const a = screen.getPrimaryDisplay().workArea;
  desk = new BrowserWindow({
    x: a.x, y: a.y, width: a.width, height: a.height, transparent: true, frame: false, resizable: false, movable: false,
    skipTaskbar: true, focusable: false, hasShadow: false, show: false, backgroundColor: '#00000000', title: 'Desktop Pets', webPreferences: prefs,
  });
  desk.setAlwaysOnTop(true, 'floating');
  desk.setIgnoreMouseEvents(true, { forward: true });
  watch(desk); page(desk, 'desktop');
  desk.once('ready-to-show', () => desk.showInactive());
  desk.on('closed', () => { desk = null; clearInterval(timer); });
  let hidden = false, last = '', n = 0;
  timer = setInterval(() => {
    if (!desk || desk.isDestroyed()) return;
    const d = screen.getPrimaryDisplay(), area = d.workArea, c = screen.getCursorScreenPoint();
    desk.webContents.send('cursor', { x: c.x - area.x, y: c.y - area.y });
    if (n++ % 4) return;
    try {
      const wins = listWindows(), full = isFullscreen(wins, d.bounds);
      if (full !== hidden && !SELFTEST) { hidden = full; hidden ? desk.hide() : desk.showInactive(); desk.webContents.send('pause', hidden); }
      const list = ledges(wins, area, 90), s = JSON.stringify(list);
      if (s !== last || resend) { last = s; resend = false; desk.webContents.send('ledges', list); }
    } catch (e) { fail(e); n = -1e9; } // pets still work on the floor without this
  }, 33);
}
function fitDesk() { if (desk) desk.setBounds(screen.getPrimaryDisplay().workArea); }

// ------------------------------------------------------------ the home window
function openHome() {
  if (home) { home.show(); home.focus(); return; }
  home = new BrowserWindow({
    width: 980, height: 690, minWidth: 720, minHeight: 600, title: 'Desktop Pets', autoHideMenuBar: true, backgroundColor: '#7ecab8',
    icon: path.join(ROOT, 'assets', 'icon.png'), webPreferences: { ...prefs, backgroundThrottling: true },
  });
  home.removeMenu(); watch(home); page(home, 'home');
  home.on('closed', () => { home = null; if (!data.ready && !SELFTEST) app.quit(); });
}

function buildTray() {
  tray = new Tray(nativeImage.createFromPath(path.join(ROOT, 'assets', 'icon.png')).resize({ width: 32, height: 32 }));
  tray.setToolTip('Desktop Pets');
  const tell = (m) => () => desk && desk.webContents.send('command', m);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Pets and settings', click: openHome }, { type: 'separator' },
    { label: 'Call them over', click: tell('come') }, { label: 'Nap time', click: tell('nap') }, { label: 'Feed everyone', click: tell('feed') }, { label: 'Tidy up toys', click: tell('tidy') },
    { type: 'separator' }, { label: 'Quit Desktop Pets', click: () => { quitting = true; app.quit(); } },
  ]));
  tray.on('click', openHome);
}

ipcMain.handle('load', () => data);
ipcMain.handle('save', (_, d) => {
  const text = (v, m) => String(v || '').trim().slice(0, m);
  data = {
    ready: true, size: ['small', 'medium', 'large'].includes(d.size) ? d.size : 'medium', chase: !!d.chase, autostart: !!d.autostart,
    pets: DEFAULTS.pets.map((p, i) => ({ breed: p.breed, coat: text(d.pets[i].coat, 20) || p.coat, name: text(d.pets[i].name, 24), on: !!d.pets[i].on })),
  };
  save();
  if (process.platform === 'win32' && app.isPackaged && !SELFTEST) app.setLoginItemSettings({ openAtLogin: data.autostart });
  if (desk) desk.webContents.send('settings', data); else openDesk();
  if (home) home.close();
});
ipcMain.on('interactive', (_, on) => desk && desk.setIgnoreMouseEvents(!on, { forward: true }));
ipcMain.on('ready', () => { resend = true; }); // the desktop page has loaded and can now listen
ipcMain.on('home', openHome);
ipcMain.on('quit', () => { quitting = true; app.quit(); });

app.whenReady().then(() => {
  protocol.handle('pets', (req) => {
    const file = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url).pathname)));
    if (!file.startsWith(ROOT + path.sep)) return new Response('', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  data = load();
  if (SELFTEST) return selftest();
  buildTray();
  if (data.ready) openDesk(); else openHome();
  screen.on('display-metrics-changed', fitDesk); screen.on('display-added', fitDesk); screen.on('display-removed', fitDesk);
}).catch(fail);
app.on('second-instance', openHome);
app.on('window-all-closed', () => { if (SELFTEST) return; if (!tray || quitting) app.quit(); });

// Opens everything with sample names, checks that it really runs, saves pictures, closes.
async function selftest() {
  const out = path.resolve(process.env.PETS_SHOTS || '.'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  fs.mkdirSync(out, { recursive: true });
  data = structuredClone(DEFAULTS); data.ready = true; ['Biscuit', 'Olive', 'Mango'].forEach((n, i) => { data.pets[i].name = n; });
  openHome(); await wait(15000);
  const homeInfo = await home.webContents.executeJavaScript('window.homeReport()');
  fs.writeFileSync(path.join(out, 'home.png'), (await home.webContents.capturePage()).toPNG());
  home.close(); openDesk(); await wait(12000);
  // skip ahead a few seconds, then ask a cat to climb onto the open window
  await desk.webContents.executeJavaScript(`{ const w = window.world, run = (n) => { for (let i = 0; i < n; i++) w.update(1 / 40); };
    run(160); const cat = w.pets[1]; if (w.ledges.length > 1) { w.climb(cat); for (let i = 0; i < 700 && cat.on === w.ledges[0]; i++) run(1); run(60); }
    w.toss('bear', w.pets[0]); run(50); window.climbed = !!cat.on && cat.on.id !== 'floor'; }`);
  await wait(9000);
  const report = await desk.webContents.executeJavaScript('window.report()');
  fs.writeFileSync(path.join(out, 'desk.png'), (await desk.webContents.capturePage()).toPNG());
  let wins = -1; if (process.platform === 'win32') wins = listWindows().length;
  report.climbed = await desk.webContents.executeJavaScript('window.climbed');
  console.log('SELFTEST', JSON.stringify({ homeInfo, report, wins }));
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ homeInfo, report, wins }));
  if (!homeInfo.ok || report.pets !== 3 || report.frames < 5) return fail('pets did not run');
  if (process.platform === 'win32' && !report.climbed) return fail('no pet could stand on a window');
  quitting = true; app.exit(0);
}
