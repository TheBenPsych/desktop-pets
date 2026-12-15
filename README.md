# 🐾 Desktop Pets

Little pixel-art pets that live on your Windows desktop. They walk along the
bottom of your screen, take naps, get the zoomies, and you can pick them up.

![Sprites](docs/sprite_preview.png)

## How to run it (no coding needed)

1. Go to the **[Releases page](../../releases/latest)** of this project.
2. Under **Assets**, click **DesktopPets.exe** to download it.
3. Open your **Downloads** folder and double-click **DesktopPets.exe**.
4. If Windows shows a blue box saying *"Windows protected your PC"*, click
   **More info**, then **Run anyway**. (This happens because the app is new and
   not "signed" by a big company. It's safe: it's built straight from this code.)
5. Pick a coat colour, type a name, click **Let's go!**

### Things you can do
| Action | What happens |
| --- | --- |
| **Click** your dog | Says hi with a little hop (wakes it up if napping) |
| **Click and drag** | Pick your dog up and drop it anywhere |
| **Hover** | Shows its name tag |
| **Right-click** | Menu: rename, change coat colour, nap, zoomies, quit |

Your pet's name and colour are saved in `%APPDATA%\DesktopPets\settings.json`.
If something goes wrong, an `error.log` appears in that same folder.

## The plan

- [x] **Stage 1:** one Labrador walking on screen + naming it
- [ ] **Stage 2:** both cats (Tabby + orange American Shorthair), moods (nap / walk / play)
- [ ] **Stage 3:** chase the mouse cursor, sit and nap on top of windows
- [ ] **Stage 4:** petting, feeding, throwing toys (bones, chew toys, catnip toys)
- [ ] **Stage 5:** easy installer, start with Windows, polish

## For developers

- `desktop_pets.py` starts the app (Python 3.12 + tkinter, no other libraries).
- `pets/pet.py` is one pet's brain and movement; `pets/app.py` is the app and setup window.
- `tools/make_sprites.py` draws all the pixel art (needs Pillow) into `pets/assets/`.
- GitHub Actions builds `DesktopPets.exe` on Windows for every push, and publishes a
  Release whenever the number in `VERSION` changes.
