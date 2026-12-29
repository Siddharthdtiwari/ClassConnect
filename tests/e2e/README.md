# End-to-end checks for the React app

Runs the real controllers and API routes against a throwaway local MongoDB. Nothing in `.env` is used: every key it
defines is blanked by name first, and Razorpay/Cloudinary/mail keys are fake or empty, so no real database, payment or
email can be reached.

1. Start a local mongod on port 27999 with an empty data folder (any MongoDB 6+ binary):
   `mongod --port 27999 --bind_ip 127.0.0.1 --dbpath <empty folder>`
2. Build the client: `npm run build:client`
3. Start the server: `node tests/e2e/server.js`  (env: `E2E_PORT` default 3100, `E2E_MONGO_PORT` default 27999)
4. Visit every page and fail on errors: `py tests/e2e/smoke.py`  (needs Python + Playwright; `E2E_URL` to change the address)

Seeded logins, password `password123`: owner `OWN1`, admin `ADM1`, students `TH100` `TH101` `TH102`.
The two Solutions pages are skipped by the pass/fail check because they need an external service.
Unit tests for the URL mapping and the page-script compiler: `npm --prefix client test`.
