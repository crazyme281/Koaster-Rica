-- Koaster Rica core schema, RLS, workflow functions and storage. Apply with `supabase db push` or the SQL editor.
create schema if not exists private;
grant usage on schema private to authenticated;
create type public.app_role as enum ('author','reviewer','editor','admin');
create type public.manuscript_status as enum ('submitted','initial_screening','under_review','revision_required','accepted','rejected','published');
create type public.review_recommendation as enum ('accept','minor_revision','major_revision','reject');

create table public.profiles(
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null default '', affiliation text,
 orcid text check (orcid is null or orcid ~ '^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$'), country text,
 preferred_language text not null default 'en' check (preferred_language in ('en','fr')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.user_roles(user_id uuid not null references auth.users(id) on delete cascade, role public.app_role not null, primary key(user_id, role));
create table public.journal_settings(key text primary key, value jsonb not null, updated_at timestamptz not null default now());
create table public.issues(id uuid primary key default gen_random_uuid(), volume int not null, number int not null, year int not null,
 title_en text not null, title_fr text, description_en text, description_fr text, cover_path text,
 status text not null default 'draft' check (status in ('draft','published')), published_at timestamptz, unique(volume, number));
create table public.manuscripts(id uuid primary key default gen_random_uuid(),
 author_id uuid not null references public.profiles(id) on delete restrict,
 title_en text not null, title_fr text not null, abstract_en text not null, abstract_fr text not null,
 keywords text[] not null default '{}', language text not null default 'en' check (language in ('en','fr')), category text, cover_letter text,
 status public.manuscript_status not null default 'submitted', revision_round int not null default 0,
 declaration_originality boolean not null, declaration_coi boolean not null, coi_details text, author_consent boolean not null,
 submitted_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check (declaration_originality and declaration_coi and author_consent));
create table public.manuscript_authors(id uuid primary key default gen_random_uuid(),
 manuscript_id uuid not null references public.manuscripts(id) on delete cascade, position int not null default 1,
 full_name text not null, email text not null, affiliation text, orcid text, is_corresponding boolean not null default false);
create unique index one_corresponding_author on public.manuscript_authors(manuscript_id) where is_corresponding;
create table public.manuscript_files(id uuid primary key default gen_random_uuid(),
 manuscript_id uuid not null references public.manuscripts(id) on delete cascade,
 kind text not null check (kind in ('manuscript','cover_letter','revision','response')),
 path text not null unique, original_name text, size_bytes bigint check (size_bytes <= 15728640), round int not null default 0,
 uploaded_by uuid references public.profiles(id), created_at timestamptz not null default now());
create table public.articles(id uuid primary key default gen_random_uuid(),
 manuscript_id uuid unique references public.manuscripts(id) on delete set null,
 issue_id uuid references public.issues(id) on delete set null,
 title_en text not null, title_fr text, abstract_en text, abstract_fr text, keywords text[] not null default '{}',
 authors_text text not null, category text, doi text unique check (doi is null or doi ~ '^10\.\d{4,9}/\S+$'),
 pdf_path text, first_page int, last_page int, published_at timestamptz not null default now());
create table public.reviewer_assignments(id uuid primary key default gen_random_uuid(),
 manuscript_id uuid not null references public.manuscripts(id) on delete cascade,
 reviewer_id uuid not null references public.profiles(id) on delete cascade, assigned_by uuid references public.profiles(id),
 round int not null default 0, status text not null default 'invited' check (status in ('invited','accepted','declined','completed')),
 due_date date, created_at timestamptz not null default now(), unique(manuscript_id, reviewer_id, round));
create table public.reviews(id uuid primary key default gen_random_uuid(),
 assignment_id uuid not null unique references public.reviewer_assignments(id) on delete cascade,
 manuscript_id uuid not null references public.manuscripts(id) on delete cascade,
 reviewer_id uuid not null references public.profiles(id),
 originality int check (originality between 1 and 5), methodology int check (methodology between 1 and 5),
 clarity int check (clarity between 1 and 5), significance int check (significance between 1 and 5),
 recommendation public.review_recommendation not null, comments_to_author text not null, confidential_comments text,
 submitted_at timestamptz not null default now());
create table public.editorial_decisions(id uuid primary key default gen_random_uuid(),
 manuscript_id uuid not null references public.manuscripts(id) on delete cascade, editor_id uuid references public.profiles(id),
 decision text not null check (decision in ('accept','reject','revision_required')), comments_to_author text, created_at timestamptz not null default now());
create table public.editorial_comments(id uuid primary key default gen_random_uuid(),
 manuscript_id uuid not null references public.manuscripts(id) on delete cascade, author_id uuid references public.profiles(id),
 body text not null, created_at timestamptz not null default now());
create table public.manuscript_status_history(id uuid primary key default gen_random_uuid(),
 manuscript_id uuid not null references public.manuscripts(id) on delete cascade,
 from_status public.manuscript_status, to_status public.manuscript_status not null,
 changed_by uuid references public.profiles(id), note text, created_at timestamptz not null default now());
create table public.notifications(id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade, type text not null, title text not null, body text,
 manuscript_id uuid references public.manuscripts(id) on delete cascade, read boolean not null default false,
 email_sent_at timestamptz, created_at timestamptz not null default now());

create index on public.manuscripts(author_id); create index on public.manuscripts(status);
create index on public.manuscript_authors(manuscript_id); create index on public.manuscript_files(manuscript_id);
create index on public.articles(issue_id); create index on public.reviewer_assignments(reviewer_id);
create index on public.reviews(manuscript_id); create index on public.editorial_decisions(manuscript_id);
create index on public.editorial_comments(manuscript_id); create index on public.manuscript_status_history(manuscript_id);
create index on public.notifications(user_id, read);

create function private.has_role(r public.app_role) returns boolean language sql stable security definer set search_path = '' as
$$ select exists(select 1 from public.user_roles where user_id = (select auth.uid()) and role = r) $$;
create function private.is_staff() returns boolean language sql stable security definer set search_path = '' as
$$ select exists(select 1 from public.user_roles where user_id = (select auth.uid()) and role in ('editor','admin')) $$;
create function private.owns(ms uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists(select 1 from public.manuscripts where id = ms and author_id = (select auth.uid())) $$;
create function private.is_reviewer_of(ms uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists(select 1 from public.reviewer_assignments where manuscript_id = ms and reviewer_id = (select auth.uid()) and status <> 'declined') $$;

create function private.touch() returns trigger language plpgsql set search_path = '' as $$ begin new.updated_at = now(); return new; end $$;
create trigger t_touch_profiles before update on public.profiles for each row execute function private.touch();
create trigger t_touch_ms before update on public.manuscripts for each row execute function private.touch();

create function private.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 insert into public.profiles(id, full_name, preferred_language)
 values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), case when new.raw_user_meta_data->>'preferred_language' = 'fr' then 'fr' else 'en' end);
 insert into public.user_roles(user_id, role) values (new.id, 'author');
 return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();

create function private.guard_manuscript() returns trigger language plpgsql set search_path = '' as $$
begin
 if new.author_id <> old.author_id then raise exception 'author cannot be changed'; end if;
 if (new.status <> old.status or new.revision_round <> old.revision_round) and coalesce(current_setting('app.rpc', true), '') <> 'on' then
  raise exception 'status changes must use the workflow functions'; end if;
 return new;
end $$;
create trigger t_guard_ms before update on public.manuscripts for each row execute function private.guard_manuscript();

create function private.set_status(ms uuid, to_s public.manuscript_status, note text) returns void language plpgsql security definer set search_path = '' as $$
declare cur public.manuscript_status; a uuid;
begin
 select status, author_id into cur, a from public.manuscripts where id = ms for update;
 if not found then raise exception 'manuscript not found'; end if;
 perform set_config('app.rpc', 'on', true);
 update public.manuscripts set status = to_s where id = ms;
 perform set_config('app.rpc', 'off', true);
 insert into public.manuscript_status_history(manuscript_id, from_status, to_status, changed_by, note) values (ms, cur, to_s, (select auth.uid()), note);
 insert into public.notifications(user_id, type, title, body, manuscript_id) values (a, 'status_' || to_s::text, 'Manuscript status: ' || to_s::text, note, ms);
end $$;

create function public.transition_manuscript(p_id uuid, p_to public.manuscript_status, p_note text default null) returns void language plpgsql security definer set search_path = '' as $$
declare cur public.manuscript_status;
begin
 if not private.is_staff() then raise exception 'forbidden'; end if;
 select status into cur from public.manuscripts where id = p_id;
 if (cur::text, p_to::text) not in (('submitted','initial_screening'),('initial_screening','under_review'),('initial_screening','rejected')) then
  raise exception 'transition % -> % not allowed', cur, p_to; end if;
 perform private.set_status(p_id, p_to, p_note);
end $$;

create function public.record_decision(p_id uuid, p_decision text, p_comments text default null) returns void language plpgsql security definer set search_path = '' as $$
declare cur public.manuscript_status;
begin
 if not private.is_staff() then raise exception 'forbidden'; end if;
 select status into cur from public.manuscripts where id = p_id;
 if cur <> 'under_review' then raise exception 'decision requires status under_review'; end if;
 if p_decision not in ('accept','reject','revision_required') then raise exception 'invalid decision'; end if;
 insert into public.editorial_decisions(manuscript_id, editor_id, decision, comments_to_author) values (p_id, (select auth.uid()), p_decision, p_comments);
 perform private.set_status(p_id, case p_decision when 'accept' then 'accepted' when 'reject' then 'rejected' else 'revision_required' end::public.manuscript_status, p_comments);
end $$;

create function public.resubmit_revision(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
 if not private.owns(p_id) then raise exception 'forbidden'; end if;
 if (select status from public.manuscripts where id = p_id) <> 'revision_required' then raise exception 'no revision requested'; end if;
 perform set_config('app.rpc', 'on', true);
 update public.manuscripts set revision_round = revision_round + 1 where id = p_id;
 perform private.set_status(p_id, 'under_review', 'Revision submitted');
end $$;

create function public.publish_manuscript(p_id uuid, p_issue uuid, p_doi text default null, p_pdf_path text default null) returns void language plpgsql security definer set search_path = '' as $$
begin
 if not private.is_staff() then raise exception 'forbidden'; end if;
 if (select status from public.manuscripts where id = p_id) <> 'accepted' then raise exception 'only accepted manuscripts can be published'; end if;
 insert into public.articles(manuscript_id, issue_id, title_en, title_fr, abstract_en, abstract_fr, keywords, authors_text, category, doi, pdf_path)
 select m.id, p_issue, m.title_en, m.title_fr, m.abstract_en, m.abstract_fr, m.keywords,
  coalesce((select string_agg(full_name, '; ' order by position) from public.manuscript_authors where manuscript_id = m.id), ''), m.category, p_doi, p_pdf_path
 from public.manuscripts m where m.id = p_id;
 perform private.set_status(p_id, 'published', 'Published');
end $$;

create function public.respond_assignment(p_id uuid, p_accept boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
 update public.reviewer_assignments set status = case when p_accept then 'accepted' else 'declined' end
 where id = p_id and reviewer_id = (select auth.uid()) and status = 'invited';
 if not found then raise exception 'assignment not available'; end if;
end $$;

create function public.author_feedback(p_id uuid) returns table(round int, recommendation public.review_recommendation, comments_to_author text) language plpgsql stable security definer set search_path = '' as $$
begin
 if not private.owns(p_id) then raise exception 'forbidden'; end if;
 return query select a.round, r.recommendation, r.comments_to_author from public.reviews r join public.reviewer_assignments a on a.id = r.assignment_id
  where r.manuscript_id = p_id and exists(select 1 from public.editorial_decisions d where d.manuscript_id = p_id) order by a.round;
end $$;

create function private.on_assignment() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 insert into public.notifications(user_id, type, title, manuscript_id) values (new.reviewer_id, 'review_invited', 'You have been invited to review a manuscript', new.manuscript_id);
 return new;
end $$;
create trigger t_assignment after insert on public.reviewer_assignments for each row execute function private.on_assignment();
create function private.on_review() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 update public.reviewer_assignments set status = 'completed' where id = new.assignment_id;
 insert into public.notifications(user_id, type, title, manuscript_id) select assigned_by, 'review_submitted', 'A review was submitted', new.manuscript_id from public.reviewer_assignments where id = new.assignment_id and assigned_by is not null;
 return new;
end $$;
create trigger t_review after insert on public.reviews for each row execute function private.on_review();

revoke execute on all functions in schema private from public, anon;
grant execute on function private.has_role, private.is_staff, private.owns, private.is_reviewer_of to authenticated;
revoke execute on function public.transition_manuscript, public.record_decision, public.resubmit_revision, public.publish_manuscript, public.respond_assignment, public.author_feedback from public, anon;
grant execute on function public.transition_manuscript, public.record_decision, public.resubmit_revision, public.publish_manuscript, public.respond_assignment, public.author_feedback to authenticated;

alter table public.profiles enable row level security; alter table public.user_roles enable row level security;
alter table public.journal_settings enable row level security; alter table public.issues enable row level security;
alter table public.manuscripts enable row level security; alter table public.manuscript_authors enable row level security;
alter table public.manuscript_files enable row level security; alter table public.articles enable row level security;
alter table public.reviewer_assignments enable row level security; alter table public.reviews enable row level security;
alter table public.editorial_decisions enable row level security; alter table public.editorial_comments enable row level security;
alter table public.manuscript_status_history enable row level security; alter table public.notifications enable row level security;

create policy profiles_read on public.profiles for select to authenticated using (id = (select auth.uid()) or private.is_staff());
create policy profiles_update on public.profiles for update to authenticated using (id = (select auth.uid()) or private.has_role('admin')) with check (id = (select auth.uid()) or private.has_role('admin'));
create policy roles_read on public.user_roles for select to authenticated using (user_id = (select auth.uid()) or private.is_staff());
create policy roles_admin_write on public.user_roles for all to authenticated using (private.has_role('admin')) with check (private.has_role('admin'));
create policy settings_public on public.journal_settings for select to anon, authenticated using (true);
create policy settings_admin on public.journal_settings for all to authenticated using (private.has_role('admin')) with check (private.has_role('admin'));
create policy issues_public on public.issues for select to anon, authenticated using (status = 'published');
create policy issues_staff on public.issues for all to authenticated using (private.is_staff()) with check (private.is_staff());
create policy articles_public on public.articles for select to anon, authenticated using (true);
create policy articles_staff on public.articles for all to authenticated using (private.is_staff()) with check (private.is_staff());
create policy ms_read on public.manuscripts for select to authenticated using (author_id = (select auth.uid()) or private.is_staff() or private.is_reviewer_of(id));
create policy ms_insert on public.manuscripts for insert to authenticated with check (author_id = (select auth.uid()) and status = 'submitted' and revision_round = 0);
create policy ms_staff_update on public.manuscripts for update to authenticated using (private.is_staff()) with check (private.is_staff());
create policy ms_admin_delete on public.manuscripts for delete to authenticated using (private.has_role('admin'));
create policy msa_read on public.manuscript_authors for select to authenticated using (private.owns(manuscript_id) or private.is_staff());
create policy msa_write on public.manuscript_authors for all to authenticated using (private.owns(manuscript_id) or private.is_staff()) with check (private.owns(manuscript_id) or private.is_staff());
create policy msf_read on public.manuscript_files for select to authenticated using (private.owns(manuscript_id) or private.is_staff() or (kind in ('manuscript','revision') and private.is_reviewer_of(manuscript_id)));
create policy msf_insert on public.manuscript_files for insert to authenticated with check ((private.owns(manuscript_id) or private.is_staff()) and uploaded_by = (select auth.uid()));
create policy ra_read on public.reviewer_assignments for select to authenticated using (reviewer_id = (select auth.uid()) or private.is_staff());
create policy ra_staff on public.reviewer_assignments for all to authenticated using (private.is_staff()) with check (private.is_staff());
create policy rv_read on public.reviews for select to authenticated using (reviewer_id = (select auth.uid()) or private.is_staff());
create policy rv_insert on public.reviews for insert to authenticated with check (reviewer_id = (select auth.uid()) and exists(select 1 from public.reviewer_assignments a where a.id = assignment_id and a.reviewer_id = (select auth.uid()) and a.status = 'accepted' and a.manuscript_id = reviews.manuscript_id));
create policy ed_read on public.editorial_decisions for select to authenticated using (private.owns(manuscript_id) or private.is_staff());
create policy ec_staff on public.editorial_comments for all to authenticated using (private.is_staff()) with check (private.is_staff());
create policy hist_read on public.manuscript_status_history for select to authenticated using (private.owns(manuscript_id) or private.is_staff());
create policy notif_read on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notif_update on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke update on public.notifications from authenticated; grant update(read) on public.notifications to authenticated;

insert into public.journal_settings(key, value) values ('journal', '{"name":"Koaster Rica","contact_email":"koasterrica@unical.edu.ng","languages":["en","fr"]}');

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types) values
 ('manuscripts','manuscripts',false,15728640,array['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
 ('articles','articles',true,15728640,array['application/pdf']);
create policy ms_files_insert on storage.objects for insert to authenticated with check (bucket_id = 'manuscripts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy ms_files_read on storage.objects for select to authenticated using (bucket_id = 'manuscripts' and ((storage.foldername(name))[1] = (select auth.uid())::text or private.is_staff()
 or ((storage.foldername(name))[3] in ('manuscript','revision') and (storage.foldername(name))[2] ~ '^[0-9a-f-]{36}$' and private.is_reviewer_of(((storage.foldername(name))[2])::uuid))));
create policy articles_files_staff on storage.objects for all to authenticated using (bucket_id = 'articles' and private.is_staff()) with check (bucket_id = 'articles' and private.is_staff());
