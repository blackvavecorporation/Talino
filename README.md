# Talino

Next.js Pages Router, React, Tailwind CSS and Node.js API routes with SQLite.

Job seekers submit one profile per email. The team manually reviews profiles, contacts candidates by email and obtains permission before sharing with a referral partner. No referral, interview or job is guaranteed.

Run with Node 24 using npm run build followed by npm start (or npm run dev for development). Open http://127.0.0.1:3001 and use Login with the generated private data/admin-key.txt. Keep data/ private. SQLite stores profiles and messages locally. Confirm identity before acting on contact requests. Email delivery and matching are manual.

Run npm test for isolated API checks.

Before public launch configure HTTPS and ORIGIN, trusted proxy rate limits, individual staff authentication, verified emails, privacy and retention rules, encrypted storage and backups. Review security and mobile accessibility. Replace the Careers placeholder when openings are available.


## Cloudflare

Run npm run build:cloud then npx wrangler deploy. The Worker uses D1 for profiles, messages and hashed sessions. The live team login uses data/cloud-admin-key.txt. Only its SHA-256 digest belongs in the ADMIN_HASH Worker secret. Never commit or send the key. Run node cloud-check.mjs for a live synthetic test.

Until R2 is enabled, compressed PDFs are stored in D1 in 1 MB parts. Monitor D1 capacity. When R2 is active, create a private talino-resumes bucket and bind RESUMES in wrangler.json. Existing D1 PDFs remain readable. Never expose the bucket publicly. Local SQLite data is separate.
