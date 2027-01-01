# Talino

Next.js Pages Router, React, Tailwind CSS and Node.js API routes with SQLite.

Job seekers submit one profile per email. The team manually reviews profiles, contacts candidates by email and obtains permission before sharing with a referral partner. No referral, interview or job is guaranteed.

Run with Node 24 using npm run build followed by npm start (or npm run dev for development). Open http://127.0.0.1:3001 and use Login with the generated private data/admin-key.txt. Keep data/ private. SQLite stores profiles and messages locally. Confirm identity before acting on contact requests. Email delivery and matching are manual.

Run npm test for isolated API checks.

Before public launch configure HTTPS and ORIGIN, trusted proxy rate limits, individual staff authentication, verified emails, privacy and retention rules, encrypted storage and backups. Review security and mobile accessibility. Replace the Careers placeholder when openings are available.


## Cloudflare

Run npm run build:cloud then npx wrangler deploy. The Worker uses D1 for profiles, messages and hashed sessions. The live team login uses data/cloud-admin-key.txt. Only its SHA-256 digest belongs in the ADMIN_HASH Worker secret. Never commit or send the key. Run node cloud-check.mjs for a live synthetic test.

Until R2 is enabled, compressed PDFs are stored in D1 in 1 MB parts. Monitor D1 capacity. When R2 is active, create a private talino-resumes bucket and bind RESUMES in wrangler.json. Existing D1 PDFs remain readable. Never expose the bucket publicly. Local SQLite data is separate.

## Candidate portal

Run portal.sql once against the same D1 database before deploying. Local SQLite initializes the tables on startup. Run npm test and node responsive-check.mjs after a local production build.

New applicants receive their private key once. In Team login → Jobs, memberships & support, verify control of the registered email before replacing a key. Provide the replacement privately to the verified address. Never put a key in contact messages. Replacement invalidates the old session.

Publish HTTPS openings with comma-separated skills. Review eligibility before sending email drafts. Removing an opening also removes its tracking history. Verify the amount, currency, receipt and candidate identity before activating a membership. Record a referral payout only after actually paying it. Totals reflect recorded activations on retained accounts, not accounting records. Profile deletion also deletes associated records.

Optional Worker configuration (keep secrets outside Git)

- PAYMENT_LINK — hosted ₹999 Razorpay page on pages.razorpay.com or rzp.io. Activation is manual.
- SUPPORT_PHONE — WhatsApp number with country code, digits only. Opens chat, no automatic sends.
- COACH_URL, COACH_MODEL and secret COACH_TOKEN — HTTPS chat completions endpoint, model ID and bearer credential. Before enabling, review provider data handling and update the privacy notice with provider and retention details. The basic checklist runs in the browser.
- UPSTASH_REDIS_REST_URL and secret UPSTASH_REDIS_REST_TOKEN — optional shared rate limits.
