"""Draws the pixel-art sprites for Desktop Pets.

Run:  python tools/make_sprites.py
It writes PNG files into  pets/assets/<pet>/  (one per animation frame,
facing right and facing left).  The app itself only loads the PNGs.
"""
import os
from PIL import Image

W, H = 32, 24  # size of one frame in "art pixels" (the app zooms it up)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "pets", "assets")

# ---------------------------------------------------------------- colours
COATS = {
    "lab_black": dict(body=(46, 44, 52), shade=(26, 25, 31), light=(78, 76, 92),
                      outline=(10, 10, 12)),
    "lab_chocolate": dict(body=(112, 66, 38), shade=(78, 43, 22), light=(150, 94, 58),
                          outline=(38, 20, 10)),
}
COMMON = dict(eye=(14, 10, 8), glint=(255, 255, 255), nose=(20, 16, 16),
              nose_hi=(110, 100, 100), collar=(214, 54, 54), tag=(246, 204, 80),
              tongue=(240, 110, 130), zzz=(255, 255, 255))


class Canvas:
    """A tiny grid where each cell holds a colour *name* (or None)."""

    def __init__(self):
        self.g = [[None] * W for _ in range(H)]

    def set(self, x, y, c):
        if 0 <= x < W and 0 <= y < H:
            self.g[y][x] = c

    def get(self, x, y):
        if 0 <= x < W and 0 <= y < H:
            return self.g[y][x]
        return None

    def ellipse(self, x0, y0, x1, y1, c):
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        rx, ry = (x1 - x0) / 2 + 0.5, (y1 - y0) / 2 + 0.5
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
                    self.set(x, y, c)

    def rect(self, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.set(x, y, c)

    def line(self, x0, y0, x1, y1, c, thick=1):
        steps = max(abs(x1 - x0), abs(y1 - y0), 1)
        for i in range(steps + 1):
            x = round(x0 + (x1 - x0) * i / steps)
            y = round(y0 + (y1 - y0) * i / steps)
            for dx in range(thick):
                for dy in range(thick):
                    self.set(x + dx, y + dy, c)

    def shade(self):
        """Auto-shading: top edge gets highlight, bottom edge gets shadow."""
        new = [row[:] for row in self.g]
        for y in range(H):
            for x in range(W):
                if self.g[y][x] != "body":
                    continue
                if self.get(x, y + 1) is None or self.get(x, y + 2) is None:
                    new[y][x] = "shade"
                elif self.get(x, y - 1) is None:
                    new[y][x] = "light"
        self.g = new

    def outline(self):
        """Every empty cell touching the drawing becomes an outline cell."""
        new = [row[:] for row in self.g]
        for y in range(H):
            for x in range(W):
                if self.g[y][x] is not None:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    n = self.get(x + dx, y + dy)
                    if n is not None and n != "zzz":
                        new[y][x] = "outline"
                        break
        self.g = new

    def to_image(self, coat):
        pal = dict(COMMON, **COATS[coat])
        img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        for y in range(H):
            for x in range(W):
                c = self.g[y][x]
                if c:
                    img.putpixel((x, y), pal[c] + (255,))
        return img


# ---------------------------------------------------------------- poses
def dog_walk(phase):
    """phase 0..3 – legs swing, body bobs on 1 and 3."""
    c = Canvas()
    bob = -1 if phase in (1, 3) else 0
    swing = [2, 0, -2, 0][phase]

    # far-side legs first (darker, so they look further away)
    for hip_x, s in ((9, -swing), (21, swing)):
        c.line(hip_x + 1, 14 + bob, hip_x + 1 + s, 21, "shade", 2)
    # tail (otter-like, wags)
    tail_tip_y = [6, 7, 6, 8][phase]
    c.line(7, 11 + bob, 2, tail_tip_y + bob, "body", 2)
    # body, chest, neck, head
    c.ellipse(5, 8 + bob, 23, 16 + bob, "body")
    c.ellipse(17, 7 + bob, 25, 16 + bob, "body")
    c.rect(21, 5 + bob, 25, 10 + bob, "body")
    c.ellipse(21, 1 + bob, 29, 8 + bob, "body")
    c.rect(26, 4 + bob, 30, 8 + bob, "body")
    # near-side legs
    for hip_x, s in ((7, swing), (19, -swing)):
        c.line(hip_x, 14 + bob, hip_x + s, 21, "body", 2)
    c.shade()
    # ear (floppy, darker)
    c.ellipse(21, 2 + bob, 23, 8 + bob, "shade")
    # collar + tag
    c.line(22, 8 + bob, 24, 11 + bob, "collar", 1)
    c.line(23, 8 + bob, 25, 11 + bob, "collar", 1)
    c.set(24, 12 + bob, "tag")
    # face
    c.rect(25, 3 + bob, 26, 4 + bob, "eye")
    c.set(25, 3 + bob, "glint")
    c.rect(30, 4 + bob, 31, 5 + bob, "nose")
    c.set(30, 4 + bob, "nose_hi")
    # tongue out (happy panting) on alternating frames
    if phase in (0, 2):
        c.rect(27, 9 + bob, 28, 10 + bob, "tongue")
    c.outline()
    # eye glint after outline so it isn't outlined
    return c


def dog_sit(blink=False):
    c = Canvas()
    c.line(9, 21, 1, 21, "body", 2)                 # tail on the floor
    c.ellipse(5, 12, 18, 22, "body")                # haunch
    c.ellipse(13, 6, 22, 21, "body")                # chest
    c.ellipse(15, 0, 24, 7, "body")                 # head
    c.rect(21, 3, 26, 7, "body")                    # muzzle
    c.line(16, 13, 16, 21, "body", 2)               # front legs
    c.line(19, 13, 19, 21, "body", 2)
    c.line(18, 15, 18, 21, "outline")
    c.rect(8, 21, 12, 22, "body")                   # back paw
    c.shade()
    c.ellipse(15, 1, 17, 8, "shade")                # ear
    c.line(16, 8, 22, 8, "collar")
    c.line(16, 9, 22, 9, "collar")
    c.set(20, 10, "tag")
    if blink:
        c.rect(19, 3, 20, 3, "eye")
    else:
        c.rect(19, 2, 20, 3, "eye")
        c.set(19, 2, "glint")
    c.rect(26, 3, 27, 4, "nose")
    c.set(26, 3, "nose_hi")
    c.rect(23, 8, 24, 9, "tongue")
    c.outline()
    return c


def dog_sleep(breath):
    c = Canvas()
    top = 13 if breath else 14
    c.line(6, 21, 0, 19, "body", 2)                 # tail curled near body
    c.ellipse(3, top, 22, 22, "body")               # body lying down
    c.ellipse(18, 14, 28, 22, "body")               # head resting
    c.rect(25, 18, 30, 22, "body")                  # muzzle on the floor
    c.rect(22, 21, 30, 22, "body")                  # front paws stretched
    c.shade()
    c.ellipse(18, 15, 20, 21, "shade")              # ear
    c.rect(23, 17, 24, 17, "eye")                   # closed eye
    c.rect(30, 18, 31, 19, "nose")
    c.outline()
    # little "z" bubble
    z = [(26, 6), (27, 6), (28, 6), (29, 6), (28, 7), (27, 8),
         (26, 9), (27, 9), (28, 9), (29, 9)]
    off = 0 if breath else 2
    for x, y in z:
        c.set(x - off, y + off, "zzz")
    return c


def all_frames():
    frames = {}
    for i in range(4):
        frames[f"walk_{i}"] = dog_walk(i)
    frames["sit_0"] = dog_sit(False)
    frames["sit_1"] = dog_sit(True)
    frames["sleep_0"] = dog_sleep(True)
    frames["sleep_1"] = dog_sleep(False)
    return frames


def main():
    preview = []
    for coat in COATS:
        folder = os.path.join(OUT, coat)
        os.makedirs(folder, exist_ok=True)
        row = []
        for name, canvas in all_frames().items():
            img = canvas.to_image(coat)
            img.save(os.path.join(folder, f"{name}_right.png"))
            img.transpose(Image.FLIP_LEFT_RIGHT).save(
                os.path.join(folder, f"{name}_left.png"))
            row.append(img)
        preview.append(row)
    # app icon (chocolate lab sitting) for the .exe
    icon = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    icon.alpha_composite(all_frames()["sit_0"].to_image("lab_chocolate"), (0, 6))
    icon = icon.resize((256, 256), Image.NEAREST)
    icon.save(os.path.join(ROOT, "icon.ico"), sizes=[(16, 16), (32, 32), (48, 48), (256, 256)])
    # contact sheet for checking the art (not used by the app)
    sheet = Image.new("RGBA", (W * len(preview[0]) + 2 * len(preview[0]),
                               H * len(preview) + 2 * len(preview)), (200, 220, 240, 255))
    for r, row in enumerate(preview):
        for i, img in enumerate(row):
            sheet.alpha_composite(img, (i * (W + 2), r * (H + 2)))
    sheet = sheet.resize((sheet.width * 6, sheet.height * 6), Image.NEAREST)
    sheet.save(os.path.join(ROOT, "docs", "sprite_preview.png"))
    print("sprites written to", OUT)


if __name__ == "__main__":
    os.makedirs(os.path.join(ROOT, "docs"), exist_ok=True)
    main()
