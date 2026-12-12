# Jinglera — architecture

How the app is built, why it is built that way, and what is planned. Read this before changing anything;
keep it current when you change something (decisions and reasons, not a changelog — git history is the changelog).

## 1. Product in one paragraph
Jinglera is a jingle cart wall for radio presenters and DJs: panels of pads that play the moment you touch them.
A **show** is one cart wall (a programme, a DJ set): its **panels** hold **tiles** (pads), and each tile points to an **audio**
of the **Fonoteca** (the library shared by every show). Users keep everything in their own Google Drive, in a folder of their
computer, or only in the browser. There is no Jinglera server today: the app runs entirely in the browser.

### Glossary (UI word → code word)
| UI (Spanish) | Code | Meaning |
| --- | --- | --- |
| Fonoteca | `S.audios`, library | every audio, shared by all shows |
| show | `S.shows[]` | one cart wall: `{id, name, updatedAt, openedAt, pages}` |
| panel | page (`p`, `pages`) | one grid of tiles inside a show |
| casilla | tile (`Tile`) | a pad: `{id, pos, audio, pinned}`; everything else is read from its audio |
| jingle / audio | audio (`a`) | file + how it sounds and looks (volume, trim, fades, loop, ducking, colour, hotkey…) |
| Almacenamiento y sesión (until 0.46 «Tus jingles») | storage / provider | where everything is saved (Drive, folder, browser) and the Google session; opened from the status chip and Settings → Datos |

## 2. Runtime pieces
- **One HTML page** (`index.html`, built by `tools/build.py` from `src/`): CSS, the app script, the MP3 encoder (lamejs) and the
  translations, all inline. No framework, no dependencies loaded at runtime except Google's scripts, and only for users who choose Drive.
- **Audio formats the browser does not decode** (`AudioCodecs`, `Codecs`, before the audio section): MPEG-1/2 Layer II (MP2,
  common in radio, alone or inside a broadcast WAV/BWF), AIFF/AIFC (Chrome, Edge and Firefox do not read them), WAV with IMA or
  Microsoft ADPCM, 64-bit float WAV and RF64/BW64. Our own code (no library, no WebAssembly, so the CSP stays as it is), run in
  a worker built from the function's source so a long file never freezes the board. `Codecs.decode` looks at the bytes first
  (`sniff`): ordinary files (MP3, PCM WAV, FLAC, AAC, Ogg…) still go to the browser's `decodeAudioData`; MP3 inside a WAV goes
  to the browser without the WAV wrapper. The original file is kept as it is (Drive, folder, .zip): it is decoded on every
  device that plays it. Checked against ffmpeg's decoders (MP2 within 1/32768, the rest bit-exact). Not covered: WMA, AC-3,
  ALAC, CAF; they show «formato … que Jinglera no puede reproducir». These formats cannot be streamed by a media element, so
  files over 5 minutes in them are decoded whole (more memory) instead of being streamed.
- **Service worker** (`sw.js`, generated): caches the app for offline use; a new `APP_VERSION` means a new cache and an update.
- **Manifest** (`manifest.webmanifest`): installable app, Android «Share → Jinglera» (`share_target`), «Open with» for `.zip` (`file_handlers`).
- **Legal pages** in 10 languages, generated from `tools/pages_content.py`. Licence model (2026-12-11): free for personal use, paid licence for
  professional use, contracted directly with the author (a signed licence contract per client); existing professional
  users have until 2027-01-31 (terms clauses 3–5, `LIC` in `pages_content.py`, Spanish only while translations are paused; the translations say the Spanish text prevails).
- **Cloudflare** (Workers static assets, `site/`) serves https://jinglera.com since 2026-12-09; pushing to `main` publishes (§9).
  GitHub Pages still builds every commit but no DNS points to it (kept for a quick way back; to be switched off).
- **Server** (`server/`, being built; the app does not use it yet): a Cloudflare Worker + D1 at `api.jinglera.com`,
  published by `.github/workflows/server.yml`. See §11 and `server/README.md`.

## 3. Map of the source (`src/`)
`tools/build.py` joins the source back into one page (`index.html`, no ES modules, nothing loaded at runtime):
`styles.css` → `<style id="jg-style">`; the files of `app/`, in the order listed in `APP` in `tools/build.py` →
`<script id="jg-script">`; `i18n.json` (the translations table) goes inside `app/i18n.js` between `/*I18N-START*/` and
`/*I18N-END*/`; `vendor/lame.min.js` → `<script id="jg-lame">`.
- **Why one page:** the app saves an offline copy of itself by reading those blocks back from its own page (`export`), so
  the ids must stay; and one file is what the service worker keeps for offline use.
- **Why plain joining and not ES modules:** the code was written as one script with one shared scope. Joining keeps it
  exactly as it runs today; modules would need every name imported and exported (a rewrite, with risk and no gain for users).
  So a file may use anything an earlier one defines (`"use strict"` at the top of `core.js` covers all). Functions are
  hoisted; a `const`/`let` must be defined before code that runs at load time uses it. A new file is added to `APP`
  (the build stops if `app/` and `APP` differ).
- **Why the split (December 2026):** the 1.2 MB single file (with a 500 KB translations line and a minified encoder) was
  hard to read, search and change without collisions. It was done in two steps, each checked byte by byte: the built
  `index.html` stayed identical to 0.59.1's (old single file: `src/Jinglera.artifact.html`, in git history). The files follow
  the old sections in their old order, so a few functions sit where they were first written (`goPage` at the end of
  `fonoteca.js`, `addSheet` in `boot.js`, the show and ⋮ menus in `shows.js`).

| File (`src/app/`) | What it does |
| --- | --- |
| `core.js` | constants, `DEFAULT_SETTINGS` (saved with the account) and `DEVICE_DEFAULTS` (`DEV`, this device, localStorage), utils |
| `drive.js` | `GD`: Google sign-in (Identity Services, 1-hour tokens, server session), Picker, `gfetch`; `GDriveProvider` |
| `i18n.js` | `tr()`, the DOM translator, the I18N table (filled from `src/i18n.json`) |
| `data.js` | `IDB` (audio blobs, local copy of the state, version history), the data model and `normalizeState` (validation and every migration of old formats), persistence: `touch()`, `persistLocal`, `saveRemote`, snapshots |
| `codecs.js` | audio formats the browser does not decode (MP2, AIFF, ADPCM, RF64…) |
| `audio.js` | `Audio_`: Web Audio mixer, voices, fades, ducking, streaming of long files, decode budget |
| `sync.js` | `LocalProvider`, `FolderProvider`; `syncNow`, `mergeStates` (show by show), `merge` (layout ↔ Fonoteca files); storage room |
| `actions.js` | editing actions, gap engine (moving tiles), undo/redo |
| `fonoteca.js` | Fonoteca sheet and dock (`dockFit`), duplicates |
| `export.js` | MP3 conversion (lamejs), offline copy of the app, backups and .zip |
| `bars.js` | `Bars`: the bars as data: which control goes in which slot of which bar for each size (wide, phone, low), `Bars.place()` puts them there, `Bars.off()` says what is in no bar (its action is in ⋮) |
| `ui.js` | dialogs and toasts, info icons, `UI`: the page shell (top and bottom bars and their slots, `renderChrome`), panel tabs, the board, resize handles, transport, `render()` |
| `input.js` | gestures (touch and mouse), file drop, keyboard (F1–F12), back button |
| `pwa.js` | free sound-effects pack, Ko-fi, install/update (PWA), fullscreen, in unison |
| `shows.js` | shows (open, save as, the show menu and the ⋮ menu `appMenu`), sending, links, inbox |
| `editor.js` | audio analysis (loudness, onset), waveform, tile editor |
| `status.js` | account, sync button, status chip, «Almacenamiento y sesión» |
| `menus.js` | long press, `popMenu`, volume popup, panel menu (`pageCtx`), edit mode (`setEditMode`, `EditSel`: the edit bar), page menu |
| `settings.js` | settings (sound, «Pantalla y paneles», controls, data, help), version history |
| `boot.js` | `connectSource`, `boot()` (update first, then storage, then welcome screens), «Añadir audios» (`addSheet`), start over |

Bars and menus (for the configurable bars): which button goes where is in `bars.js` (`Bars`), the bars' markup and slots in `ui.js` (`UI`), the edit bar in
`menus.js` (`EditSel`), the show and ⋮ menus in `shows.js`, their look in `styles.css`.

## 4. Data model (persisted — see «Rules» in CLAUDE.md)
`jinglera.json`, `version: 3`:
- `settings`: everything that travels with the account (sound, display, controls, `colorRules`…). Defaults in `DEFAULT_SETTINGS`.
- `audios`: the Fonoteca. Each audio: file (`file`, `size`, `driveId`, `blobKey`, `srcHash`), `folder` (0.66, a path), `addedAt` (0.66), `cat` (0.63), name, colour, volume, trim, fades, loop, mix, ducking, normalisation, hotkey.
- `shows`: `{id, name, updatedAt, openedAt, pages:[{id, name, rows, cols, tiles:[{id, pos, audio, pinned}]}]}`.
- `ignored`, `savedBy` (app version that saved it), `updatedAt`.

Per device only (`DEV`, localStorage): open show, recent shows, Google session hints, what this device last saw in the cloud
(`knownShows`, `knownAudios`, `knownAt`), install/update state.

Every format change goes through `normalizeState`, which validates types, lengths and ranges and converts older formats
(version 1/2 layouts, old colour-rule formats…). Never rename persisted names without a migration there.

## 5. Storage
Providers share one interface: `origin`, `scan`, `fetchFile`, `addFile`, `trashFile`, `writePanel`, `writeShows`, `stamp`.
- **Google Drive** (`drive.file` scope): a `Jinglera` folder with `Fonoteca/` (audio files), `Shows/` (one readable `.json`
  per show, for people to see or open by hand), `Shows enviados/` (shows sent to others) and `jinglera.json`. Folders are
  found by `appProperties` (`jinglera: root | fonoteca | shows | sent`), so renaming or moving them does not lose them.
  With `drive.file` the app only sees what it created or what the user picked in Google's picker.
- **Disk folder** (Chrome/Edge): the same layout on disk; deleted files go to `_papelera/`.
- **Browser only**: IndexedDB.

The device always keeps a local copy (audio blobs and state) so jingles play without a network and changes made offline are
uploaded later. The status chip says which situation applies: «Guardado en Google Drive», «Sin subir (sin conexión)», «En este navegador».

## 6. Sync between devices (why it is built this way)
- **Merged show by show, never the whole state** (`mergeStates`). Earlier versions kept the newest whole state, and a device
  that had not seen a show could erase it (it happened). Each show and each audio is merged on its own.
- **Three-way:** `DEV.knownShows/knownAudios/knownAt` remember what this device last saw in the cloud, to tell «created
  elsewhere» (add) from «deleted elsewhere» (drop, with a local snapshot) and to detect a real conflict.
- **Conflicts without questions:** the same show changed on two devices since they last synced keeps the newest and saves
  the other as «X (copia de …)». No dialog: the app is used live on air.
- **Content decides who changed, time decides who wins (0.42):** `DEV.knownSig` keeps a fingerprint of each show (name and
  panels), each audio (its settings) and the rest of the state (general settings) as the cloud had them at the last sync.
  A side whose content still matches its fingerprint did not change, so the other side's change is taken even if its clock
  is older; a copy is made only when both contents really changed and differ. Before, any change (a jingle's volume, a
  general setting) stamped the open show's `updatedAt`, so a real change on another device ended up as a false copy, very
  often after the 1-hour Google token expired (the device stops syncing for hours but keeps recording changes). A change also
  wins over a deletion made on the other device. The fingerprints are updated with what the cloud has right after reading it,
  even if the save that follows fails, and after a save with what was actually written. Device data from before 0.42
  (no fingerprints) falls back to the old time rule (`knownAt`) once. The app's master volume does not count as a change of the show.
- **A show changed on both devices is joined, not copied (0.44):** the device keeps the shows as the cloud had them at its
  last sync (`cloudBase` in IndexedDB, written by `markKnown`). With that base, `mergeShow` joins the two versions like a
  document edited by two people: panels by id, tiles by id; each field (name, rows, cols, a tile's place, audio, pinned) takes
  the side that changed it, the newest when both did; something new on one side is added, something deleted on one side
  goes unless the other changed it. Two tiles on the same place: the one already there, then the newest side's, keeps it and
  the other moves to the first free place. Panel order follows the side that reordered. Only when that is impossible (a full
  panel) or there is no base (first sync after updating) is the older version saved as «X (copia de …)». Why: people add
  audio to the same show from two devices at once and expect to see each other's tiles; copying the whole show hid the
  tiles of the losing side in the copy.
- **The same file added on two devices is joined (0.45, `joinTwins`):** two audios are the same when their `srcHash` (SHA-256
  of the original file: different files never share it in practice) and everything a tile shows and plays (`audioLook`) are
  equal and both files are uploaded and different. Every device keeps the smallest id, so two devices joining at once agree;
  the other's tiles move to it (a panel that already has it loses the extra tile) and its file goes to the Drive trash after
  the save. Copies made on purpose («Duplicar como audio independiente») have another name and share the file: never joined.
- **Files uploaded in the last 3 minutes are not adopted as unknown audio (0.45, `merge`):** they may belong to another device
  that has not saved its layout yet; adopting them made a second, nameless-settings audio for the same file.
- **Notices (0.45):** when a sync changes the show open here, a toast names it («“X” se ha actualizado con cambios de otro
  dispositivo»); the Google banner says that changes from other devices may be missing while the session is not active.
  A notice appears only when content here really changed (0.47): the 15-second check sees that `jinglera.json` has a new
  save, but that alone is not news (another device may have saved nothing new, e.g. after only opening a show), so the
  fingerprints (`stateSigs`) before and after the sync are compared and «Cambios traídos de …» shows only if they differ.
- **Save never overwrites blindly:** `saveRemote` checks the cloud's timestamp first; if another device saved, it merges first.
- **Polling:** every 15 s, on returning to the app and on changing panel (`softSync`).
- **Versions:** `jinglera.json` records `savedBy`; an older Jinglera that finds a newer one's save updates itself and saves nothing.
- `openedAt` travels with each show so recent shows follow the account; opening a show does not count as changing it.

## 7. Google integration
- Scopes: only `drive.file`. Google shows a checkbox per permission (granular consent) when an app asks for sign-in scopes
  (`openid`, `email`) together with a data scope, and people missed the Drive box; with a single data scope Google asks
  all-or-nothing. `include_granted_scopes:false`, because by default Google adds scopes granted before (older versions asked
  `openid email`) to the request and the checkboxes come back. The account email comes from Drive (`about?fields=user(emailAddress)`), not from `openid email`.
  The server (`server/`) follows the same rule: its code flow asks `drive.file` alone and it identifies people by Drive's
  `about.user` (`permissionId`, stable even if the email changes), not by an `id_token`.
- Sign-in (since 0.43): persistent through Jinglera's server (`SRV`, `GD.renewQuiet`). When `api.jinglera.com` is known to
  answer (`GET /health` while Google loads), «Conectar» opens Google's popup in *code* mode (`initCodeClient`, `drive.file`
  alone) and the code goes to `POST /auth/google`; the server keeps the refresh token and sets its session cookie, and the
  device remembers it (`DEV.srv`). From then on a new 1-hour token comes from `POST /auth/token` with no window: 5 minutes
  before expiry, at expiry or after a 401 (`onGoogleExpired`), and on opening the app with an expired token (`connectSource`).
  Only if that fails does the app show «Conectar».
- Fallback, so the app never depends on the server: if the server is not known to answer, the popup is today's token model
  (1-hour token, no refresh token in the browser). If the server fails after the code popup (down, over quota,
  `consent_required`), the code is spent and the tap no longer counts, so one «Continuar» tap opens the token popup.
  Google sends a refresh token only when it shows its consent screen, and skips the screen for an account that already
  allowed Jinglera (e.g. through the token popup): then the server, with no refresh token stored for that account, revokes
  the grant and answers `consent_required`; after one «Continuar» tap the code popup opens again, Google shows the screen
  and sends a refresh token (0.45.1; once per account, and the account's other devices reconnect once).
  A token popup clears `DEV.srv` only if it connected another account (email from Drive differs).
  Returning to the app, the network coming back and tapping «Conectar» ask the server even inside the waiting time after
  a failure (at most every 10 s): on Android the network often fails for a moment right after returning (0.45.2).
  «Almacenamiento y sesión» says «Sesión guardada en este dispositivo…» when `DEV.srv` is on. A 401 from the server (`no_session`, `reauth`) clears `DEV.srv`.
  Calls to the server: only on jinglera.com and localhost (CORS allows only jinglera.com), 10 s timeout, after a failure
  wait 1 min doubling to 1 h, never more than 60 an hour, a failed renewal is not retried for 2 minutes.
  «Cerrar sesión» ends this device's session only (`POST /auth/logout`) and does not revoke Google's grant: the grant
  is one per account, shared by every device and by the server's refresh token, so revoking it (up to 0.45.2, with
  `DELETE /me` and GIS `revoke`) disconnected all the other devices too. Withdrawing it for good is done in the Google
  account (myaccount.google.com/permissions).
  «Cerrar sesión en todos los dispositivos» (for a lost phone or a computer left signed in) withdraws that grant on
  purpose: Google's permission is the only thing every device shares, so withdrawing it stops at once the 1-hour tokens
  other devices hold, also those connected without the server. Two ways, so one of them always works: the server
  (`POST /auth/logout-all`: revoke with the refresh token, delete every session of the account) and the app itself (GIS
  `revoke` with its own token, which also works where `api.jinglera.com` is blocked). The server deletes all of an
  account's sessions whenever it finds the grant withdrawn (a refresh gives `invalid_grant`, or a new refresh token
  arrives while the stored one no longer works), so old sessions never come back when the user allows Jinglera again.
  What each device had already saved stays in its browser; only its access to Drive ends. A Google account left open in
  someone else's browser is Google's session, not Jinglera's: the dialog tells the user to close it in their Google account.
  While a saved session cannot reach the server (a computer waking up, a phone returning to the app), the app shows
  «Sin conexión con Google Drive», keeps trying (every 15 s check, server backoff) and shows «Conectar» only after
  3 minutes; tapping the status connects by hand. The 3 minutes count from when the token is really missing, not from a
  failed early renewal while it still worked. Waking from sleep (a 15 s tick that arrives more than a minute late: on
  Windows the window often stays «visible», so there is no return to the app to notice), returning to the app and the
  network coming back clear the waits of earlier failures and renew at once (0.50.2): a computer that wakes now and then
  without network while asleep piles up waits of up to an hour, which used to leave «Conectar» on screen after sleep.
  The server sends the session cookie again with its full 90 days on every renewal, as it already did for the session
  row: a session ends after 90 days unused, not 90 days after signing in. Every path that loses the token goes through `googleBanner`, which
  tries the server first. `DEV.srvEnd` {at, why} records when and why a saved session ended (reauth, no_session,
  another account, logout); «Almacenamiento y sesión» shows it (0.46).
  Blocked popups, a missing Drive permission and lost taps are handled as before (`popupHelp`, `needConsent`, the
  «Continuar» dialog); asking again for the Drive box always uses the token popup (the code client has no `prompt`).
- Picker: adding audio from Drive, opening files of the Shows folder, receiving a show (`setFileIds`).
  The Fonoteca search offers «Buscar en Google Drive»: the picker opens with the typed words (`DocsView.setQuery`), so the
  whole Drive can be searched with `drive.file` (the broader scope would need Google's audit). «Buscar en este dispositivo»
  opens the system file window (a web page cannot search the disk itself) with a hint to use its search box.
- The API key is only for the Picker; it is restricted to the Drive and Picker APIs (not to websites: the Picker rejects that).
- Sending a show to a person's Google account (0.58): the `.zip` goes to the sender's `Shows enviados` and is shared
  read-only with that account; Google's own notice email carries the sender's message and the link
  (`#receive=<id>&show=<name>&in=<inbox id>`; links sent before 0.35 use `#recibir=` and still work). Before 0.58 the sender's
  own mail app opened with the text written: one more step, dropped because Gmail turns the plain-text link into a link anyway.
  With the saved session the show also goes to the recipient's inbox on the server (`POST /inbox`). Their Jinglera checks it
  when it opens or the user comes back (at most every 10 minutes) and never interrupts (0.59; 0.58 opened a window per show):
  a new one puts a dot on the show menu (logo and show name, like the update dot) and on its line «Shows recibidos», with one
  small notice («Ver»). The window lists «Pendientes» (Abrir, Rechazar, Bloquear) and «Anteriores» (opened → «Ir al show»,
  rejected, blocked, expired). That history is device-only (`DEV.received`, kept 3 months after it ends): the server forgets
  a send when it ends on purpose, so an expired one is listed but cannot be opened. «Abrir», and the email's link opened with a saved session, download
  through the server (`GET /inbox/:id/file`) with no Google picker; then the item is dismissed. Without a saved session the
  link opens Google's picker on that file (required by `drive.file`), as before. Spam: only the sender's Google name is
  shown, 20 sends a day per account, items expire, «Bloquear» removes everything from that sender and the sender is not told.
- How long a send lasts (0.58): the sender picks 1 week, 1 month (default) or 3 months in «Enviar» (`DEV.shareDays`,
  device only); the server accepts only 7, 30 or 90 days (`days`), and anything else gets 30.
- Sending a show with a link (0.57, first option of «Enviar»): for WhatsApp, Telegram, mail… and recipients without Google.
  The `.zip` goes to `Shows enviados` as above; the server (`POST /links`) returns a random token and the app shows
  `https://jinglera.com/#link=<token>&show=<name>` with «Copiar el enlace» and «Compartir…» (the phone's own share menu,
  Web Share API). Opening it downloads the show at once (`GET /links/:token`, no session) and asks «Abrir el show».
  The server streams the file from the sender's Drive with the sender's saved session; the link lasts the chosen time and
  100 downloads, 20 links a day per account. Why a server link and not a Drive file shared with «anyone with the link»: the link expires and
  the file never becomes public in Drive. It needs the saved Google session (`DEV.srv`): without it, or with the server down
  or the day's limit used, the app says so and offers the `.zip` file instead. A daily `limit_*` 429 (other than tokens) does
  not mark the server as down. The `.zip` file stays as a smaller option below: it goes through the share menu only where
  `navigator.canShare` accepts `.zip` files; browsers that keep to MDN's usual list (images, audio, video, text, PDF), as
  Chrome on Android has done, only save it, which is why the file alone did not let people send a show by WhatsApp.

## 8. Updates and installation
- **Updates are optional (0.51):** a new version is downloaded in the background (the browser's own checks, every hour,
  on returning to the app) into its own copy, `jinglera-VERSION`, next to the copy in use. The app says so without
  interrupting: one notice with «Actualizar», a dot on the logo and «Actualizar a la versión nueva» at the top of its menu.
  Nothing changes until the user taps one of them: not at start-up, not when the app goes to the background, not when it
  is closed and opened again. «Comprobar actualizaciones» looks now and offers what it finds (it does not install it).
  Why: a release with a bug must not reach someone in the middle of a live show; they update when it suits them.
  How: the page writes the version it runs in the cache `jg-meta` (`current`) at every start; the service worker serves
  that copy whatever its own version, so a new worker can take over at once (`skipWaiting` in `install`) without changing
  the page. «Actualizar» writes the new version there and reloads. The new page deletes older copies; the worker's
  `activate` keeps its own copy and the one in use. A copy counts only once complete (`jg-complete` entry, written last).
  The service worker logic itself still changes with each release (it is small and only serves files).
  The one exception: another device saved with a newer Jinglera (`savedBy`). This device then saves nothing over it (an
  older version could drop fields the newer one wrote) and shows a banner with «Actualizar»; jingles keep sounding.
  Up to 0.50 the update was installed by itself at start-up and when the app went to the background with nothing playing.
- **Working without jinglera.com (0.51.1):** company filters (FortiGuard and the like) and ISP blocks of Cloudflare
  addresses can leave jinglera.com and api.jinglera.com unreachable for hours. Once a device has opened the app, it opens
  from the service worker's copy without asking the network first (no wait even when connections hang), and nothing at
  start-up waits for jinglera.com. Protections: the service worker rejects an install whose files come redirected or as
  HTML in place of an image/manifest (a filter's block page), and the page itself must be its own version, so a block
  page never replaces the copy; `repairMismatch` deletes a copy only after `siteReachable()` (sw.js really answered
  within 8 s); persistent storage is asked at start-up too (`askPersist`, silent in Chrome, Edge and Safari), so the
  browser does not evict the copy and the audio when the disk runs short. Google Drive is reached directly (Google's
  addresses, not Cloudflare's); without the server the app falls back to the 1-hour token (§7). What cannot be helped:
  a device that never opened the app, a reload that skips the service worker (Ctrl+Shift+R), and Safari's 7-day
  deletion of a site's data when it is not installed on the home screen. Installing the app is the strongest guarantee.
- GitHub's CDN keeps every address up to 10 minutes after a release and ignores `?query`, so in those minutes `index.html`
  can still be the previous version while `sw.js` is already the new one. `build.py` therefore also writes the page as
  `app-VERSION.html` (same content, so git stores it once; the previous one is deleted). The service worker installs that
  address, which the CDN has never served, and refuses to install if it is not its own version (the browser retries at the
  next check; «Comprobar actualizaciones» then says the download failed instead of «you have the latest»).
  If jinglera.com cannot be reached for the check (offline, or a company network that blocks or intercepts it), it says
  that too (0.35.4).
  Before 0.35.3 a stale copy could end up inside a new service worker's cache: the device stayed on the old page and
  «Comprobar actualizaciones» said it was up to date. The page now checks at start-up and in «Comprobar actualizaciones»
  that a cache with its own version exists; if not, it deletes the caches, unregisters the worker and loads again from the
  network (once every 10 minutes at most).
- Install is offered only when the browser allows it (or as steps in Safari/Firefox), never once installed.
- Apps installed from the old address (pabloradio.github.io/Jinglera) cannot update (the redirect breaks their service worker):
  they must be reinstalled from jinglera.com.

## 9. Building, publishing, testing
- `python3 tools/build.py` → `index.html` + `sw.js` (and the Content-Security-Policy). `python3 tools/build_pages.py` → legal pages.
- Release: bump `APP_VERSION`, build, `./tests/run.sh`, commit to `main`, push; GitHub Pages publishes in about a minute.
- **Cloudflare (website, moved from GitHub Pages on 2026-12-09):** `.github/workflows/web.yml` runs `tools/build_site.py` on every push to
  `main` and publishes `site/dist` as a Worker with static assets only (`site/wrangler.toml`; no script, so free and unlimited).
  Why Workers and not Cloudflare Pages: Pages redirects `/x.html` to `/x` and `/index.html` to `/` with no way to turn it off,
  which would touch the service worker's downloads; Workers with `html_handling = "none"` serves exactly the addresses GitHub
  Pages served (`_redirects` only maps `/` to `index.html`). Same tool, token and Actions flow as the server.
  Only the website is published (explicit list in `build_site.py`), not sources, tests or tools.
  `_headers` adds what GitHub could not send: the page's own CSP (copied from the `<meta>` tag, so they never differ) plus
  `frame-ancestors 'none'`, HSTS (starts at 5 minutes, raised once the move is proven; never «preload»), nosniff,
  Referrer-Policy, Permissions-Policy (microphone stays allowed: «Buscar salidas» needs it to show output names), and
  `sw.js` without cache, and `Cache-Control: no-transform` everywhere so Cloudflare does not inject its analytics beacon
  (the privacy policy says Jinglera uses no analytics). The Worker's routes are `jinglera.com` and `www.jinglera.com`; a
  Cloudflare Redirect Rule (dashboard) sends www to jinglera.com. It also answers at `jinglera-web.<account>.workers.dev`
  (Google sign-in does not work there: Google and the server only accept jinglera.com). After every publish, `web.yml`
  runs `tests/site-cloudflare.js` against https://jinglera.com; it also runs locally with Wrangler.
  Way back while GitHub Pages is still on: remove the two custom domains from the Worker and restore GitHub's A/AAAA records
  and the www CNAME.
- Tests: `tests/` (Playwright, simulated Drive). See `tests/README.md`. Real Google flows (sign-in windows, the real picker,
  emails) must still be tried by hand.

## 10. Decisions and their reasons
| Decision | Why |
| --- | --- |
| No server in the app so far | zero running cost, user data stays in the user's own Drive; the price is the hourly Google reconnect and the picker step when receiving |
| `drive.file` scope only | the broader Drive scopes are «restricted» by Google and need a paid yearly security audit |
| A new audio context on the first touch after coming back, when the old one does not run | on iPhone (Safari and Chrome, both WebKit), after switching apps, a call or the lock screen, the context can stay «interrupted»/«suspended» and ignore `resume()`, or say «running» with its clock stopped: nothing sounds and the time bars freeze. `Audio_.onShown` resumes quietly and checks that the clock moves; if not, `unlock()` builds a new context inside the next touch (only a touch may start sound). Decoded buffers are kept; voices left on the dead context are dropped; something sounding on a context that runs is never cut |
| Merge per show, conflicts kept as copies | never lose work, never interrupt a live show with a question |
| «Guardar como…» copies a show's panels and tiles, not its audios | a show is a layout over the shared Fonoteca; copying audios would duplicate files and settings. The copy opens at once on the same panel so the next edits go to it. Changing a jingle's own settings (volume, colour…) still affects every show that uses it, as before; «Ajustes propios para esta casilla» separates one tile |
| Fail safe on cost | any server must run on free plans that stop instead of charging (see CLAUDE.md) |
| Spanish UI texts as translation keys | one place to write texts; translations applied at runtime |
| English names in code, old names still read | the code is for any developer; users' files, links and device settings from before 0.35 (`copia.json`, `jinglera-copia`, `#recibir=`, `gFonoId`) keep working. The Drive tag `fonoteca` (`DRIVE_TAG.library`) stays as it is: it is stored in users' Drives |
| The same file is never added twice to the Fonoteca | people loaded the free effects (and their own files) several times and ended up with repeated audio. Every added file is fingerprinted (first 128 bits of SHA-256): if an audio already has that content it is reused (placed on the panel if the file was added to one). `srcHash` keeps the fingerprint of the file *as it was added*, so a WAV converted to MP3 is still recognised; for older audio the stored copy on the device is fingerprinted (only audio of the same size), or name + size if it is not on the device. «Quitar los repetidos» in the Fonoteca merges repeated audio left by older versions: the audio on most tiles stays, and a copy goes only if it is on no tile or looks and sounds the same (so «Duplicar como audio independiente» copies, with their own name or settings, are kept); tiles in every show move to the audio that stays and the copies' files go to the trash (undoable) |
| «Empezar siempre en» (shown while paused) writes the audio's `trimStart` | one start point per audio, the same «Empezar en» of the tile options, so no new persisted field; the time bar counts seconds of the file (from `trimStart`, not from 0) so the number matches «Empezar en» |
| Moving a tile to another panel: drop it on the panel's name in the bottom bar (resting there opens that panel), or at the board's edges | the bottom bar is where people already see their panels; while dragging, «Quitar del panel» sits at the top so it never covers the names (0.36.1) |
| Waveform in the tile options edits the same `trimStart`/`trimEnd` | no new data; peaks are computed from the decoded buffer only for the visible part when drawn (nothing stored); audios over 5 minutes stream instead of decoding, so they get no waveform (type the seconds); its preview is a separate source outside the board's voices (`Audio_.preview`) so it never stops or ducks what is on air |
| The Fonoteca is a side panel, not a sheet over the board | so audio can be dragged straight onto tiles while the board is visible. `openDock` puts it on the left and gives `#app` a left margin, so the board lays itself out again in the space left (a resize event). Window-width `@media` rules cannot see that space, so `dockFit` sets `body.app-mid` / `body.app-narrow` from the real width of `#app` (not a CSS container query: it would make `#app` the containing block of the `position:fixed` drag ghosts). The drag is done with pointer events (`libDrag`), not HTML5 drag and drop, because the latter does not work with touch in most mobile browsers. `render()` refreshes the open Fonoteca. On a phone held upright it is tight (about 58 % of the width for the list) |
| The Fonoteca can be widened by dragging its right edge (0.63) | long file names did not fit. The width is per device (`DEV.libW`, via the CSS variable `--dockw-user`, capped so the board keeps 320 px) because a phone and a computer have different room; not on narrow screens (under 700 px), where the board needs what is left. Double click resets it. Names take up to two lines and show whole on hover (`title`) |
| One category per audio, chosen by hand (0.63, `audio.cat`) | the owner wanted to mark jingles as «cortos», «bases», «acapellas»… so they take that colour. One category, not several: a tile shows one colour, and several would need a rule to pick it. It reuses the colour categories (`settings.colorRules`) instead of a second list: a category with no conditions is simply one you assign by hand. The hand-picked one wins over the conditions; choosing it clears the audio's own colour (otherwise nothing would change on screen). Older versions drop the field when they save (they only keep known keys) |
| The Fonoteca has no footer outside selection (0.63.1) | the owner found the long explanation and «Descargar copia» took room that is kept for the planned main feature (jingles made with AI). The help is behind ⓘ in the header; the copy (.zip) and «Efectos de sonido gratis…» are in the Fonoteca's ⋮; the free effects are also offered when the Fonoteca is empty (and in the welcome / «Añadir»). The drop zone went too: the whole panel takes dropped files and is outlined while dragging |
| Marked Fonoteca audios move together (0.64) | the owner saw no point in selecting without acting on the selection. Dragging any marked row (its ⠿, or the row with the mouse) carries all the marked ones (`libDrag(e, a, keys)` → `dropLibAudios`): on a tile they fill the free slots from there on (full tiles keep their audio: replacing several at once would be too easy to do by mistake), on a panel's name its free slots, on «+» a new panel; audio already in that panel is skipped; one undo step. An unmarked row drags only itself. The selection bar adds «Categoría…» (`setAudiosCat`) |
| Repeated audio is removed on its own (0.65, setting `autoDedupe`, on by default) | the owner asked whether the app could just remove copies it knows are the same. Automatic only when the content is certain: same `srcHash`, or both stored copies on this device with the same fingerprint (`findRepeated(true)`); same name and size alone is a guess and stays for the manual button, which now has «Ver los repetidos». It runs after each sync and 6 s after opening, never while anything sounds (a copy's tile could be on air: it retries in 20 s) nor with a window or menu open or while arranging. The notice offers «Deshacer»; undone copies are remembered on the device (`DEV.dupKeep`) and not removed on their own again |
| Fonoteca folders are a path on each audio, not Drive folders (0.66, `audio.folder`) | with the `drive.file` permission the app does not reliably see what the user moves in Drive, «En este navegador» has no folders, and two devices moving files at once would clash; a field on the audio syncs like any other setting. A folder exists while an audio is in it (no empty folders, no extra list to keep in step); the selector lists every path with subfolders indented, and a folder shows its subfolders' audio. The owner's two rules: a folder tree dropped or picked (`webkitRelativePath`, a drop's `fullPath` → `f._dir`; Drive picker folders too) becomes the same folders, and the backup .zip writes them as real directories under `Fonoteca/` (names made safe for Windows), so nothing is lost when unzipping. Files in Drive stay flat in `Fonoteca/` |
| New Fonoteca orders: size, recently added, recently played (0.66) | `addedAt` is stored with the audio (older audio has none and goes last). The last time an audio sounded is kept per device (`DEV.played`, saved 5 s after a play) so that playing a jingle never rewrites the saved file in Drive; it counts what sounded on this device only |
| ▶ in the Fonoteca goes through `Audio_.play` like a tile | an audio that is not decoded yet sounds only if it is ready within 0.9 s; otherwise a toast says it is ready to tap again. Until 0.41.2 it awaited the decode and then played, so a slow load (a big file, the decoder busy preloading the panel) started it seconds later on its own, cutting whatever was on air |
| «Almacenamiento y sesión» holds only where things are saved and the Google session (0.47) | the window was called «Tus jingles» and mixed storage with adding jingles (already a button of the board) and backups; the full copy (.zip) moved to the Fonoteca (it is everything, unlike «Enviar este show», which sends one show to a person; since 0.63.1 in the Fonoteca's ⋮ menu) and stays in Settings → Datos. 0.48: the version history (local snapshots before every important change) is «Historial de tus shows», in Settings → Datos and Undo's long-press menu, not in this window: «Recuperar una versión anterior» read like going back to an older version of the app. «Si algo no cuadra… Comprobar» was removed: the app already checks every 15 s, on returning and on changing panel, and tapping the status reconnects |
| Storage on the device is called «En este navegador», not «Solo este dispositivo» (0.50.2) | next to «Una carpeta de este ordenador» the old name read as the same thing. The difference is what matters to the user: the browser keeps it inside, with no files to see, and loses it if its data is cleared; a folder holds ordinary files they can see and copy (and OneDrive or Dropbox can copy to the cloud), which survive clearing the browser. «Guardar en» explains the three options |
| Edit mode (the pencil where the gear was; settings are in the ⋮ menu since 0.54), never remembered: the app always opens in normal mode. It replaced «Organizar casillas» (0.49) | normal mode is for air: a tap only plays, holding a tile does nothing (it used to sound for a moment and then open the options or start a move, which clashed on phones). In edit mode nothing sounds; moving the finger drags at once, holding it still opens the options, a tap marks tiles for the orange bar (options, move to another panel, remove), a double click opens the options; handles and pinching change the grid. A right click (mouse only: phones also send `contextmenu` on a long press, ignored) opens a tile's options in either mode, and the panel menu on a tab or the board. Sync keeps running in edit mode (it pauses only during a drag). Edit look: dashed outline, a tick box in each tile's corner (0.55; it replaced the ⠿ grip, which looked like a handle but only marked) and, since 0.53, every tile beats together (shrinks to 93 % and back every 1.3 s, `editbeat`; still while dragging and with the system's «reduce motion»): the outline alone was too easy to miss. A beat, not iOS's icon wobble (Apple holds a US patent on its reorganising mode); 0.49 had removed the old `jig` keyframes, which also left «Al unísono»'s waiting tiles without their animation, now a faster beat |
| Fonoteca and «Añadir audios» are icons by the logo when they fit (`Bars.place`, since 0.60) | the top bar is where people look for tools; when the panel name would be left with under 150 px (phones, Fonoteca dock open) they go to the left of the bottom bar instead of squeezing it. Fully configurable (modular) bars are planned, not built |
| The show menu (logo and show name) lists the most recent shows directly, after the open show's own options,, as many as fit below the logo (at most 5), and the rest in «Recientes ›» | one tap to switch between the usual shows; the count comes from the window height so the menu never runs off the screen |
| One menu per thing, opened the same way everywhere (0.54) | the logo menu used to mix the show with the app (its own options one level down, in «Shows ›», next to Settings and Help) and the panel menu offered show things. Now: the show name opens the open show's options (rename, save as, send, close, delete) and then the other shows; the panel name opens the panel menu, like its tab (the name no longer renames at once: «Cambiar nombre» is one tap more, in the menu); ⋮ (top right, `appMenu`) holds the app's things and the «new version» dot. Tap, long press and right click open the same menu. On phones the show name is its own button above the panel name (`#shn`): it used to be inside the panel's button, so tapping the show renamed the panel. The full-screen button goes into ⋮ there to leave room for the names. The plan for the rest of the bars (phone layout, configurable bars in edit mode) is in the owner's «tanda 3» document |
| Medium width (under 1000 px of `#app`: tablet held upright, small windows, Fonoteca open) puts the transport on its own row (`body.app-mid`, set by `dockFit` from the real width) | on a tablet held upright the bottom bar fitted the transport, the volume and PARAR on one row and the panel tabs were squeezed to a few pixels |
| In edit mode the orange bar takes the top bar's place, on one line (0.55) | the top bar's tools (play, show, settings) are not needed while arranging, and two bars ate a row of tiles on phones. The bar holds «Listo», the count, undo/redo and the actions; what does not fit goes into its own ⋮ (`EditSel.fit`, least used first: «Todas», «Quitar», «Fijar», «Opciones», «Fonoteca», «Rehacer»), so it never wraps. «Fijar» lives only there (the tile sheet's «Fijar en esta casilla» left: one way to do it) |
| Dropping tiles or Fonoteca audios on the «+» tab makes a new panel with them (0.55) | the owner's idea: the quickest way to start a panel from what is already on the board. Generic name «Panel N» (no question mid-drag; the toast says to tap the name to change it), the moved tiles are one undo step |
| Phone top bar: show, status, edit pencil, ⋮ (0.55) | under 640 px the show name sits in the top bar next to the logo and the panel name only in the bottom tabs (tapping the open panel's tab opens its menu, as the name did); «Añadir», undo/redo and full screen go into ⋮; Bucle and Al unísono sit by the time bar with the volume, next to what they act on, on every size. Phones held sideways (side bars) and configurable bars come later |
| Phone held sideways: the controls go to side bars (0.56) | under 500 px high and wider than high (decided by the space, so a very short computer window gets it too), top and bottom bars took almost half the height. `Bars` moves the controls (`lowFit` until 0.59) (it does not duplicate them): left, the show's things (logo → show menu, status, Fonoteca, Bucle, Al unísono); right, edit, ⋮, volume (the speaker opens the volume window) and PARAR at the bottom, under the right thumb; one row at the bottom with the tabs and the time bar. Added in this order: no panel name above (the open tab opens its menu), «Añadir» in the panel menu, undo and full screen in ⋮. Turning the phone moves everything back. The Fonoteca dock is compact there too (0.59.2: no footer explanation, one row of buttons), or its footer hid the list |
| The bars are data: an item per control, a layout per size (0.60, UI-4 phase 1) | first step towards bars the user arranges in edit mode. The buttons used to be moved by two hand-written functions (`fitTopBtns`, `lowFit`) and hidden by CSS per size; now `Bars` keeps, for each size, the items of each slot (`display:contents` spans, so the bars lay out exactly as before) and an item in no slot is «off»: hidden, with its action in ⋮ (which asks `Bars.off`, not the button's style). Same look as 0.59 (checked by comparing every button's position in six sizes). The show, ⋮ and PARAR are fixed. Phase 2 (0.61): edit mode → «Barras» shows the top bar again under the orange bar, a dotted outline on every icon that can move and a tray with those in no bar; icons are dragged (pointer events, mouse and touch) within a bar, to another, to the tray or onto ⋮. The layout goes in `DEV.bars[size]` (`{slot:[items], off:[items]}`, only the editable slots): per device because a phone and a computer want different bars, never in `jinglera.json`. A saved layout is read against the defaults, so items added in later versions appear where the default puts them and fixed items cannot be lost. ⋮ offers every item that is off. What does not fit in the top bar goes to ⋮ (last icons first). 0.61.1: a phone upright and sideways show the same buttons (one «off» list, `DEV.bars.mobileOff`; only places differ, the owner found different sets odd); the pencil ends edit mode with the bars; «Listo» on the right while arranging bars. Phase 3 (0.62): on big screens the sides are editable slots too: while arranging, both show as dashed places to drop on; a side with icons is a bar beside the board (body.sidebars grid, between the top and bottom bars), an emptied one goes |
| No «Empezar a pantalla completa» (0.54) | browsers only allow full screen from a tap, so the setting took the first tap on the board and could surprise; the owner prefers full screen always by hand. `startFS` stays in the stored settings, unused |
| Settings: five sections, each setting in one place (0.54) | «Shows y paneles» only repeated the show and panel menus (its «Vaciar» moved to Datos → Mantenimiento); «Pantalla» became «Pantalla y paneles» with the automatic colours; groups that appeared twice («Salida de audio», «Ducking») are one; «Cuándo suena una casilla» and Esc moved to Manejo, next to the gestures they interact with; «Esperar antes de guardar» left (a technical detail, 2 s stays) |
| Dragging one of several marked tiles moves them all (0.50) | the marked tiles are a group: on a panel's name or «Quitar del panel» it does what the bar's buttons do; on the board the dragged one goes where it is dropped and the others right after it, in their order (into a free slot directly, before a taken one with the gap engine's insert). One undo step |
| Mute: the speaker by the volume (0.50), not saved | silence that survives a reload would be a nasty surprise on air; while muted the button and «SIN SONIDO» beat in red. Playback goes on (time bars move): only the master gain is 0 (`masterLevel()`). «SIN SONIDO» is written over the faded slider, not beside it, so the speaker does not move between the tap that mutes and the one that unmutes (0.53). Where the slider does not fit (phones, narrow bar) the speaker opens a small window (`volPop`, a menu layer, so Back and Esc close it) with the slider and «Silenciar todo» / «Volver a oír»: muting costs one more tap there, but the volume was otherwise unreachable on a phone |
| Nothing moves under the finger (0.53) | a control that shifts after a tap gets missed on the next one. The waveform's scroll bar is always there (greyed out without zoom), «▶ Desde aquí» / «■ Parar» keep one width, a panel tab's «playing» dot sits in its padding |
| The text of a playing tile stays readable (0.53) | the «moves with the sound» effect used to brighten the tile up to 160 % plus a white inner glow, which washed white text out (contrast fell to about 1.3:1 on orange). Now at most 122 % and a softer glow at the edges, and while playing the text gets a halo in the opposite colour of its ink (`ink-dark` marks tiles with dark text) |
| The back button goes back inside the app (0.52, `Back`) | on Android it used to leave the app at once, even on air. Each press closes one thing: an info bubble, the menu or window on top (Esc does the same; a window that asks counts it as «No» or its first answer, as Esc), the Fonoteca, the marked tiles, edit mode. With nothing open the first press says «Pulsa Atrás otra vez para salir de Jinglera» and the second leaves: a web page cannot close an installed app by itself, so a «Salir» button would not always work. The app keeps up to 3 history entries of its own (`{jg:n}`), added only right after a tap or a key: Chrome makes the back button skip a page that adds entries without the user's action, so they cannot be re-added from `popstate`. Many presses in a row with no tap in between use them up (then the app warns and leaves with the next one) |
| One HTML page, several source files | the app must still be one file for offline copies (it saves itself from its own page); the source is split for people (§3) |

## 11. Technical debt and planned work
1. **Split the source into modules**, with the build still producing one `index.html` (concatenation, no ES modules).
   Done in December 2026 (§3): styles, translations, the MP3 encoder and 19 code files by topic, byte-identical build.
   Possible later step: move the few functions that sit far from their topic (§3), checked with the tests.
2. **Cloudflare server** (`server/`, free Workers + D1, no R2). Published at api.jinglera.com; the app uses it for the
   session since 0.43 (§7); inbox and links are not used by the app yet. What it does and why:
   - **Session:** the app signs in with Google's popup in *code* mode and give the code to the server, which keeps
     the refresh token encrypted (AES-GCM, key in Cloudflare secrets, bound to the user id) and sets an `HttpOnly;
     Secure; SameSite=Lax` cookie on `api.jinglera.com` (same site as jinglera.com, so Safari keeps it). The app asks
     the server for a new 1-hour token and keeps calling Drive itself: the server sees very little traffic and no audio.
   - **Inbox and delivery:** a sent show is an inbox row addressed to an HMAC of the recipient's email (no email is
     stored in clear); the `.zip` stays in the sender's Drive and is streamed with the sender's permission when the
     recipient downloads it (`drive.file` allows it: the app created the file). Download links for people without
     Google work the same way, with an unguessable token stored only as a hash.
   - **Fail safe:** free plans stop instead of charging; daily per-user limits; rows expire (sessions 90 days unused,
     inbox and links 7 days, users 180 days idle). If the server is down or out of quota the app must fall back to
     today's behaviour (hourly reconnect, picker step).
   - **Why not more:** the server never stores audio or shows (no R2, no bills, little personal data); sharing live
     shows between people would need a different design.
3. **New sound-effects pack**: CC0 sounds from Freesound, chosen by the owner.
4. **Translations** of the texts added since 0.25.1, when the owner resumes them.
5. **Leftovers of the Claude artifact mode:** `HAS_CLAUDE` (downloads through `window.claude`) and the `IN_FRAME` checks
   still exist, though the app is no longer used inside Claude. Its user-visible texts were removed in 0.35.6; the code
   can go when nobody needs that mode (owner's decision).
