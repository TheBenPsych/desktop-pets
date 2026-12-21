# Desktop Pets

Three furry 3D pets that live on your Windows desktop: a Labrador (black or chocolate), a Tabby and an orange American Shorthair. They walk around, climb onto your windows, nap, chase your mouse and play with toys.

![The three pets](docs/pets.jpg)

## Install it (no coding needed)

1. Open the [latest release](../../releases/latest).
2. Under **Assets**, click **DesktopPets-Setup.exe**.
3. Double-click the downloaded file. If Windows says "Windows protected your PC", click **More info**, then **Run anyway**. Windows shows this for apps without a paid signing certificate.
4. Name your pets and click **Let them out**.

## Things you can do

| Do this | What happens |
| --- | --- |
| Click a pet, or rub the mouse over it | You stroke it |
| Drag a pet | Pick it up, then drop or throw it |
| Right-click a pet | Feed it, toss a toy, send it to nap, open settings |
| Drag a toy and let go | Throw it |
| Right-click a toy | Put it away |
| Click the icon near the clock | Change names, coats, size and settings |

To remove the app, use Windows **Settings > Apps**.

## How it is built

- `app/src/engine`: the 3D pets. `species.js` is their anatomy and coats, `sculpt.js` turns that into skin, `materials.js` draws fur and eyes, `poses.js` and `pet.js` animate them, `toys.js` makes toys.
- `app/src/desktop`: the see-through desktop layer. `world.js` holds gravity, window tops and what the pets decide to do.
- `app/src/home`: the naming and settings screen.
- `app/src/main`: the Electron app. It reads window positions so pets can sit on them, never window titles or contents.
- `app/src/preview`: the browser preview.
- To run it from code: `cd app`, `npm install`, `npm start`.
- GitHub Actions builds, installs and tests the app on Windows. A new version number in `app/package.json` publishes a release.
