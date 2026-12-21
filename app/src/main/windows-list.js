// Finds the windows open on the desktop, so pets can sit on top of them.
// Only positions and sizes are read. Titles and contents are never looked at.
const { screen } = require('electron');

let api = null;
function load() {
  const koffi = require('koffi');
  const user = koffi.load('user32.dll'), dwm = koffi.load('dwmapi.dll');
  koffi.struct('RECT', { left: 'long', top: 'long', right: 'long', bottom: 'long' });
  return {
    top: user.func('intptr_t __stdcall GetTopWindow(intptr_t h)'),
    next: user.func('intptr_t __stdcall GetWindow(intptr_t h, uint32_t cmd)'),
    visible: user.func('int __stdcall IsWindowVisible(intptr_t h)'),
    iconic: user.func('int __stdcall IsIconic(intptr_t h)'),
    titleLen: user.func('int __stdcall GetWindowTextLengthW(intptr_t h)'),
    style: user.func('int32_t __stdcall GetWindowLongW(intptr_t h, int i)'),
    pid: user.func('uint32_t __stdcall GetWindowThreadProcessId(intptr_t h, _Out_ uint32_t *pid)'),
    frame: dwm.func('int32_t __stdcall DwmGetWindowAttribute(intptr_t h, uint32_t a, _Out_ RECT *r, uint32_t size)'),
    cloak: dwm.func('int32_t __stdcall DwmGetWindowAttribute(intptr_t h, uint32_t a, _Out_ uint32_t *v, uint32_t size)'),
  };
}

/** Visible windows from front to back, in screen coordinates: [{id, x, y, w, h}]. */
function listWindows() {
  if (process.platform !== 'win32') return [];
  api = api || load();
  const out = [];
  let h = api.top(0);
  for (let i = 0; h && i < 800; i++, h = api.next(h, 2)) {
    if (!api.visible(h) || api.iconic(h) || !api.titleLen(h)) continue;
    const ex = api.style(h, -20);
    if (ex & 0x80 || ex & 0x20) continue; // tool windows and click-through overlays
    const pid = [0]; api.pid(h, pid); if (pid[0] === process.pid) continue;
    const cloaked = [0]; api.cloak(h, 14, cloaked, 4); if (cloaked[0]) continue;
    const r = {}; if (api.frame(h, 9, r, 16) !== 0) continue;
    if (r.right - r.left < 120 || r.bottom - r.top < 60) continue;
    const d = screen.screenToDipRect(null, { x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top });
    out.push({ id: String(h), x: d.x, y: d.y, w: d.width, h: d.height });
  }
  return out;
}

module.exports = { listWindows };
