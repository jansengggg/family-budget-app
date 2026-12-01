# Family Budget — cloud-ready MVP

## Run locally
From this folder run `python -m http.server 8000` then open http://localhost:8000. Empty config runs a browser-only demo. Do not enter real financial data in demo mode on shared devices.

## Deploy with Supabase + Vercel
1. Create a new Supabase project. Run schema.sql once in the SQL Editor. It creates workspaces, single-use invitations, records, row-level security and Realtime publication.
2. Copy your Supabase project URL and public anon or publishable key into config.js. NEVER use the service-role or secret key. Keep email confirmation enabled. Configure SMTP for reliable signup emails.
3. Upload this folder to a private GitHub repository. Import into Vercel using framework preset Other, no build command, output directory `.`. Or use any HTTPS static host. Set Supabase Auth Site URL and allowed redirects to your production HTTPS URL.
4. Register and verify each family member's email. First user creates family; in Family, generate a seven-day single-use invitation and share privately. Other user registers and joins using the code. Select workspace in the header.
5. Before using actual financial data, test with two separate accounts: add/edit/delete records and confirm both screens update; create an unrelated family and verify it cannot access your records. Test expired/reused invitations, balance calculations, PHP conversions and monthly reports. Set up backups.
6. Use Add to Home Screen / Install App on a supported phone or desktop browser. Internet is required for cloud mode.

## Accounting
Opening balance is positive for assets, negative for credit debt. Repay credit cards using a transfer from debit to credit, not a new expense. Transfers require identical currencies. PHP expenses require a captured PHP-per-AED rate. Reconciliation adjusts opening balance without adding a spending transaction. Recurring bills/subscriptions are templates; manually confirm and edit each actual payment. Never enter full card numbers, PINs, CVVs or bank passwords.

## Limitations
- Family records are shared; all members can edit/delete them. Admin-only invite creation. No private accounts, viewer roles, audit trail, member removal UI, automated reminders or password reset UI yet.
- No direct bank connection. Balances reflect manual entries.
- ExchangeRate-API open endpoint provides daily-updated indicative rates, not tick-by-tick FX. Attribution: https://www.exchangerate-api.com
- Cloud deployment and database integration have not been verified against a live Supabase project. Schema uses JSON records for MVP flexibility; business validation is mostly client-side. Production use requires stronger server-side validation, audit logs, concurrency safeguards and security testing. Concurrent edits may overwrite each other; recurring duplicate prevention is UI-only.
- Supabase JS CDN dependency pinned at 2.49.4. Review before production. No offline cloud data access.
