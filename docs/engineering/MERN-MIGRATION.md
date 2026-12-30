# Tuition Hub: move from EJS to React + Express API

Status: merged into `main` on 29 Dec 2026 and live. The logged-in site is the React app; the public pages stay EJS.

## Why
Pages feel slow mostly because of the first byte (serverless region, a database lookup for the session on every request) and because every page compiles Tailwind in the browser from a CDN. The plan removes both: Tailwind is compiled at build time, API calls use a signed token (no session lookup), and the function runs in Mumbai (`bom1`).

## Layout
- `client/` Vite + React 19 + react-router 7 + Tailwind 3 (same colours and fonts as the EJS site).
- Served by Express at the site root (`app.js`, `utils/spaRoutes.js`), built with `npm run build:client`. Dev: `npm run dev:client` (proxies `/api` to port 3000).
- API: the existing JWT API at `/api/v1` (the one the phone app uses). No business logic is duplicated: payments, fees and scores reuse the web controllers.

## Status (27 Dec 2026)
- **Done:** every logged-in page, staff (about 30) and student (about 14), is a React page (login at `/login` and `/login/staff`, staff under `/staff`, students under `/student`), using the same controllers through `/api/v1/staff`, `/api/v1/student-web` and `/api/v1/auth`. Pages were ported from the EJS markup and CSS (pixel difference against the real pages: student 0.0-0.8%, staff mostly under 0.5%, largest known gaps 3-8% on a few attendance and profile pages).
- **Hand-over to the website:** print and PDF pages, downloads and Excel exports are still made by the server. The app opens them through a one-time 60-second link (`/teacher/sso`, `/student/sso`).
- **Stays server-rendered:** the public website, SEO pages, error pages and the signed public receipt, report and fee-summary links.
- **Cut-over done:** the React app replaces the old pages at the site root. The old `/teacher/*` and `/student/*` page addresses redirect to the matching React screen, and `/app/*` redirects to `/*`. The old EJS routes stay only for downloads, PDFs, the sign-in hand-over, public receipts and form posts. Public pages (home, SEO pages, receipts) stay server-rendered.
- **Not done yet:** a Vercel Preview run of this branch (needs a push), before/after speed numbers, merging `main` into the branch, dependency upgrades (mongoose 9 branch for the 14 advisories), CI.

## Tests
`npm test` (server), `npm --prefix client test` (URL mapping and page-script compiler), and `tests/e2e` (real controllers against a throwaway local MongoDB; see its README).

## Known limits
- Old page scripts still run on the React markup through a small adapter, which needs `unsafe-eval` in any future CSP.
- Uploads are limited to 4 MB (Vercel rejects larger request bodies).
- `confirm()` pop-ups remain in some old page scripts; `alert()` calls are shown as toasts.

## Order
1. **Foundation** (done): shell, theme, login, API client, token handling, routing, code splitting.
2. **Student portal** (done, checked against a stub API): Home, Fees with Razorpay checkout, Attendance, Scores, Leaderboard, Timetable, Study, Syllabus, Profile.
   - Still to do: "account deactivated" screen, change-password box, profile photo upload, student timetable add/delete, report-card download link.
3. **Staff core**: dashboard, students, batches, attendance, fees, tests, scores, leaderboard. Needs API parity: bulk tests, marks matrix, marks notify, remarks, needs-attention list, fee delete, academic-year switch.
4. **Staff secondary**: finance, salaries, reports, audit trail, syllabus tracker, exam timetable, study material, paper generator, teachers.
5. **Stays server-rendered**: public website and SEO pages, plus signed public links (receipts, report cards, fee summaries), because crawlers and WhatsApp previews need plain HTML.
6. **Cut-over**: done. Deleting the remaining EJS page routes is optional clean-up.

## Speed checklist
- [x] Tailwind compiled at build time (15 KB CSS instead of the CDN compiler)
- [x] Route-level code splitting (first load about 87 KB gzip JS)
- [x] Hashed assets cached for a year
- [x] Vercel region `bom1`
- [ ] Trim API queries (dashboard and leaderboard load more than they show)
- [ ] Measure before/after on the live site

## Rules that carry over
Default password = mobile number; permanent signed receipt/report links; deactivated students see only a contact page; bulk delete and student status are admin/owner only; marks emails only from the explicit button.
