# HALLAYM Kids module map
Add independent feature routes in src/*-routes.mjs and views in src/views/*.mjs. Register in src/server.mjs before the fallback route; shared styles and scripts in public/. Add tables to src/db.mjs if needed; never change unrelated auth/storage. Existing roles: childOnly (child profile), role('parent'|'teacher'|'school'|'admin'), ownClass (teacher ownership). All POSTs use session CSRF; forms via shared layout helpers. Games/lesson/story data in src/games.mjs and src/learning-content.mjs; coach uses src/voice-catalog.mjs and /api/coach/check only for self-study. School exams intentionally do not expose per-answer correctness. Voice scripts build static assets, no runtime model. Before edit read only branch head and relevant files; after edit run targeted tests and check CI/deploy. Do not deploy unrelated edits or expose secrets. Render free demo storage is temporary until a persistent database is configured.

### Persistent account storage on Render

The free web service filesystem is temporary. `/health` must report
`persistent: true` before using accounts. The dedicated Kids D1 database is
accessed via `infrastructure/kids-d1.mjs` on Cloudflare with just one `DB`
binding. Set its 32-byte random hex `BRIDGE_SECRET` through Cloudflare's
secret store. Set `KIDS_STORAGE_URL` (HTTPS URL ending in `/query`) and the
same value as `KIDS_STORAGE_SECRET` in the Kids Render service, never in Git.
Rotate the secret on the two services together. A configured but unavailable
store fails closed rather than falling back to temporary accounts.

Keep local practice in the browser; do not copy guest progress into another
user's account. Production registration requires a 12-character password.
Temporary accounts already lost on restart are not recoverable from D1.
