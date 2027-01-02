const express = require("express");
const mongoose = require("mongoose");
const path = require("path");
const fs = require("fs");
const session = require("express-session");
const MongoStore = require("connect-mongo").default || require("connect-mongo"); // v6 exports it as .default
const nodemailer = require("nodemailer");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const morgan = require("morgan");
const winston = require("winston");
require("winston-daily-rotate-file");
const { csrfSync } = require("csrf-sync");
require("dotenv").config();
const cors = require("cors");
const { z } = require("zod");
// 1. Environment Variable Validation
const requiredEnv = ["MONGODB_URI", "SESSION_SECRET"];
const missingEnv = requiredEnv.filter(env => !process.env[env]);
if (missingEnv.length > 0) {
  console.error(`❌ CRITICAL: Missing required environment variables: ${missingEnv.join(", ")}`);
  process.exit(1);
}

// 2. Structured Logging Setup
const isServerless = !!process.env.VERCEL;
const logTransports = [
  new winston.transports.Console({
    format: winston.format.simple(),
  })
];

if (!isServerless) {
  const logDirectory = path.join(__dirname, "logs");
  if (!fs.existsSync(logDirectory)) {
    fs.mkdirSync(logDirectory, { recursive: true });
  }

  logTransports.unshift(new winston.transports.DailyRotateFile({
    filename: path.join(logDirectory, "application-%DATE%.log"),
    datePattern: 'YYYY-MM-DD',
    zippedArchive: true,
    maxSize: '20m',
    maxFiles: '14d'
  }));
}

const logger = winston.createLogger({
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: logTransports
});

// Override global console.log and console.error
console.log = (...args) => logger.info(args.join(' '));
console.error = (...args) => logger.error(args.join(' '));

const { ensureDBConnection, connectDB } = require("./middlewares/auth");
const { calculateCurrentAcademicYear, getAvailableAcademicYears } = require("./utils/academicYear");
const { sendContactConfirmation } = require("./utils/emailService");

const app = express();
app.set("trust proxy", 1);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "'unsafe-inline'",
          "'unsafe-eval'",
          "https://cdn.tailwindcss.com",
          "https://cdn.jsdelivr.net",
          "https://cdnjs.cloudflare.com",
          "https://checkout.razorpay.com",
        ],
        scriptSrcAttr: ["'unsafe-inline'"],
        styleSrc: [
          "'self'",
          "'unsafe-inline'",
          "https://fonts.googleapis.com",
          "https://cdn.tailwindcss.com",
          "https://cdnjs.cloudflare.com",
          "https://cdn.jsdelivr.net",
        ],
        styleSrcElem: [
          "'self'",
          "'unsafe-inline'",
          "https://fonts.googleapis.com",
          "https://cdn.tailwindcss.com",
          "https://cdnjs.cloudflare.com",
          "https://cdn.jsdelivr.net",
        ],
        fontSrc: [
          "'self'",
          "https://fonts.gstatic.com",
          "https://fonts.googleapis.com",
          "https://cdnjs.cloudflare.com",
          "https://cdn.jsdelivr.net",
        ],
        imgSrc: [
          "'self'",
          "data:",
          "blob:",
          "https://placehold.co",
          "https://images.unsplash.com",
          "https://res.cloudinary.com",
          "https://*",
        ],
        connectSrc: [
          "'self'",
          "https://api.razorpay.com",
          "https://cdnjs.cloudflare.com",
        ],
        frameSrc: [
          "'self'",
          "https://api.razorpay.com",
          "https://checkout.razorpay.com",
          "https://drive.google.com",
          "https://docs.google.com",
          "https://www.google.com",
        ],
      },
    },
  })
);
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Safely embeds a JSON value inside a <script type="application/json"> block.
// Unlike a plain JSON.stringify, this escapes '<' so a value containing
// "</script>" can't break out of the script tag and inject markup.
app.locals.safeJson = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c');
app.locals.sanitizeHtml = require('./utils/sanitizeHtml').sanitizeTest;
const { signId } = require('./utils/hashUtils');
app.locals.signId = signId;
app.locals.baseUrl = process.env.BASE_URL || 'https://tuitionhub.vercel.app';

// Views widely called `new Date(x).toLocaleDateString('en-IN', ...)` — the 'en-IN'
// locale only controls number/AM-PM formatting, not the timezone. Node defaults to
// the server's own system timezone (UTC on Vercel), so every one of those calls was
// silently displaying UTC time dressed up in Indian formatting, off by 5.5 hours from
// real IST. These wrap the same calls with timeZone explicitly pinned to India.
app.locals.formatDate = (date, opts = {}) =>
  date ? new Date(date).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', ...opts }) : '';
app.locals.formatTime = (date, opts = {}) =>
  date ? new Date(date).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', ...opts }) : '';
app.locals.formatDateTime = (date, opts = {}) =>
  date ? new Date(date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', ...opts }) : '';

app.use(express.urlencoded({ limit: '10mb', extended: true }));
// rawBody is kept only for the Razorpay webhook, whose signature is computed over the exact bytes sent.
app.use(express.json({
  limit: '10mb',
  verify: (req, res, buf) => { if (req.originalUrl.startsWith('/api/webhooks/razorpay')) req.rawBody = buf; }
}));
// images change rarely: let browsers keep them for a week
app.use("/images", express.static(path.join(__dirname, "public", "images"), { maxAge: "7d" }));
app.use(express.static(path.join(__dirname, "public")));

// React app (built by `npm run build:client`). It owns the logged-in screens at the site root.
// Served before sessions/CSRF so opening it never creates a session. Hashed files under /assets never change,
// so browsers keep them for a year; index.html is always re-checked.
const clientDist = path.join(__dirname, "client", "dist");
app.use("/assets", (req, res, next) => { res.set("CDN-Cache-Control", "public, s-maxage=31536000, immutable"); next(); }); // lets the Vercel CDN keep the files too
app.use("/assets", express.static(path.join(clientDist, "assets"), { maxAge: "365d", immutable: true, fallthrough: true }));
app.use("/assets", (req, res) => res.status(404).type("text/plain").send("Not found"));
// the earlier preview address: send it to the real one
app.use("/app", (req, res) => res.redirect(301, req.originalUrl.replace(/^\/app/, "") || "/"));
app.use(require("./utils/spaRoutes")(clientDist));

// Portal pages are private: tell search engines not to list them.
app.use(["/student", "/teacher", "/public"], (req, res, next) => {
  res.set("X-Robots-Tag", "noindex, nofollow");
  next();
});

// Stateless public SEO pages + /review short link: no session, no CSRF token, no DB.
app.use(require('./routes/seoRoutes'));

// HTTP Request Logging
morgan.token('url', (req) => String(req.originalUrl || req.url).replace(/([?&]t=)[^&]+/, '$1[hidden]'));
app.use(morgan('dev', { stream: { write: message => logger.info(message.trim()) } }));

// The token API (/api/v1) never uses cookies, so it skips the session store (one database lookup less per request).
const sessionMiddleware = (
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({ mongoUrl: process.env.MONGODB_URI }),
    cookie: { 
      maxAge: 1000 * 60 * 60 * 24 * 30, // 30 days
      httpOnly: true, 
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production"
    },
  })
);
app.use((req, res, next) => (req.path.startsWith('/api/v1/') ? next() : sessionMiddleware(req, res, next)));

// 3. CSRF Protection
const { csrfSynchronisedProtection } = csrfSync({
  getTokenFromRequest: (req) => {
    return req.body?._csrf || req.query?._csrf || req.headers["x-csrf-token"];
  }
});

// CSRF: only the anonymous contact form (it has no session to ride on), the token-authenticated mobile API (/api/v1/*), the Razorpay webhook (signed by
// Razorpay) and the anonymous issue reporter are exempt. Every other request, including the
// browser's own /api/* calls, must carry the CSRF token.
const CSRF_EXEMPT = [/^\/contact$/, /^\/api\/v1\//, /^\/api\/webhooks\//, /^\/api\/report-issue$/, /^\/api\/cron\//];
app.use((req, res, next) => {
  if (CSRF_EXEMPT.some((re) => re.test(req.path))) return next();
  csrfSynchronisedProtection(req, res, next);
});

// Inject the CSRF token into views. Creating a token writes a session, so anonymous visitors
// only get one on pages that actually have a form to submit (login, contact, password reset);
// everyone else browsing public pages stays session-free.
const TOKEN_PAGES = /^\/(student|teacher)\/(login|forgot|reset)|^\/(login|contact|forgot|reset)/;
app.use((req, res, next) => {
  const hasSession = !!(req.session && (req.session.userId || req.session.role || req.session.csrfToken));
  if (!CSRF_EXEMPT.some((re) => re.test(req.path)) && (hasSession || TOKEN_PAGES.test(req.path))) {
    res.locals.csrfToken = req.csrfToken();
  }
  next();
});

// Current path, so the staff sidebar can highlight the page you are on.
app.use((req, res, next) => { res.locals.path = req.path; next(); });

// Academic Year Context Middleware
// Auto-calculates and injects current academic year into all requests
app.use((req, res, next) => {
  // Auto-calculate current academic year (May-April cycle)
  req.currentAcademicYear = calculateCurrentAcademicYear();

  // Determine user role
  req.isStudent = req.session?.role === 'student';
  // Every staff role (teacher, admin, owner) is staff: all of them may view other academic years.
  req.isTeacher = ['teacher', 'admin', 'owner'].includes(req.session?.role);

  // Teachers can view different years via query param (?year=2023-2024)
  // Students ALWAYS see only the current year
  if (req.isTeacher) {
    if (req.query.year && z.string().regex(/^\d{4}-\d{2}$/).safeParse(req.query.year).success && req.query.year !== req.session.academicYear) {
      req.session.academicYear = req.query.year;
      return req.session.save((err) => {
        if (err) console.error("Error saving session:", err);
        req.viewingYear = req.session.academicYear || req.currentAcademicYear;
        res.locals.currentAcademicYear = req.currentAcademicYear;
        res.locals.viewingYear = req.viewingYear;
        res.locals.availableYears = getAvailableAcademicYears(5);
        res.locals.isTeacher = req.isTeacher;
        res.locals.isStudent = req.isStudent;
        next();
      });
    }
    req.viewingYear = req.session.academicYear || req.currentAcademicYear;
  } else {
    req.viewingYear = req.currentAcademicYear;
  }

  res.locals.currentAcademicYear = req.currentAcademicYear;
  res.locals.viewingYear = req.viewingYear;
  res.locals.availableYears = getAvailableAcademicYears(5);
  res.locals.isTeacher = req.isTeacher;
  res.locals.isStudent = req.isStudent;

  next();
});

const contactTransport = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.CONTACT_EMAIL_USER,
    pass: process.env.CONTACT_EMAIL_PASS,
  },
});

const MongoRateStore = require('./utils/mongoRateStore');
const contactLimiter = rateLimit({
  store: new MongoRateStore('contact'),
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5,
  message: { error: "Too many contact requests from this IP, please try again after an hour." }
});

const reportIssueLimiter = rateLimit({
  store: new MongoRateStore('report-issue'),
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1,
  message: "You can only report an issue once every 15 minutes."
});

app.post('/api/report-issue', reportIssueLimiter, async (req, res) => {
  try {
    const clean = (v, n) => String(v ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, n);
    const url = clean(req.body?.url, 300);
    const time = clean(req.body?.time, 100);
    if (!url) return res.status(400).json({ success: false, message: "A page URL is required." });
    await contactTransport.sendMail({
      from: process.env.CONTACT_EMAIL_USER,
      to: process.env.CONTACT_EMAIL_TO,
      subject: "🚨 Server Issue Reported",
      text: `An issue was reported by a user.\n\nURL: ${url}\nTime: ${time}`
    });
    res.json({ success: true, message: "Issue reported successfully." });
  } catch (error) {
    console.error("Failed to send issue report:", error);
    res.status(500).json({ success: false, message: "Failed to send report." });
  }
});

// 4. Health Check Endpoint
app.get("/health", (req, res) => {
  const isUp = mongoose.connection.readyState === 1;
  res.status(isUp ? 200 : 503).json({
    status: isUp ? "UP" : "DOWN",
    timestamp: new Date()
  });
});

const landingCache = new Map();
const LANDING_TTL_MS = 5 * 60 * 1000;

app.get("/", async (req, res) => {
  // the home page is the same for everyone and holds no session data, so the CDN may keep it for a few minutes
  // (only for visitors without a session cookie; a signed-in visitor's page may carry their own tokens)
  res.set("Cache-Control", req.headers.cookie ? "private, no-cache" : "public, max-age=0, s-maxage=300, stale-while-revalidate=86400");
  try {
    const User = require("./models/User");
    const Batch = require("./models/Batch");
    
    const startYearOf = (y) => parseInt(y.split("-")[0]);
    const loadTop = async (year) => {
      const batchIds = await Batch.find({ academicYear: year }).distinct('_id');
      const top = await User.find({ batch: { $in: batchIds } })
        .sort({ points: -1 })
        .limit(3)
        .select('studentName points profilePhoto')
        .lean();
      return top;
    };

    // Cached for a few minutes per server instance: this is the public home page, and the
    // leaderboard does not need to be real-time.
    const cached = landingCache.get('top');
    let topStudents, targetYear;
    if (cached && Date.now() - cached.at < LANDING_TTL_MS && cached.year === req.currentAcademicYear) {
      ({ topStudents } = cached);
    } else {
      // The page must come up even when the database is slow or down (a crawler or a cold start should never wait on it):
      // give the connection two seconds, then show the last known leaderboard, or none.
      if (![1, 2].includes(mongoose.connection.readyState)) {
        try {
          await Promise.race([connectDB(), new Promise((_, rej) => setTimeout(() => rej(new Error("database not ready")), 2000))]);
        } catch (e) {
          return res.render("index", { topStudents: cached ? cached.topStudents : [] });
        }
      }
      targetYear = req.currentAcademicYear;
      let top = await loadTop(targetYear);
      // If nobody has any points yet this year, fall back to last year's leaderboard
      if (!top.some(st => st.points > 0)) {
        const startYear = startYearOf(targetYear);
        targetYear = `${startYear - 1}-${String(startYear).slice(2)}`;
        top = await loadTop(targetYear);
      }
      topStudents = top.map((st, index) => ({
        rank: index + 1,
        // Public page: first name and the initial of the last name only ("Aarav S."), and no photo.
        name: (() => { const w = String(st.studentName || "").trim().split(/\s+/); return w.length > 1 ? `${w[0]} ${w[w.length - 1][0].toUpperCase()}.` : w[0]; })(),
        score: typeof st.points === "number" ? st.points : 0,
        year: targetYear
      }));
      landingCache.set('top', { at: Date.now(), year: req.currentAcademicYear, topStudents });
    }

    res.render("index", { topStudents });
  } catch (err) {
    console.error("Error loading landing page leaderboard:", err);
    res.render("index", { topStudents: [] });
  }
});

app.post("/contact", contactLimiter, async (req, res) => {
  const body = req.body || {};
  // Plain strings only, single line where it matters, sensible lengths. The email must be ONE real-looking address: it is
  // used as reply-to and gets a confirmation mail, so a list of addresses or a header-injection string must never get through.
  // Hidden field that real visitors never fill: a bot that does gets a normal-looking reply and nothing is sent.
  if (typeof body.website === "string" && body.website.trim()) return res.json({ ok: true });
  const oneLine = (v, n) => (typeof v === "string" ? v.replace(/[\r\n\t]+/g, " ").trim().slice(0, n) : "");
  const name = oneLine(body.name, 100);
  const email = oneLine(body.email, 254);
  const phone = oneLine(body.phone, 30);
  const role = oneLine(body.role, 40);
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 3000) : "";
  if (!name || !email || !message) {
    return res.status(400).json({ error: "Name, email, and message are required." });
  }
  if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(email)) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }

  if (!process.env.CONTACT_EMAIL_USER || !process.env.CONTACT_EMAIL_PASS) {
    return res.status(500).json({ error: "Email service is not configured." });
  }

  const toAddress = process.env.CONTACT_EMAIL_TO || process.env.CONTACT_EMAIL_USER;
  const subject = `Inquiry: Tuition Hub Education Centre - ${name}${role ? ` (${role})` : ""}`;
  const bodyText = [
    `Name: ${name}`,
    `Email: ${email}`,
    `Phone: ${phone || ""}`,
    `Role: ${role || ""}`,
    "",
    message,
  ].join("\n");

  // Visitors type these fields, so escape them before they go into an HTML email.
  const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const htmlContent = `
<div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #eaeaea; border-radius: 8px; overflow: hidden;">
  <div style="background-color: #f8f9fa; padding: 25px 20px; border-bottom: 1px solid #eaeaea; text-align: center;">
    <img src="cid:tuitionhublogo" alt="Tuition Hub Logo" style="height: 50px; margin-bottom: 15px; display: inline-block;">
    <h2 style="margin: 0; color: #333; font-size: 20px; font-weight: 600;">New Inquiry Received</h2>
  </div>
  <div style="padding: 30px;">
    <table style="width: 100%; border-collapse: collapse;">
      <tr>
        <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0; width: 30%; color: #666; font-weight: 600;">Name</td>
        <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0; color: #333;">${esc(name)}</td>
      </tr>
      <tr>
        <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0; color: #666; font-weight: 600;">Email</td>
        <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0; color: #333;"><a href="mailto:${esc(email)}" style="color: #7c3aed; text-decoration: none;">${esc(email)}</a></td>
      </tr>
      <tr>
        <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0; color: #666; font-weight: 600;">Phone</td>
        <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0; color: #333;">${esc(phone) || 'N/A'}</td>
      </tr>
      <tr>
        <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0; color: #666; font-weight: 600;">Role</td>
        <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0; color: #333;">${esc(role) || 'N/A'}</td>
      </tr>
    </table>
    <div style="margin-top: 25px;">
      <p style="margin: 0 0 10px; color: #666; font-weight: 600;">Message:</p>
      <div style="background-color: #f8f9fa; padding: 15px; border-radius: 6px; color: #333; line-height: 1.6; border: 1px solid #eaeaea;">
        ${esc(message).replace(/\n/g, '<br>')}
      </div>
    </div>
  </div>
</div>
  `;

  try {
    await contactTransport.sendMail({
      from: `"Tuition Hub Education Centre" <${process.env.CONTACT_EMAIL_USER}>`,
      replyTo: email,
      to: toAddress,
      subject,
      text: bodyText,
      html: htmlContent,
      attachments: [{
        filename: 'logo.png',
        path: require('path').join(__dirname, 'public', 'images', 'logo.png'),
        cid: 'tuitionhublogo'
      }]
    });

    // Send confirmation back to the person who inquired
    try {
      const messagePreview = message.length > 80 ? `${message.slice(0, 80).trim()}...` : message;
      await sendContactConfirmation(email, name, messagePreview);
    } catch (confirmErr) {
      console.error("Confirmation email failed (non-critical):", confirmErr);
    }

    return res.json({ ok: true });
  } catch (err) {
    console.error("Contact email failed:", err);
    return res.status(500).json({ error: "Failed to send message. Please call us directly." });
  }
});

// =====================
//     Student Routes
// =====================

// Mount Routes
const publicRoutes = require('./routes/publicRoutes');
const studentRoutes = require('./routes/studentRoutes');
const teacherRoutes = require('./routes/teacherRoutes');

// API Routes
const apiAuthRoutes = require('./routes/api/authRoutes');
const apiStudentRoutes = require('./routes/api/studentRoutes');
const apiTeacherRoutes = require('./routes/api/teacherRoutes');

// Enable CORS for all API routes (required for mobile/web app communication)
app.use('/api', cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-academic-year']
}));

// IMPORTANT: Vercel serverless cold starts need to ensure DB connection before handling API requests
app.use('/api', ensureDBConnection);

// Scheduled job (Vercel Cron calls this with "Authorization: Bearer <CRON_SECRET>").
// 18:30 UTC is midnight in India. Fails closed if CRON_SECRET is not set.
app.get('/api/cron/exam-reminders', require('./utils/catchAsync')(async (req, res) => {
  const secret = process.env.CRON_SECRET;
  const given = String(req.headers.authorization || '');
  const expected = `Bearer ${secret}`;
  const ok = secret && given.length === expected.length &&
    require('crypto').timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!ok) return res.status(401).json({ error: 'Unauthorized' });
  const result = await require('./services/cronService').runExamReminders();
  res.json({ success: true, ...result });
}));

// Razorpay -> server payment notification (signature-verified inside the handler; CSRF-exempt like all /api paths)
app.post('/api/webhooks/razorpay', require('./utils/catchAsync')(require('./controllers/student/feeController').razorpayWebhook));

const appVersionRouter = require('./routes/api/appVersionRoutes');
// Views can read `appInfo` (latest version, APK link) without each route passing it in.
Object.defineProperty(app.locals, 'appInfo', { get: () => appVersionRouter.readInfo(), enumerable: true });
// One error shape for the phone app and website: an error reply always carries both `error` and `message`, whichever one the route wrote.
app.use('/api/v1', (req, res, next) => {
  const json = res.json.bind(res);
  res.json = (body) => {
    if (body && typeof body === 'object' && !Array.isArray(body) && (res.statusCode >= 400 || body.success === false)) {
      if (typeof body.error === 'string' && body.message === undefined) body.message = body.error;
      else if (typeof body.message === 'string' && body.error === undefined) body.error = body.message;
    }
    return json(body);
  };
  next();
});
app.use('/api/v1/app-version', appVersionRouter);
app.use('/api/v1/auth', apiAuthRoutes);
app.use('/api/v1/student', apiStudentRoutes);
app.use('/api/v1/teacher', apiTeacherRoutes);
app.use('/api/v1/staff', require('./routes/api/staffRoutes'));
app.use('/api/v1/student-web', require('./routes/api/studentWebRoutes'));

app.use(publicRoutes);
app.use(studentRoutes);
app.use(teacherRoutes);

// ======== ERROR HANDLING MIDDLEWARE ========

// 404 Error Handler - Route not found
app.use((req, res) => {
  res.status(404).render('error/404', {
    url: req.originalUrl,
    method: req.method
  });
});

// CSRF Error Handler
app.use((err, req, res, next) => {
  if (err.code === 'EBADCSRFTOKEN') {
    if (req.originalUrl.startsWith('/api/') || req.headers.accept?.includes('application/json')) {
      return res.status(403).json({ success: false, message: 'Your session expired. Please refresh the page and try again.' });
    }
    return res.status(403).render('error/403', { safeMessage: 'Your session expired or the form was out of date. Please go back, refresh the page and try again.' });
  }
  next(err);
});

// 500 Error Handler - General server errors
app.use((err, req, res, next) => {
  // In production log the message and where it happened, not the whole error object
  // (full objects can carry request bodies, query text and personal data into the logs).
  if (process.env.NODE_ENV === 'production') {
    console.error('❌ Server Error:', err && err.name, '-', err && err.message, '-', req.method, req.path);
  } else {
    console.error('❌ Server Error:', err);
  }
  const isDev = process.env.NODE_ENV !== 'production';

  if (err.name === 'CastError' || err.name === 'ValidationError') {
    return res.status(400).render('error/500', {
      error: isDev ? err : {},
      message: "Database Error: Invalid data format or missing required fields."
    });
  }

  // Raw exception text (database and driver messages) only in development, or when the error is marked safe to show.
  res.status(err.status || 500).render('error/500', {
    error: isDev ? err : {},
    message: (isDev || err.expose) ? (err.message || 'Internal Server Error') : 'Something went wrong on our side. Please try again in a moment.'
  });
});

// 5. Graceful Shutdown
let server;
const { initCronJobs } = require('./services/cronService');

if (process.env.NODE_ENV !== "production") {
  const PORT = process.env.PORT || 3000;
  server = app.listen(PORT, () => {
    console.log(`✅ Server listening on http://localhost:${PORT}`);
    // Connect to Database immediately on startup
    connectDB().catch(err => console.error("Database connection failed on startup:", err));
    initCronJobs();
  });
} else {
  const PORT = process.env.PORT || 80;
  server = app.listen(PORT, () => {
    console.log(`✅ Production server listening on port ${PORT}`);
    // Connect to Database immediately on startup
    connectDB().catch(err => console.error("Database connection failed on startup:", err));
    initCronJobs();
  });
}

const shutdown = () => {
  console.log('SIGTERM/SIGINT received, shutting down gracefully');
  if (server) {
    server.close(async () => {
      console.log('HTTP server closed');
      await mongoose.connection.close(false);
      console.log('MongoDB connection closed');
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

module.exports = app;
