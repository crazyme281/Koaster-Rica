# Koaster Rica (Ionic React + Supabase)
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
