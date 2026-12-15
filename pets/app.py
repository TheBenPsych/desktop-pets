"""The Desktop Pets app: starts up, asks for names the first time, runs the pets."""
import ctypes
import os
import sys
import time
import tkinter as tk
import traceback
from tkinter import messagebox

from . import settings
from .pet import Pet, TICK_MS, COATS

BG = "#fff7ea"
INK = "#3a2a1a"
ACCENT = "#d9663b"


def make_dpi_aware():
    """Stops Windows from blurring the pixel art on high-resolution screens."""
    try:
        ctypes.windll.shcore.SetProcessDpiAwareness(1)
    except Exception:
        try:
            ctypes.windll.user32.SetProcessDPIAware()
        except Exception:
            pass


def already_running():
    """True if another copy of Desktop Pets is open (so you don't get two dogs)."""
    try:
        ctypes.windll.kernel32.CreateMutexW(None, False, "DesktopPets_SingleInstance")
        return ctypes.windll.kernel32.GetLastError() == 183
    except Exception:
        return False


class App:
    def __init__(self, selftest=False):
        self.selftest = selftest
        self.root = tk.Tk()
        self.root.withdraw()
        self.root.title("Desktop Pets")
        self.root.report_callback_exception = self.log_error
        self.data = settings.load()
        self.pets = []
        self.work_area = self.get_work_area()
        self.last_area_check = time.time()

    # ------------------------------------------------------------ screen
    def get_work_area(self):
        """The part of the screen above the taskbar: (left, top, right, bottom)."""
        try:
            class RECT(ctypes.Structure):
                _fields_ = [("l", ctypes.c_long), ("t", ctypes.c_long),
                            ("r", ctypes.c_long), ("b", ctypes.c_long)]
            r = RECT()
            ctypes.windll.user32.SystemParametersInfoW(0x30, 0, ctypes.byref(r), 0)
            return (r.l, r.t, r.r, r.b)
        except Exception:
            return (0, 0, self.root.winfo_screenwidth(), self.root.winfo_screenheight())

    # ------------------------------------------------------------ running
    def run(self):
        if self.selftest:
            if not self.data["pets"]:
                self.data["pets"] = [{"kind": "lab", "coat": "black", "name": "Biscuit"},
                                     {"kind": "lab", "coat": "chocolate", "name": "Cocoa"}]
            self.start_pets()
            self.show_setup(demo=True)
            self.root.after(6000, self.quit)
        elif self.data["pets"]:
            self.start_pets()
        else:
            self.show_setup()
        self.root.mainloop()

    def start_pets(self):
        for pdata in self.data["pets"]:
            self.pets.append(Pet(self, pdata))
        self.root.after(TICK_MS, self.loop)

    def loop(self):
        if time.time() - self.last_area_check > 5:      # taskbar moved? screen changed?
            self.work_area = self.get_work_area()
            self.last_area_check = time.time()
        for p in self.pets:
            p.tick()
        self.root.after(TICK_MS, self.loop)

    def save(self):
        if not self.selftest:
            settings.save(self.data)

    def quit(self):
        for p in self.pets:
            p.destroy()
        self.root.destroy()

    def log_error(self, exc, val, tb):
        text = "".join(traceback.format_exception(exc, val, tb))
        try:
            with open(os.path.join(settings.settings_dir(), "error.log"), "a", encoding="utf-8") as f:
                f.write(time.strftime("%Y-%m-%d %H:%M:%S\n") + text + "\n")
        except OSError:
            pass
        if self.selftest:
            print(text, file=sys.stderr)
            os._exit(1)

    # ------------------------------------------------------------ first-time setup
    def show_setup(self, demo=False):
        win = tk.Toplevel(self.root)
        win.title("Desktop Pets - Meet your dog!")
        win.configure(bg=BG, padx=24, pady=18)
        win.resizable(False, False)
        win.attributes("-topmost", True)

        tk.Label(win, text="Meet your new desktop dog!", bg=BG, fg=INK,
                 font=("Segoe UI", 16, "bold")).pack()
        tk.Label(win, text="Your Labrador will wander along the bottom of your screen.",
                 bg=BG, fg=INK, font=("Segoe UI", 10)).pack(pady=(2, 12))

        tk.Label(win, text="1. Pick a coat colour", bg=BG, fg=INK,
                 font=("Segoe UI", 11, "bold")).pack(anchor="w")
        coat_var = tk.StringVar(value="chocolate")
        row = tk.Frame(win, bg=BG)
        row.pack(pady=(4, 12))
        win._imgs = []
        for coat in ("black", "chocolate"):
            img = tk.PhotoImage(file=settings.asset_path(COATS[coat], "sit_0_right.png")).zoom(4)
            win._imgs.append(img)
            tk.Radiobutton(row, image=img, text=coat.capitalize(), compound="top",
                           variable=coat_var, value=coat, indicatoron=False,
                           bg=BG, selectcolor="#ffd9b8", activebackground="#ffe9d6",
                           fg=INK, font=("Segoe UI", 10, "bold"), bd=2,
                           relief="flat", offrelief="flat", padx=10, pady=6,
                           cursor="hand2").pack(side="left", padx=8)

        tk.Label(win, text="2. Give your dog a name", bg=BG, fg=INK,
                 font=("Segoe UI", 11, "bold")).pack(anchor="w")
        name_var = tk.StringVar(value="Biscuit" if demo else "")
        entry = tk.Entry(win, textvariable=name_var, font=("Segoe UI", 12), width=24,
                         justify="center")
        entry.pack(pady=(4, 14), ipady=3)
        entry.focus_set()

        def go(event=None):
            name = name_var.get().strip()[:24]
            if not name:
                entry.focus_set()
                return
            if demo:
                return
            self.data["pets"] = [{"kind": "lab", "coat": coat_var.get(), "name": name}]
            self.save()
            win.destroy()
            self.start_pets()

        btn = tk.Button(win, text="Let's go!  🐾", command=go, bg=ACCENT, fg="white",
                        activebackground="#c4552c", activeforeground="white",
                        font=("Segoe UI", 12, "bold"), relief="flat", padx=18, pady=4,
                        cursor="hand2")
        btn.pack()
        tk.Label(win, text="Tip: right-click your dog for options (rename, colour, quit).",
                 bg=BG, fg="#8a7660", font=("Segoe UI", 9)).pack(pady=(10, 0))
        entry.bind("<Return>", go)
        win.protocol("WM_DELETE_WINDOW", self.quit)
        self.center(win)

    def ask_name(self, current, callback):
        win = tk.Toplevel(self.root)
        win.title("Rename")
        win.configure(bg=BG, padx=20, pady=14)
        win.resizable(False, False)
        win.attributes("-topmost", True)
        tk.Label(win, text="New name:", bg=BG, fg=INK,
                 font=("Segoe UI", 11, "bold")).pack(anchor="w")
        var = tk.StringVar(value=current)
        e = tk.Entry(win, textvariable=var, font=("Segoe UI", 12), width=22, justify="center")
        e.pack(pady=6, ipady=2)
        e.select_range(0, "end")
        e.focus_force()

        def ok(event=None):
            name = var.get().strip()[:24]
            if name:
                callback(name)
            win.destroy()

        tk.Button(win, text="Save", command=ok, bg=ACCENT, fg="white", relief="flat",
                  font=("Segoe UI", 11, "bold"), padx=14).pack()
        e.bind("<Return>", ok)
        e.bind("<Escape>", lambda ev: win.destroy())
        self.center(win)

    def center(self, win):
        win.update_idletasks()
        l, t, r, b = self.work_area
        w, h = win.winfo_reqwidth(), win.winfo_reqheight()
        win.geometry(f"+{(l + r - w) // 2}+{(t + b - h) // 3}")
        win.lift()
        win.focus_force()


def main():
    selftest = "--selftest" in sys.argv
    make_dpi_aware()
    if not selftest and already_running():
        r = tk.Tk()
        r.withdraw()
        messagebox.showinfo("Desktop Pets", "Desktop Pets is already running!\n\n"
                            "Right-click a pet and choose 'Quit Desktop Pets' to close it.")
        return
    App(selftest=selftest).run()
