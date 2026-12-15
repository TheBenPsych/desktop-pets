"""One pet living on the desktop.

Each pet is a tiny borderless window that is see-through everywhere
except the pet itself.  Every 50 milliseconds it "ticks": it decides what
to do (walk, run, sit, nap), moves a little and shows the next picture.
"""
import random
import tkinter as tk

from . import settings

SCALE = 3            # each art pixel becomes a 3x3 block on screen
TICK_MS = 50         # 20 updates per second
KEY = "#ff00ff"      # this colour is made invisible by Windows
GRAVITY = 1.6

COATS = {"black": "lab_black", "chocolate": "lab_chocolate"}

# How the Labrador likes to spend its time: (mood, chance, min secs, max secs)
LAB_MOODS = [
    ("walk", 40, 3, 8),
    ("run", 20, 1.5, 4),     # zoomies! (hyper lab)
    ("sit", 25, 2, 5),
    ("sleep", 15, 8, 20),
]


class Pet:
    def __init__(self, app, data):
        self.app = app
        self.data = data            # {"kind": "lab", "coat": ..., "name": ...}
        self.root = app.root
        self.frames = {}
        self.load_frames()

        sample = self.frames[("walk", 0, "right")]
        self.w, self.h = sample.width(), sample.height()

        self.win = tk.Toplevel(self.root)
        self.win.overrideredirect(True)          # no title bar or border
        self.win.attributes("-topmost", True)    # stay above other windows
        try:
            self.win.attributes("-transparentcolor", KEY)  # Windows only
        except tk.TclError:
            pass
        self.win.configure(bg=KEY)
        self.canvas = tk.Canvas(self.win, width=self.w, height=self.h, bg=KEY,
                                highlightthickness=0, bd=0, cursor="hand2")
        self.canvas.pack()
        self.sprite = self.canvas.create_image(0, 0, anchor="nw", image=sample)

        # name tag that floats above the pet
        self.tag = tk.Toplevel(self.root)
        self.tag.overrideredirect(True)
        self.tag.attributes("-topmost", True)
        self.tag_label = tk.Label(self.tag, text=self.name, bg="#fffbe8", fg="#3a2a1a",
                                  font=("Segoe UI", 10, "bold"), padx=6, pady=1,
                                  relief="solid", bd=1)
        self.tag_label.pack()
        self.tag.withdraw()
        self.tag_timer = 0

        left, top, right, bottom = app.work_area
        self.x = random.randint(left, max(left, right - self.w))
        self.y = top - self.h            # start just above the screen and drop in
        self.vy = 0.0
        self.dir = random.choice(["left", "right"])
        self.mood = "fall"
        self.mood_ticks = 0
        self.anim_tick = 0
        self.frame_idx = 0
        self.drag_offset = None
        self.drag_moved = False

        self.canvas.bind("<ButtonPress-1>", self.on_press)
        self.canvas.bind("<B1-Motion>", self.on_drag)
        self.canvas.bind("<ButtonRelease-1>", self.on_release)
        self.canvas.bind("<Button-3>", self.on_menu)
        self.canvas.bind("<Enter>", lambda e: self.show_tag(40))
        self.show_tag(80)
        self.place()

    # ------------------------------------------------------------ helpers
    @property
    def name(self):
        return self.data.get("name") or "Pup"

    def load_frames(self):
        folder = COATS.get(self.data.get("coat"), "lab_chocolate")
        self.frames.clear()
        for anim, count in (("walk", 4), ("sit", 2), ("sleep", 2)):
            for i in range(count):
                for d in ("right", "left"):
                    img = tk.PhotoImage(file=settings.asset_path(folder, f"{anim}_{i}_{d}.png"))
                    self.frames[(anim, i, d)] = img.zoom(SCALE)

    def floor(self):
        return self.app.work_area[3] - self.h

    def place(self):
        self.win.geometry(f"{self.w}x{self.h}+{int(self.x)}+{int(self.y)}")
        if self.tag_timer > 0:
            self.tag.update_idletasks()
            tw = self.tag.winfo_reqwidth()
            th = self.tag.winfo_reqheight()
            self.tag.geometry(f"+{int(self.x + self.w / 2 - tw / 2)}+{int(self.y - th - 2)}")

    def show_tag(self, ticks):
        self.tag_label.config(text=self.name)
        self.tag_timer = max(self.tag_timer, ticks)
        self.tag.deiconify()
        self.tag.attributes("-topmost", True)

    def set_image(self, anim, idx):
        self.canvas.itemconfig(self.sprite, image=self.frames[(anim, idx, self.dir)])

    # ------------------------------------------------------------ brain
    def pick_mood(self):
        moods = LAB_MOODS
        if self.mood == "sleep":          # after a nap, a lab wants to move!
            moods = [m for m in moods if m[0] != "sleep"]
        total = sum(m[1] for m in moods)
        r = random.uniform(0, total)
        for name, weight, lo, hi in moods:
            r -= weight
            if r <= 0:
                break
        self.set_mood(name, random.uniform(lo, hi))

    def set_mood(self, name, seconds):
        self.mood = name
        self.mood_ticks = int(seconds * 1000 / TICK_MS)
        self.anim_tick = 0
        self.frame_idx = 0
        if name in ("walk", "run") and random.random() < 0.4:
            self.dir = "left" if self.dir == "right" else "right"

    def tick(self):
        left, top, right, bottom = self.app.work_area
        self.anim_tick += 1

        if self.mood == "drag":
            self.set_image("walk", 1)
        elif self.mood == "fall":
            self.vy += GRAVITY
            self.y += self.vy
            self.set_image("walk", 1)
            if self.y >= self.floor():
                self.y = self.floor()
                self.vy = 0
                self.set_mood("sit", 1.5)
        else:
            self.y = self.floor()
            self.mood_ticks -= 1
            if self.mood_ticks <= 0:
                self.pick_mood()

            if self.mood in ("walk", "run"):
                speed = 2 if self.mood == "walk" else 7
                every = 3 if self.mood == "walk" else 1
                self.x += speed if self.dir == "right" else -speed
                if self.x <= left:
                    self.x, self.dir = left, "right"
                elif self.x >= right - self.w:
                    self.x, self.dir = right - self.w, "left"
                if self.anim_tick % every == 0:
                    self.frame_idx = (self.frame_idx + 1) % 4
                self.set_image("walk", self.frame_idx)
            elif self.mood == "sit":
                blink = (self.anim_tick % 60) in (0, 1, 2)
                self.set_image("sit", 1 if blink else 0)
            elif self.mood == "sleep":
                self.set_image("sleep", (self.anim_tick // 16) % 2)

        if self.tag_timer > 0:
            self.tag_timer -= 1
            if self.tag_timer == 0:
                self.tag.withdraw()
        if self.anim_tick % 40 == 0:          # make sure we stay on top
            self.win.attributes("-topmost", True)
        self.place()

    # ------------------------------------------------------------ mouse
    def on_press(self, e):
        self.drag_offset = (e.x_root - self.x, e.y_root - self.y)
        self.drag_moved = False

    def on_drag(self, e):
        if self.drag_offset is None:
            return
        nx = e.x_root - self.drag_offset[0]
        ny = e.y_root - self.drag_offset[1]
        if abs(nx - self.x) + abs(ny - self.y) > 2:
            self.drag_moved = True
        if self.drag_moved:
            self.mood = "drag"
            self.x, self.y = nx, ny
            self.show_tag(20)
            self.place()

    def on_release(self, e):
        self.drag_offset = None
        if self.drag_moved:
            self.mood, self.vy = "fall", 0.0     # let go -> drop to the floor
        else:
            self.show_tag(60)                    # a click says hi
            if self.mood == "sleep":
                self.set_mood("sit", 2)          # woken up!
            elif self.mood != "fall":
                self.mood, self.vy = "fall", -9.0  # happy little hop

    def on_menu(self, e):
        m = tk.Menu(self.root, tearoff=0)
        m.add_command(label=f"{self.name}  🐾", state="disabled")
        m.add_separator()
        m.add_command(label="Rename…", command=self.rename)
        coat = tk.Menu(m, tearoff=0)
        coat.add_command(label="Black", command=lambda: self.change_coat("black"))
        coat.add_command(label="Chocolate", command=lambda: self.change_coat("chocolate"))
        m.add_cascade(label="Coat colour", menu=coat)
        m.add_command(label="Take a nap", command=lambda: self.set_mood("sleep", 15))
        m.add_command(label="Zoomies!", command=lambda: self.set_mood("run", 4))
        m.add_separator()
        m.add_command(label="Quit Desktop Pets", command=self.app.quit)
        try:
            m.tk_popup(e.x_root, e.y_root)
        finally:
            m.grab_release()

    def rename(self):
        self.app.ask_name(self.name, self._set_name)

    def _set_name(self, new):
        self.data["name"] = new
        self.app.save()
        self.show_tag(80)

    def change_coat(self, coat):
        self.data["coat"] = coat
        self.load_frames()
        self.app.save()

    def destroy(self):
        self.tag.destroy()
        self.win.destroy()
