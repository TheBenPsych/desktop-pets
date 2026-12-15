"""Saves and loads your pets (their names and looks) to a small file.

On Windows the file lives at  %APPDATA%\\DesktopPets\\settings.json
so your pets remember their names the next time you start the app.
"""
import json
import os
import sys


def settings_dir():
    base = os.environ.get("APPDATA") or os.path.expanduser("~/.config")
    path = os.path.join(base, "DesktopPets")
    os.makedirs(path, exist_ok=True)
    return path


def settings_file():
    return os.path.join(settings_dir(), "settings.json")


def load():
    try:
        with open(settings_file(), "r", encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict) and isinstance(data.get("pets"), list):
            return data
    except (OSError, ValueError):
        pass
    return {"pets": []}


def save(data):
    tmp = settings_file() + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
    os.replace(tmp, settings_file())


def asset_path(*parts):
    """Finds the art files, both when run as a script and inside the .exe."""
    base = getattr(sys, "_MEIPASS", os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    return os.path.join(base, "pets", "assets", *parts)
