// Tells the phone app whether a newer version exists. Public and read-only (no user data).
// To release an update: upload the new APK anywhere with a direct link, then edit public/app/version.json
// (or set the APP_* environment variables on the host, which are used when that file is missing):
//   latest  e.g. "1.0.3"   the newest version
//   min     e.g. "1.0.0"   older versions must update before use ("" = optional update)
//   url     direct link to the APK file
//   notes   one line shown in the update prompt
//   md5     (optional) checksum of the APK; the phone refuses a download that does not match it.
//           Update it every time public/app/TuitionHub.apk is replaced:  certutil -hashfile public/app/TuitionHub.apk MD5
const express = require('express');
const fs = require('fs');
const path = require('path');
const router = express.Router();

function readInfo() {
  try {
    const raw = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'app', 'version.json'), 'utf8');
    const j = JSON.parse(raw);
    return { latest: String(j.latest || '1.0.0'), min: String(j.min || '1.0.0'), url: String(j.url || ''), notes: String(j.notes || ''), md5: String(j.md5 || '').toLowerCase() };
  } catch (e) {
    return {
      latest: process.env.APP_LATEST_VERSION || '1.0.0',
      min: process.env.APP_MIN_VERSION || '1.0.0',
      url: process.env.APP_DOWNLOAD_URL || '',
      notes: process.env.APP_UPDATE_NOTES || '',
    };
  }
}

router.get('/', (req, res) => {
  res.set('Cache-Control', 'public, max-age=300');
  const info = readInfo();
  // The phone needs a full address; the website file is stored as /app/TuitionHub.apk.
  if (info.url.startsWith('/')) info.url = `${req.get('x-forwarded-proto') || req.protocol}://${req.get('host')}${info.url}`;
  res.json(info);
});

router.readInfo = readInfo; // the home page uses this to show the download button
module.exports = router;
