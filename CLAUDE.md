# Instructions for Claude

- Answer the project owner in Spanish. Code, identifiers and comments in English (see README).
- **Names:** before suggesting any name (app, product, account, email, domain, feature brand), check that nothing similar already exists: web search (including other countries and Spanish-speaking markets), app stores, GitHub, social networks and, where it matters, trademark databases (EUIPO eSearch, OEPM, WIPO Global Brand Database). Report what was found and the risk, not just the name.
- Persisted identifiers (`jinglera.json`, IndexedDB and localStorage keys, Drive `appProperties`) must not be renamed without a migration: existing users' data depends on them.
- The to-do list for the owner is `PENDIENTES.md`; add to it anything the owner has not answered or confirmed.
- **Translations paused (since 0.25.1, by the owner's request):** write new UI texts in Spanish only; do not update `i18n/*.txt`, `keys.json` or the I18N block until the owner says so. Keep a running list of new or changed Spanish texts in `PENDIENTES.md` («Traducciones pendientes»).
