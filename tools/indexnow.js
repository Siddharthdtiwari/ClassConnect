// Run after a deployment:  node tools/indexnow.js
// Sends every URL in the live sitemap to IndexNow (Bing and others). Google does not use IndexNow.
const HOST = 'tuitionhub.vercel.app';
const KEY = 'b198a57f6e2e6c6a968af4dd76180a51';

(async () => {
  const xml = await (await fetch(`https://${HOST}/sitemap.xml`)).text();
  const urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList })
  });
  console.log(`Sent ${urlList.length} URLs: HTTP ${res.status}`);
})();
