# Instructions for Claude

This file is public: the repository is public and GitHub Pages also serves it at jinglera.com/CLAUDE.md.
Nothing private or security-sensitive goes here (see «Where things live»).

## 1. What Jinglera is
A jingle cart wall for radio: a single-file web app (PWA) published at https://jinglera.com from this repository
(GitHub Pages, branch `main`). Users keep their jingles in their own Google Drive (`drive.file` scope) or on the device.
The owner leads the product and its architecture and directs the AI agents that build it: he decides what the app does and how it is designed;
Claude proposes, explains the trade-offs, builds, tests and publishes. Explain architectural decisions so he can judge them.

## 2. Start of every thread
1. Read `docs/ARCHITECTURE.md` (how the app works, data model, sync, decisions and why) before changing anything.
2. Read the owner's private notes in Google Drive with the Drive connector:
   - «Jinglera - PENDIENTES» (a Google Doc): what is waiting for the owner, plans, the list of texts to translate.
   - «Jinglera - SEGURIDAD» (a Google Doc): security work (threat list, findings, measures). Security details never go in this repository.

   Edit them in place with the Google Docs connector (`update_doc`). The Drive connector cannot change the content of a file,
   so keep these notes as Google Docs, not `.md` files (the old «… (antiguo, no usar).md» files are obsolete).
3. `git pull` before editing: other threads may have published since.

## 3. How to talk to the owner
- Answer in Spanish, in plain language, without unexplained jargon. Code, identifiers, comments and commits in English.
- Say what was tested and what was not. Never present something untested on real devices as working.
- When the owner floats an idea or asks «¿es posible…?», give an opinion (pros, cons, a recommendation) and wait. Implement only what he asks for.
- No hacks («ñapas»). Simple, intuitive and elegant solutions, with the fewest steps and no technical knowledge needed from users.
- If something cannot be done well, say so and propose the honest alternative.

## 4. Fixed rules
- **Names:** before suggesting any name (app, product, account, email, domain, feature brand), check that nothing similar already exists: web search (including other countries and Spanish-speaking markets), app stores, GitHub, social networks and, where it matters, trademark databases (EUIPO eSearch, OEPM, WIPO Global Brand Database). Report what was found and the risk, not just the name.
- **Persisted identifiers** (`jinglera.json` and its fields, IndexedDB and localStorage keys, Drive `appProperties`) must not be renamed or reshaped without a migration in `normalizeState`: existing users' data depends on them.
- **Translations paused (since 0.25.1, by the owner's request):** write new UI texts in Spanish only; do not update `i18n/*.txt`, `keys.json` or the I18N block until the owner says so. Add each new or changed Spanish text to «Traducciones pendientes» in the private to-do list.
- **Private to-do list:** only what needs an answer or an action from the owner, one line each, plus plans he approved. Do not log finished work there (git history and `docs/ARCHITECTURE.md` keep it). Never commit `PENDIENTES.md` (it is in `.gitignore`).
- **Privacy:** no personal data of the owner in the repository (email, accounts, IDs) beyond the name in the copyright. The owner's email is private.
- **No surprise bills:** Cloudflare stays on the free plans (Workers, D1); never enable Workers Paid or R2. The Google Cloud project has no billing account. Any design must fail safe (features stop for the day) instead of costing money.
- **No subagents unless asked:** do the work yourself in the thread. Launch subagents only when the owner asks for it explicitly, or when the task is large and splits into independent parts; each subagent starts from scratch and costs tokens to get oriented.
- **The real app is https://jinglera.com.** Do not test or develop in the old Claude artifact version (it is outdated and writes an old format to Drive).

## 5. How to change the app
- Source: `src/Jinglera.artifact.html` (one file, ~1 MB). Never edit `index.html` or `sw.js` by hand: `python3 tools/build.py` generates them. Legal pages: `tools/pages_content.py` → `python3 tools/build_pages.py`.
- Every release: bump `APP_VERSION`, build, run the tests (`tests/README.md`), commit to `main`, push. GitHub Pages publishes in about a minute; check with `gh api repos/Pabloradio/Jinglera/actions/runs`.
- Only one thread at a time edits `src/Jinglera.artifact.html` (two at once collide). Research, analysis, the server (`server/`) and documents can run in parallel.
- Keep `docs/ARCHITECTURE.md` and `README.md` up to date with what you change (decisions and why, not a changelog).
- Do not commit `tools/__pycache__`.

## 6. Threads and hand-offs
The owner works in several threads of a Claude Code project (for example: app features, Cloudflare server, security review, questions, sound bank).
Threads do not read each other's conversations: hand work over in writing.
- Findings or tasks for another thread go to the right document (security → «Jinglera - SEGURIDAD»; owner's decisions → «Jinglera - PENDIENTES»; technical facts → `docs/ARCHITECTURE.md`).
- The owner decides what gets applied and when («aplica los hallazgos 1 a 3 del informe de seguridad»).

## 7. Where things live
| What | Where | Public? |
| --- | --- | --- |
| App source, build tools, legal pages | this repository | yes |
| How the app works, decisions | `docs/ARCHITECTURE.md` | yes |
| Automated tests (Playwright) | `tests/` | yes |
| Cloudflare server | `server/` (planned) | yes (secrets only in Cloudflare) |
| Owner's to-do list, plans, texts to translate | «Jinglera - PENDIENTES» (Google Doc) in the owner's Drive | no |
| Security threat list, findings, measures | «Jinglera - SEGURIDAD» (Google Doc) in the owner's Drive | no |
