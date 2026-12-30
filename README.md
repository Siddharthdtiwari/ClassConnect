# Tuition Hub

A web-based management system for tuition centres and coaching academies. It gives teachers/admins a full back-office (students, batches, attendance, fees, tests, leaderboards, reporting) and gives students their own portal to track fees, attendance, scores, and study material — plus a REST API for a companion mobile app.

**Live:** https://tuitionhub.vercel.app

## Features

### Teacher / Admin Portal
- **Student management** — add/edit/bulk-import students, deactivate accounts, per-student profile & report cards (PDF); mid-year joiners are auto-backfilled with "N/A" fee months and "Absent" test scores for everything before their admission date
- **Batch management** — group students by academic year/class, with an optional Morning/Evening session split within a batch
- **Attendance** — daily marking, bulk entry, defaulter lists, monthly emailed reports
- **Fees** — monthly fee tracking, payment recording, PDF receipts, defaulter reminders (email), month-level "N/A" marking for mid-year joiners
- **Tests & scores** — create tests, enter/import scores, AI-assisted question paper generation, consolidated score printing
- **Leaderboards** — global and per-test rankings
- **Syllabus & timetable** tracking
- **Study materials** — upload and repost resources (Cloudinary-backed)
- **Finance** — income/expense tracking, salary management, P&L reporting
- **Communication logs** — searchable log of every email sent, with delivery status and duplicate-send detection
- **Audit trail** — every sensitive action (create/update/delete/login) is logged with who did what, when
- **Role-based access** — `teacher` / `admin` / `owner` roles with different permission levels

### Student Portal
- Personal dashboard — points, rank, attendance %, fee status
- Fee payment via Razorpay, downloadable receipts and fee summaries
- Attendance history, test scores, syllabus & timetable
- Study materials and shared solutions
- Leaderboard (global + batch)
- Profile management

### Public / Shareable Links
- Signed, no-login report cards, fee summaries, and receipts that can be shared directly (e.g. over WhatsApp)

## Tech Stack

- **Backend:** Node.js, Express 5
- **Database:** MongoDB (Mongoose)
- **Logged-in app:** React 19 + Vite + Tailwind (`client/`), served by Express; talks to the JSON APIs below
- **Public pages:** EJS (home, SEO landing pages, receipts, error pages), server-rendered so search engines read them
- **Auth:** express-session (MongoDB-backed store), bcrypt, CSRF protection via csrf-sync
- **File storage:** Cloudinary
- **Payments:** Razorpay
- **Email:** Nodemailer
- **PDF generation:** PDFKit
- **Scheduled jobs:** node-cron
- **Logging:** Winston (daily rotating file logs)

## Prerequisites

- Node.js 22
- A MongoDB database (Atlas or self-hosted)
- Cloudinary account (for file uploads)
- Razorpay account (for fee payments)
- A Gmail account with an [app password](https://support.google.com/accounts/answer/185833) (for sending emails) — see [Notes on email delivery](#notes-on-email-delivery) below

## Getting Started

```bash
# Clone the repo
git clone https://github.com/Siddharthdtiwari/ClassConnect.git
cd ClassConnect

# Install dependencies
npm install

# Configure environment variables
cp .env.example .env
# then fill in .env with your own values (see below)

# Build the React app (needed once, and after any change in client/)
npm run build:client

# Run in development (auto-restarts on file changes)
npm run dev

# Tests: server and client
npm test
npm --prefix client test

# Or run in production mode
npm start
```

The app listens on `http://localhost:3000` by default (configurable via `PORT`).

## Environment Variables

Copy `.env.example` to `.env` and fill in:

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB connection string |
| `SESSION_SECRET` | Long random string used to sign session cookies |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Cloudinary credentials for file uploads |
| `CLOUDINARY_HEADER_URL` | Optional letterhead image used on generated PDFs |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | Razorpay credentials for fee payments |
| `CONTACT_EMAIL_USER` / `CONTACT_EMAIL_PASS` | Gmail account + app password used to send all outbound email |
| `CONTACT_EMAIL_TO` | Inbox that receives contact-form submissions |
| `GEMINI_API_KEY` | Used for AI-assisted question paper generation |
| `BASE_URL` | Public base URL of the deployment (used in generated links/emails) |
| `NODE_ENV` | `development` or `production` |

`MONGODB_URI` and `SESSION_SECRET` are required — the app refuses to start without them.

## Project Structure

```
├── app.js                    # Entry point: security, sessions, static files, route mounting
├── client/                   # The React app (staff and student screens)
│   ├── src/pages/            # staff/ and student/ screens
│   ├── src/components/       # shared layout, dialogs, loading screen
│   └── tests/                # client unit tests
├── routes/
│   ├── publicRoutes.js       # Public shareable report/receipt links
│   ├── seoRoutes.js          # Landing pages for search engines
│   ├── studentRoutes.js      # Old website routes: downloads, PDFs, sign-in hand-over
│   ├── teacherRoutes.js      #   (the pages themselves now live in client/)
│   └── api/                  # JSON APIs: staffRoutes + studentWebRoutes (React app), teacherRoutes + studentRoutes (phone app)
├── controllers/              # Business logic, shared by the website and the APIs
│   ├── student/  teacher/  solutionController.js
├── models/                   # Mongoose schemas (Student, Teacher, Fee, Score, Test, Attendance, ...)
├── middlewares/              # Login and role guards, batch/year context, API auth
├── utils/                    # Email, PDFs (pdf/), token checks, upload checks, spaRoutes (serves the React app)
├── services/cronService.js   # Scheduled jobs (daily exam reminders, etc.)
├── views/                    # EJS templates for the public pages and the old routes
├── public/                   # css, js, images (og/ = share images), robots.txt, sitemap.xml
├── tests/                    # Server tests; e2e/ runs the real app against a throw-away database
├── tools/                    # One-off maintenance scripts (see tools/README.md)
├── docs/                     # Engineering notes, audits, SEO (see docs/README.md)
├── marketing/                # Listing and post material
├── Tuition Hub App/          # The phone app (Expo); not uploaded to Vercel
└── scratch/  logs/           # Local only, not in git
```

## Notes on Email Delivery

This app currently sends all outbound email (receipts, reminders, reports) through a single Gmail account via SMTP. Gmail is not built for automated/bulk sending — under any real volume it will throttle, soft-bounce, or block messages, which shows up as "Message blocked" / "temporary problem" bounces and inconsistent delivery. For production use at scale, switching to a dedicated transactional email provider (Resend, SendGrid, Amazon SES, Postmark, or Mailgun) on a verified custom domain is strongly recommended — see the project's Email Logs page (`/teacher/reports/communications`) for delivery status and failure tracking in the meantime.

## License

ISC
