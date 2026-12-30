# Tools

One-off scripts. They use `MONGODB_URI` from `.env`, so they talk to the **real database**. Every script that changes data is a dry run unless you add `--apply`.

| Script | What it does | Changes data? |
|---|---|---|
| `dedupe-scores.js` | Finds duplicate marks (same test and student). `--apply` keeps the newest and deletes the rest | Only with `--apply` |
| `backfill-notified.js` | One-off, run once after the "Email marks" button shipped; marks old scores as already emailed | Only with `--apply` |
| `indexnow.js` | After a deploy, sends every sitemap URL to IndexNow (Bing and others) | No (sends URLs to a search engine) |

Local test runs that must never touch real data use `tests/e2e/` instead (it blanks `.env` and uses a throw-away database).
