# Tests

End-to-end tests that drive the real app (`index.html`, built from `src/`) in Chromium with Playwright.
Each test starts a small local web server on its own port, opens the app, does what a user would do and prints one line per check:
`OK  …` or `FAIL …`, and at the end `ERRORES: ninguno` (or the page errors seen).

## Running
```sh
python3 tools/build.py          # the tests use the built index.html
./tests/run.sh                  # all of them (a few minutes)
./tests/run.sh shows-across-devices send-show-google   # some
```
Needs Node.js and Playwright with Chromium (`require('playwright')`). The audio files used by the tests are generated
by `tests/fixtures/make.js` the first time (`run.sh` does it). Screenshots and downloads go to `tests/out/` (ignored by git).

## Google Drive without Google
`lib/gmock.js` is a small in-memory imitation of the Drive REST API (files, folders, `appProperties`, uploads, copies, permissions)
plus stand-ins for Google's sign-in and picker scripts. Tests that need Drive call `route(context)` and work offline.
`route` also makes Jinglera's server (`api.jinglera.com`) unreachable, so every other test checks the behaviour without it.
It is not Google: it does not check permissions or quotas, and its multipart parser mangles non-ASCII names in uploads
(`Cuñas` arrives as `CuÃ±as`) — that is the mock, not the app. Things only a real account can show (the real picker, sign-in windows,
emails) must still be tried by hand on jinglera.com.

## What each test covers
| Test | Covers |
| --- | --- |
| `local-and-folder` | local mode and a disk folder: Fonoteca, duplicates, shows, sharing/import, backup .zip, drag and drop |
| `drive-basics` | Drive layout (Jinglera/Fonoteca, Shows, jinglera.json), two devices, copies, delete + undo |
| `drive-join-devices` | a device with its own content meets a Drive with another's: ask, «Juntar los dos» |
| `drive-picker-entry-points` | the Drive picker from every «add» entry point, folders and multi-select |
| `shows-across-devices` | shows merged one by one between devices, Shows folder, recovering from an older jinglera.json |
| `conflicts-no-false-copies` | no false copies: jingle/general settings on one side and a panel change on the other, a show changed on both sides joined panel by panel and tile by tile (clashing tile to the first free place), adding audio to the same panel from two devices, the same file added on both (one audio, one file), the notice naming the open show, a failed save after a sync, a change wins over a deletion, master volume, no notice when another device saved nothing new |
| `conflicts-status-versions` | same show changed on two devices in a way that cannot be joined (full panel: newest kept + copy), status texts, version history |
| `older-version-guard` | an older Jinglera never saves over what a newer one saved, and offers «Actualizar» instead of forcing it |
| `offline-reconnect` | losing and getting back the network |
| `google-popup-blocked` | Google's window blocked by the browser, the «Continuar» tap |
| `server-session` | persistent sign-in through api.jinglera.com (server unreachable a moment → «Sin conexión», no «Conectar», back on its own; sign-out ends only this device; «Cerrar sesión en todos los dispositivos» with and without the server, and when Google does not confirm; reason of an ended session): code popup with `drive.file` alone, quiet renewal at expiry and on opening, 401 → «Conectar», server failing after the popup → «Continuar» → token popup, server down → token popup with no extra step, sign-out → `DELETE /me`, no flood of calls |
| `google-drive-permission` | a Google session without the Drive permission; only `drive.file` is requested; email from Drive |
| `send-show-google` | «Enviar este show…» to a Google account without the server: Google's email, receiving through the link and the picker |
| `send-show-inbox` | to a Google account with the saved session: dot on the show menu, «Shows recibidos» (Abrir, Rechazar, Bloquear, earlier and expired ones), the email's link without the picker, chosen expiry |
| `send-show-link` | send a show with a link (no Google needed to receive): copy, share menu, download and open, expired link, daily limit, server down, no saved session |
| `site-cloudflare` | the website as Cloudflare serves it (`site/`, run locally with Wrangler; needs `cd server && npm ci`; `SITE_URL=…` checks a real address): same addresses as GitHub Pages, nothing private published, security headers, the app starts, its service worker installs and it opens offline, no CSP blocks |
| `storage-sheet` | the status chip's window «Almacenamiento y sesión» (no «Añadir», no download), not in the logo menu, the full copy (.zip) from the Fonoteca ; 0.62.1: on a phone its buttons wrap into rows |
| `settings-and-sharing` | Settings structure (five sections, no repeated groups) and search, sharing a show as a file, Android «Share → Jinglera» |
| `show-name-menus-library` | show name in the top bar, Shows window, recent shows in the logo menu (as many as fit, the rest in «Recientes ›»), empty tile → Fonoteca |
| `show-save-as` | «Guardar como…» of a show: name asked, copy opened on the same panel, original untouched, repeated name, undo |
| `logo-menu-check-updates` | show menu (the open show first, then the others) and ⋮ menu, «Comprobar actualizaciones» (offers a new version, installs it only on «Actualizar») |
| `update-notices` | updates are optional: notice while the app is open, nothing installed on closing and opening or in the background, «Actualizar» opens the new version and drops the old copy, «se ha actualizado» |
| `site-unreachable` | jinglera.com unreachable (no answer, or a filter's block page): the app opens from its copy, «Comprobar actualizaciones» says it cannot connect, a new version downloaded with block pages for images is not kept, a copy is never deleted to «repair» it while the site is blocked |
| `back-button` | the back button (phone and computer): closes the menu, Settings, only the window on top of a menu, the Fonoteca, the marks and then edit mode; with nothing open it warns first and leaves the second time |
| `update-stale-copy` | a stale page from the CDN during an update: the new version is still installed; a device stuck on an old page repairs itself |
| `install-and-recents` | «Instalar» only when possible, its first tap, recent shows shared through the account |
| `keys-fullscreen-rightclick` | F1–F12, full screen never turns on by itself, «your audio is yours» notice, right click |
| `old-names-compat` | links, .zip files and device settings from before 0.35 (Spanish names) still work |
| `library-duplicates` | the same file never enters the Fonoteca twice, «Quitar los repetidos», delete and «+ Nuevo panel» on each audio |
| `library-folders` | a dropped folder tree becomes Fonoteca folders, the folder selector (subfolders included), «Carpeta…» → new folder, rename / remove a folder, orders by recently added / recently played / size, the .zip with real folders |
| `library-auto-dedupe` | repeated audio removed on its own (setting on by default): only identical content, not while something sounds, tiles of other shows move to the audio that stays, «Deshacer» brings them back and they are kept, «Ver los repetidos», setting off |
| `library-bulk` | several marked Fonoteca audios dragged at once to a tile (free slots from there), a panel name (no repeats), «+» (new panel), one undo; an unmarked row drags alone; «Categoría…» for the marked ones |
| `library-category-resize` | widening the Fonoteca from its edge (kept per device, capped, double click resets; no handle on a phone held upright), long names on two lines with the whole name on hover, a category chosen by hand from the colour strip and from the jingle's options (colour, filter, undo, disabled category, saved) |
| `library-dock` | the Fonoteca as a side panel (computer and phone): dragging audio onto empty/full tiles and panel names, list by panel, ▶ of an audio that is slow to load never starts later on its own |
| `no-duplicate-audio` | audio of a received show already in the Fonoteca is reused |
| `color-categories` | automatic colour categories: editing in the list, conditions, old formats converted |
| `audio-back-from-background` | back from another app (iPhone): an interrupted context or one with its clock stopped is replaced on the first touch and the jingle sounds; a healthy one, and what plays, are kept |
| `audio-formats` | MP2, MP2 inside a broadcast WAV, MPEG-2 low rates, AIFF and ADPCM decoded by Jinglera; ordinary WAV still by the browser; playing, MP3 conversion, unplayable files |
| `color-categories-drag` | creating, deleting and dragging categories (mouse and touch) |
| `edit-bar` | 0.55: edit bar on one line in place of the top bar (overflow ⋮ on phones), tick boxes, «Fijar» only in the bar, tiles and Fonoteca audios dropped on «+» make a new panel (one undo), phone top bar and ⋮ undo, Bucle/Al unísono by the time bar |
| `bars-edit` | 0.61: edit mode → «Barras»: drag icons (mouse and finger) within/between bars, to the tray and onto ⋮; taps do not act; PARAR works; layout kept after reload and per size; ⋮ offers what is out; no top-bar overflow; «Restaurar las barras»; 0.61.1: same buttons upright and sideways, «Listo» on the right, the pencil ends both modes; 0.62: side bars on a big screen (drop places, a bar is born and goes) |
| `phone-landscape` | 0.56: phone held sideways: side bars (contents and order, PARAR bottom right), one bottom row, show/panel/⋮ menus and volume window from there, edit bar between the side bars, turning upright and back, computer unaffected; 0.56.1: a second tap on ⋮ or the speaker closes its menu or volume window; 0.59.2: compact Fonoteca footer |
| `menus-tablet` | one menu per thing: panel name → panel menu (tap and right click, no show items), show name → show menu (in the phone's top bar since 0.55; the open panel's tab opens the panel menu), ⋮ → settings; tablet held upright keeps room for the panel tabs |
| `ui-polish` | a playing tile's text keeps its contrast (halo, little brightening), the phone volume window (slider, mute, Back closes it), mute on a computer does not move the speaker, the «playing» dot does not move the tabs, edit mode beats (all tiles, not while dragging, not with reduced motion) |
| `start-point-pause` | «Empezar siempre en» while paused (sets/unsets the audio's start point, undo, saved), time bar counted from «Empezar en» |
| `drag-to-panel-tab` | dragging a tile onto a panel's name in the bottom bar, resting there to open it, undo (mouse and touch) |
| `edit-mode` | normal mode (holding does nothing, right click: tile options, panel menu on a tab and the board), edit mode (bar, handles, no sound, tap marks, «Mover a…» and undo, holding still opens options, drag moves at once, «Listo», not remembered, «Fijar» from the bar, dragging one marked tile moves all of them, one undo), mute button (beats, back to sound), logo menu without Fonoteca and with icons, Fonoteca/Añadir icons by the logo or at the bottom on a phone, «Shows › Eliminar este show…» (mouse and touch) |
| `waveform-trim` | waveform in the tile options: cursor, ▶ from here, marking/dragging start and end, ← →, zoom (the scroll bar always visible, greyed out without zoom; no button moves), undo, phone width |

When you change behaviour on purpose, update the test that checks it; when you add a feature, add a test for it.
