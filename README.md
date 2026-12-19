# Koastal Rica (Ionic React + Supabase)
1. npm install
2. copy .env.example to .env, add Supabase URL and anon key
3. npm run dev

Map table names (issues, articles, manuscripts) to your schema in src/lib/supabase.ts.

## Database (Supabase)
Apply `supabase/migrations/*.sql` (CLI: `supabase link --project-ref <ref> && supabase db push`, or paste into the SQL editor).
Promote the first administrator (run in the SQL editor after that person registers):
`insert into public.user_roles(user_id, role) select id, 'admin' from auth.users where email = 'you@example.org';`
Add reviewers/editors the same way (role `reviewer` / `editor`). Auth settings: enable email confirmation, set Site URL and add `/login` and `/reset-password` to Redirect URLs.
Never put the service_role key in this app. `.env` holds only the project URL and publishable key.

## Publishing portal (publisher homepage + per-journal navigation)
Apply `supabase/migrations/20261216000000_publishing_portal.sql` after the earlier migrations. It is additive: existing issues, articles and manuscripts are attached to a seeded `koastal-rica` journal, and the submit / review / publish workflow is unchanged.

Public routes: `/` publisher homepage, `/journals`, `/journals/:slug` (+ `/aims-and-scope`, `/indexing`, `/instructions-for-authors`, `/apc`, `/statistics`, `/news`, `/history`, `/awards`, `/editorial-board`, `/articles?list=latest|viewed|downloaded|cited|review|research|accepted|special`, `/sections`, `/collections`, `/collections/:id`, `/archive`, `/policies`), `/search`, `/advanced-search`, `/articles/:id`, `/journal-finder`, `/editorial-process`, `/news`, `/news/:id`, `/about`.

Admin (`/admin`) new tabs: Homepage, Journals, Journal information, Editorial boards, Indexing (indexing + archiving), APC (fees, payments/waivers, audit log), Articles, Sections, Collections, News, Statistics; the Issues tab is now "Volumes & issues" with a journal selector and archive toggle.

Nothing is pre-filled with invented data: indexing, editorial boards, APC, awards, news and citations stay empty until staff add verified records. Statistics are calculated by `public_statistics()` from database rows (views and downloads are counted when readers open or download an article).

## Journal directory, recommendations, editorial process and invoices
Apply `supabase/migrations/20261217000000_directory_invoices_media.sql` after the portal migration (both are already applied on the live Koastal Rica Supabase project).

- `/journals`: directory with table/card views (remembered), search by name, ISSN, subject or keywords, advanced filters, category and verified-indexing browsing, server-side pagination, journal profile pages with a Submit Manuscript button.
- `/journal-finder` ("Publish with Us"): recommendations ranked by subject relevance only (database text matching on journal scope, never impact factor). Requests are logged without manuscript text; Admin > Recommendations shows how they perform.
- `/submit?journal=<id>`: the submit form now requires a journal (only active journals accept submissions).
- `/editorial-process` and `/journals/:slug/editorial-process`: stages are edited in Admin > Editorial process (platform default, or per journal).
- Images (journal logos, editor photos, news images, invoice logo) are uploaded to the public `media` storage bucket from Admin; only staff can upload.
- Invoices (`/invoices`, Admin > Invoices): receipt-style invoice, numbered YY-MM-NNN, printable to PDF. Set the company, bank details and default service lines in Admin > Invoices > Company, payment and default lines. When a journal is published and a default line exists, an invoice is created automatically for the journal's publisher account (set "Publisher account" on the journal).

Note: the home page (`/`) keeps the journal's original wording; the search bar, statistics, shortcuts, news and journals sections were added around it. The journal's own page is at `/journals/koastal-rica`.
