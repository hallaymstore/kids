# HALLAYM Kids — 0.3
Multi-page school/family education pilot. Uzbek UI, milk-white/emerald Game UI, Node.js 22 + Express, PostgreSQL for deployed persistence, SQLite for local development.

## Run
```sh
npm install
npm start
```
Open http://localhost:3000. To initialize the superadmin, set ADMIN_EMAIL and a unique ADMIN_PASSWORD (at least 14 characters) in the environment **before** startup. No default credentials. Never commit secrets. Local Node 22.13+; SQLite file defaults to kids.sqlite. For Render use DATABASE_URL from PostgreSQL, not the ephemeral local disk. A free Render database is time limited; do not use it for an ongoing real school pilot. When Render has no DATABASE_URL, the app uses temporary in-memory storage and displays a demo warning. Only fictional data in demo.

## Routes
/ (landing), /register (role-specific wizard), /login, /parent, /parent/children (child wizard, consent, class join), /kids, /games, /teacher, /teacher/classes/:id, /school, /school/staff, /school/students, /admin, /admin/schools, /admin/accounts, /privacy, /health.

## Walkthrough
1. School representative registers, superadmin verifies and approves school.
2. School rep signs in; shares school code privately with their teacher. Teacher registers with code, school verifies and approves teacher.
3. Teacher creates class and shares its class code. Parent creates child profile and requests joining class after explicit consent. Teacher approves request.
4. Teacher creates a single-question formative quiz. Parent opens child mode; child plays four subject games or completes assignment. Scores calculated server-side, no client score trust. Parent can exit child mode only with password.
5. Teacher views results from own class; school views only its own students, staff and aggregate counts; admin sees platform totals and school/account approval information.

## Deployment
Render: Node service; npm install; npm start; health check /health; NODE_VERSION=22.16.0; DATABASE_URL, ADMIN_EMAIL and ADMIN_PASSWORD configured via environment. Blueprint is optional; confirm workspace and any infrastructure costs before provisioning. Do not submit real children's data before completing a privacy/security review, retention/deletion policy, operator contact, applicable local data hosting requirements, institutional approvals and backup strategy.

## Android and Telegram
Responsive web UI can be loaded in an HTTPS-only Android WebView. No APK is built. Use npm run bot with BOT_TOKEN and HTTPS PUBLIC_URL in a separate persistent process. Bot opens site via Web App button; users log in with adult account; Telegram identity authentication is not implemented. Telegram cookie behavior and native WebView still need end-to-end verification.

## Scope and limitations
Working core is formative learning, not an official electronic school journal. Four five-question games, one-question quizzes, class enrollment, real counts and scoped dashboards. Additional full curriculum, attendance, live classrooms, AI, worksheet generator, CMS, payment, media, language localization, email verification/recovery, audit log, institutional SSO, export, account deletion workflow, accessibility and load/security testing remain to be implemented. Do not present planned features as released.

## 0.4 learning expansion
16 original short lessons, six original stories with comprehension checks, 20 English flashcards, multiplication table, browser drawing board with PNG export, achievement medals, private family progress report, teacher worksheet generator with print/PDF, saved lesson plans, daily class attendance and school-scoped attendance summary. Uzbek read-aloud only works if the device provides an Uzbek speech synthesis voice. Content is introductory, not yet a certified curriculum. Attendance is an internal pilot record, not an official journal. The new modules use the same scoped authentication and storage as the core app. Nine quiz games remain available.

## 0.4.1
Temporary demo storage allows four-digit PINs for non-admin registrations. Persistent deployments require a minimum 12-character password. Five incorrect attempts per account are locked for 15 minutes, in addition to IP rate limiting. Demo data is lost on service restart; it must not contain real child or school data.

## 0.5
Three educational simulations (small-angle pendulum, fractions and ideal resistor circuit), command-sequence robot puzzle, original synthesized piano notes, 2–20 question tests with four options, server-side scoring and class-scoped results. The lab is a simplified educational model; no physical experiments are required.

## 0.5.1 remember-device sessions
Non-admin sessions last 90 days and are extended during authenticated activity (at most once per day). Admin sessions expire after one day. Logout revokes the session. The database must persist for sessions to survive process restarts. Optional D1 adapter accepts D1_ACCOUNT_ID, D1_DATABASE_ID and D1_API_TOKEN via environment; no credentials in GitHub. For synthetic test data only, set DEMO_MODE=true. Review permission scope and local data protection before using any external DB for children's real data.

## 0.6
Private project portfolios, self-reported daily habits, simulated 50,000 virtual-soum budget, 12 encyclopedia entries, preschool color/shape/count practice, teacher-controlled weekly class schedules with basic overlap checks, school-scoped schedules, class announcements for parents and children, and parent activity summaries. Finance and preschool are browser-only practice; no real money or external sharing. Existing login and educational modules remain unchanged.

## 0.7 Voice coach
Five original animated characters, Uzbek narration, repeat/mute/voice controls, practice-answer feedback verified server-side, no exam-answer leakage, and preschool prompts. Browser gesture required to enable sound. Open-source OvozAI audio is generated from the pinned Apache-2.0 model at build time (`npm run voices:build`), using a natural and a pitch-adjusted cheerful voice. Optional Azure Speech key/region generate genuine Madina/Sardor audio at build time; not required for deployment. No child profile or teacher-created questions are sent to external TTS; teacher questions use device-local speech if available. See public/voice/NOTICE.txt. Audio build has a fallback, and actual voice quality needs listening tests.

Voice coach follows completed practice questions with the next unanswered question after the praise audio finishes. Full lesson text is also included in the generated audio pack. The build-only ONNX package is pinned; dependency audit is recorded separately in CI.

## 0.7.1 device practice
Public /practice contains anonymous self-study games, lessons and stories. Browser localStorage saves best scores, XP (derived from scores), completion, sound preference and an explicitly saved non-personal draft. Device-only data is not used as authentication or official school results. No credentials, child names, school records or session tokens are written there. Clear control and storage-failure notice included. Data persists across server restarts on the same origin/profile unless browser storage is cleared. Account and school data still require persistent server DB.

## 0.8 Discovery World
Six child-only interactive activities: schematic solar system, clickable anatomy, empty-board chess movement drills, locally saved shape compositions with SVG export, typing practice and waste sorting. All are educational simulations, not formal assessments. Shared coach voice catalog includes their instructions. Shapes remain on the same browser (no personal information; clear before sharing the device). Chess does not implement a complete game. Existing storage, auth and school records unchanged.
