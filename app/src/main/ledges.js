// Works out which parts of window tops are free to stand on.

/** windows: front to back. area: the desktop without the taskbar. */
function ledges(windows, area, headroom) {
  const out = [];
  windows.forEach((w, i) => {
    const y = w.y - area.y;
    if (y < headroom || y > area.height - 60) return;
    let parts = [[Math.max(0, w.x - area.x), Math.min(area.width, w.x + w.w - area.x)]];
    for (const o of windows.slice(0, i)) { // hide what a window in front covers
      if (o.y > w.y || o.y + o.h < w.y) continue;
      const a = o.x - area.x, b = a + o.w;
      parts = parts.flatMap(([l, r]) => (b <= l || a >= r ? [[l, r]] : [[l, a], [b, r]].filter(([p, q]) => q > p)));
    }
    parts.filter(([l, r]) => r - l > 110).forEach(([l, r], n) => out.push({ id: `${w.id}:${n}`, x1: l, x2: r, y, left: w.x - area.x }));
  });
  return out;
}

/** True when the front window fills the whole screen, such as a game or a film. */
function isFullscreen(windows, display) {
  const w = windows[0];
  return !!w && w.x <= display.x && w.y <= display.y && w.x + w.w >= display.x + display.width && w.y + w.h >= display.y + display.height;
}

module.exports = { ledges, isFullscreen };
