const express = require('express');
const router = express.Router();
const { SITE, BANDS, PAGES } = require('../utils/seoPages');

// Static, DB-free marketing pages. They are deliberately registered without
// ensureDBConnection so a cold MongoDB connection can never make them 500 for a crawler.
PAGES.forEach((page) => {
  router.get(`/${page.slug}`, (req, res) => {
    // /Tuition-In-Marol... or a trailing slash: one address per page (permanent redirect to the canonical one)
    if (req.path !== `/${page.slug}`) return res.redirect(301, `/${page.slug}`);
    res.set('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
    res.render('seo/landing', {
      page,
      site: SITE,
      bands: page.bands.map((k) => BANDS[k]),
      siblings: PAGES.filter((p) => p.slug !== page.slug)
    });
  });
});

// Plain privacy notice (no database, no login): what the inquiry form and the public home page do with names and marks.
router.get('/privacy', (req, res) => {
  res.set('Cache-Control', 'public, max-age=300, s-maxage=3600');
  res.type('html').send(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Privacy | Tuition Hub Education Centre</title><meta name="description" content="How Tuition Hub Education Centre uses the details you send through the inquiry form, and what the public home page shows.">
<link rel="canonical" href="${SITE.baseUrl}/privacy">
<style>body{font-family:system-ui,Segoe UI,Arial,sans-serif;max-width:720px;margin:40px auto;padding:0 20px;line-height:1.65;color:#1b1b22}h1{font-size:1.7rem}h2{font-size:1.1rem;margin-top:1.8em}a{color:#4b2d84}</style></head><body>
<p><a href="/">&larr; Tuition Hub</a></p>
<h1>Privacy</h1>
<h2>The inquiry form</h2>
<p>When you use the inquiry form we receive your name, email, phone number (if you give it), your role and your message. We use them only to reply to you. We do not sell them or use them for advertising. You will get one confirmation email at the address you typed.</p>
<h2>The public home page</h2>
<p>The home page shows a list of top students: first name, the first letter of the surname, and their points. It is meant to celebrate results. If you would like a child's entry removed, tell the centre and it will be taken off.</p>
<h2>Student and teacher logins</h2>
<p>Students, parents and teachers log in to see marks, attendance, fees and materials. Only the centre's staff and the student's own login can see that information. Fee receipts can be opened by anyone who has the receipt link, so share it only with people you trust.</p>
<h2>Cookies and tracking</h2>
<p>We use a cookie only to keep you logged in. We do not run advertising or analytics trackers. Fonts on some pages load from Google Fonts, so Google's servers can see your IP address when a page opens.</p>
<h2>Contact</h2>
<p>Questions or requests: call +91 9967466955 or use the inquiry form on the <a href="/#contact">home page</a>.</p>
</body></html>`);
});

// Short, memorable link for the QR code / WhatsApp message asking parents for a Google review.
// Set GOOGLE_REVIEW_URL to the "Get more reviews" link from the Business Profile dashboard.
router.get('/review', (req, res) => {
  const target = process.env.GOOGLE_REVIEW_URL || 'https://www.google.com/maps?cid=10829597217759303032';
  res.redirect(302, target);
});

module.exports = router;
