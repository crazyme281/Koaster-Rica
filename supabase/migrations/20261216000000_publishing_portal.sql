-- Publishing portal: publisher homepage, journal directory, per-journal navigation pages, search, statistics, APC audit.
-- Additive only: existing tables, workflow functions and policies keep working. Apply with `supabase db push` or the SQL editor.

-- ---------------------------------------------------------------- journals
create table public.journals(
 id uuid primary key default gen_random_uuid(),
 slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 title text not null, abbreviation text, issn_print text, issn_online text,
 subject_area text, tagline text, description text, aims_scope text, instructions_for_authors text,
 history text, publishing_policies text, contact_email text, editorial_office text, logo_url text,
 open_access boolean not null default true, frequency text,
 highlights jsonb not null default '[]'::jsonb,
 status text not null default 'draft' check (status in ('draft','published','archived')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create trigger t_touch_journals before update on public.journals for each row execute function private.touch();

-- Seed the existing journal from content that already lives in the app (nothing invented: no ISSN, no frequency).
insert into public.journals(slug, title, abbreviation, subject_area, tagline, description, aims_scope, contact_email, highlights, status)
values ('koastal-rica', 'Koastal Rica International Multilingual Journal', 'Koastal Rica',
 'Modern Languages, Diplomatic Studies and Interdisciplinary Scholarship',
 'A Meeting Coast where Languages, Cultures, Disciplines, Edu-tech and Ideas Converge.',
 'An International Multilingual Journal of Interdisciplinary Scholarship',
 E'Koastal Rica is a leading international multilingual journal dedicated to advancing knowledge, fostering cross-cultural understanding and promoting innovative research across modern languages, diplomatic studies, linguistics, cultural studies and education technology.\n\nEvery article carries its title and abstract in two languages (English and French), and every manuscript goes through double-blind peer review.',
 'koastalrica@gmail.com',
 '[{"icon":"🌐","title":"Interdisciplinary Focus","text":"Bridging knowledge across disciplines."},{"icon":"📖","title":"Multilingual Scholarship","text":"Research in English and French, with a second-language abstract."},{"icon":"👥","title":"Global Community","text":"Connecting researchers worldwide."},{"icon":"💡","title":"Ideas for Impact","text":"Turning ideas into real-world solutions."}]'::jsonb,
 'published');

-- Existing rows (issues, articles, manuscripts) are attached to the first journal; new rows default to it too,
-- so the current submit / publish workflow keeps working without changes.
create function private.default_journal() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if new.journal_id is null then
  if tg_table_name = 'articles' then
   select i.journal_id into new.journal_id from public.issues i where i.id = (to_jsonb(new)->>'issue_id')::uuid;
  end if;
  if new.journal_id is null then select id into new.journal_id from public.journals order by created_at limit 1; end if;
 end if;
 return new;
end $$;

alter table public.issues add column journal_id uuid references public.journals(id) on delete cascade, add column archived boolean not null default false;
alter table public.articles add column journal_id uuid references public.journals(id) on delete cascade;
alter table public.manuscripts add column journal_id uuid references public.journals(id) on delete restrict;
update public.issues set journal_id = (select id from public.journals where slug = 'koastal-rica') where journal_id is null;
update public.articles a set journal_id = coalesce((select i.journal_id from public.issues i where i.id = a.issue_id), (select id from public.journals where slug = 'koastal-rica')) where journal_id is null;
update public.manuscripts set journal_id = (select id from public.journals where slug = 'koastal-rica') where journal_id is null;
alter table public.issues alter column journal_id set not null;
alter table public.articles alter column journal_id set not null;
alter table public.manuscripts alter column journal_id set not null;
create trigger t_default_journal_issues before insert on public.issues for each row execute function private.default_journal();
create trigger t_default_journal_articles before insert on public.articles for each row execute function private.default_journal();
create trigger t_default_journal_ms before insert on public.manuscripts for each row execute function private.default_journal();

alter table public.issues drop constraint if exists issues_volume_number_key;
alter table public.issues add constraint issues_journal_volume_number_key unique (journal_id, volume, number);
create index on public.issues(journal_id); create index on public.articles(journal_id); create index on public.manuscripts(journal_id);

-- ---------------------------------------------------------------- journal content
create table public.journal_sections(id uuid primary key default gen_random_uuid(),
 journal_id uuid not null references public.journals(id) on delete cascade,
 name text not null, description text, position int not null default 1);

alter table public.articles
 add column section_id uuid references public.journal_sections(id) on delete set null,
 add column access_type text not null default 'open' check (access_type in ('open','restricted')),
 add column citation_count int not null default 0 check (citation_count >= 0),
 add column view_count bigint not null default 0, add column download_count bigint not null default 0,
 add column references_text text, add column supplementary_url text;

create table public.journal_collections(id uuid primary key default gen_random_uuid(),
 journal_id uuid not null references public.journals(id) on delete cascade,
 kind text not null default 'special_issue' check (kind in ('special_issue','research','thematic','conference')),
 title text not null, description text, editorial_info text, deadline date,
 status text not null default 'draft' check (status in ('draft','published','archived')),
 created_at timestamptz not null default now());
create table public.collection_articles(
 collection_id uuid not null references public.journal_collections(id) on delete cascade,
 article_id uuid not null references public.articles(id) on delete cascade,
 primary key(collection_id, article_id));

create table public.editorial_members(id uuid primary key default gen_random_uuid(),
 journal_id uuid not null references public.journals(id) on delete cascade,
 role text not null check (role in ('editor_in_chief','associate_editor','board_member','advisory_board','guest_editor','editorial_office')),
 full_name text not null, academic_title text, affiliation text, country text, biography text, research_interests text,
 orcid text check (orcid is null or orcid ~ '^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$'), photo_url text,
 position int not null default 1, is_published boolean not null default true);

create table public.indexing_records(id uuid primary key default gen_random_uuid(),
 journal_id uuid not null references public.journals(id) on delete cascade,
 organization text not null, coverage_status text not null default 'current' check (coverage_status in ('current','discontinued','pending')),
 coverage_start date, coverage_end date, verified_on date not null, official_url text);
create table public.archiving_records(id uuid primary key default gen_random_uuid(),
 journal_id uuid not null references public.journals(id) on delete cascade,
 service text not null, coverage_status text not null default 'current' check (coverage_status in ('current','discontinued','pending')),
 coverage_start date, coverage_end date, verified_on date not null, official_url text);

create table public.journal_news(id uuid primary key default gen_random_uuid(),
 journal_id uuid references public.journals(id) on delete cascade, -- null = publisher-wide announcement
 kind text not null default 'news' check (kind in ('news','call_for_papers','special_issue','conference','appointment','policy','announcement')),
 title text not null, summary text, body text, image_url text,
 status text not null default 'draft' check (status in ('draft','published','archived')),
 published_at timestamptz, created_by uuid references public.profiles(id), created_at timestamptz not null default now());
create function private.news_defaults() returns trigger language plpgsql set search_path = '' as $$
begin
 if tg_op = 'INSERT' then new.created_by = coalesce(new.created_by, (select auth.uid())); end if;
 if new.status = 'published' and new.published_at is null then new.published_at = now(); end if;
 return new;
end $$;
create trigger t_news_defaults before insert or update on public.journal_news for each row execute function private.news_defaults();

create table public.journal_awards(id uuid primary key default gen_random_uuid(),
 journal_id uuid not null references public.journals(id) on delete cascade,
 title text not null, awarding_body text, year int, description text, url text, position int not null default 1);

create table public.journal_apc(id uuid primary key default gen_random_uuid(),
 journal_id uuid not null references public.journals(id) on delete cascade,
 article_type text not null, fee numeric(12,2) not null check (fee >= 0), currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
 waiver_policy text, discount_policy text, payment_instructions text, updated_at timestamptz not null default now(),
 unique(journal_id, article_type));
create trigger t_touch_apc before update on public.journal_apc for each row execute function private.touch();

create table public.apc_payments(id uuid primary key default gen_random_uuid(),
 journal_id uuid not null references public.journals(id) on delete cascade,
 article_id uuid references public.articles(id) on delete set null,
 manuscript_id uuid references public.manuscripts(id) on delete set null,
 amount numeric(12,2) not null default 0 check (amount >= 0), currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
 waiver_type text not null default 'none' check (waiver_type in ('none','full','partial','institutional','editorial_discount')),
 institution text, status text not null default 'pending' check (status in ('pending','paid','waived','refunded')),
 note text, updated_at timestamptz not null default now());
create trigger t_touch_apc_pay before update on public.apc_payments for each row execute function private.touch();

create table public.apc_audit_log(id uuid primary key default gen_random_uuid(),
 journal_id uuid, record_id uuid, table_name text not null, action text not null,
 old_data jsonb, new_data jsonb, changed_by uuid, changed_at timestamptz not null default now());
create function private.audit_apc() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 insert into public.apc_audit_log(journal_id, record_id, table_name, action, old_data, new_data, changed_by)
 values (coalesce((to_jsonb(new)->>'journal_id')::uuid, (to_jsonb(old)->>'journal_id')::uuid), coalesce(new.id, old.id), tg_table_name, tg_op,
  case when tg_op = 'INSERT' then null else to_jsonb(old) end, case when tg_op = 'DELETE' then null else to_jsonb(new) end, (select auth.uid()));
 return coalesce(new, old);
end $$;
create trigger t_audit_apc after insert or update or delete on public.journal_apc for each row execute function private.audit_apc();
create trigger t_audit_apc_pay after insert or update or delete on public.apc_payments for each row execute function private.audit_apc();

create index on public.journal_sections(journal_id); create index on public.journal_collections(journal_id);
create index on public.editorial_members(journal_id); create index on public.indexing_records(journal_id);
create index on public.archiving_records(journal_id); create index on public.journal_news(journal_id, status);
create index on public.journal_awards(journal_id); create index on public.journal_apc(journal_id);
create index on public.apc_payments(journal_id); create index on public.apc_audit_log(journal_id, changed_at desc);
create index on public.collection_articles(article_id);

-- ---------------------------------------------------------------- row level security
alter table public.journals enable row level security; alter table public.journal_sections enable row level security;
alter table public.journal_collections enable row level security; alter table public.collection_articles enable row level security;
alter table public.editorial_members enable row level security; alter table public.indexing_records enable row level security;
alter table public.archiving_records enable row level security; alter table public.journal_news enable row level security;
alter table public.journal_awards enable row level security; alter table public.journal_apc enable row level security;
alter table public.apc_payments enable row level security; alter table public.apc_audit_log enable row level security;

create policy journals_public on public.journals for select to anon, authenticated using (status = 'published');
create policy journals_staff on public.journals for all to authenticated using (private.is_staff()) with check (private.is_staff());
create policy sections_public on public.journal_sections for select to anon, authenticated using (true);
create policy sections_staff on public.journal_sections for all to authenticated using (private.is_staff()) with check (private.is_staff());
create policy collections_public on public.journal_collections for select to anon, authenticated using (status = 'published');
create policy collections_staff on public.journal_collections for all to authenticated using (private.is_staff()) with check (private.is_staff());
create policy colart_public on public.collection_articles for select to anon, authenticated using (true);
create policy colart_staff on public.collection_articles for all to authenticated using (private.is_staff()) with check (private.is_staff());
create policy members_public on public.editorial_members for select to anon, authenticated using (is_published);
create policy members_staff on public.editorial_members for all to authenticated using (private.is_staff()) with check (private.is_staff());
create policy indexing_public on public.indexing_records for select to anon, authenticated using (true);
create policy indexing_staff on public.indexing_records for all to authenticated using (private.is_staff()) with check (private.is_staff());
create policy archiving_public on public.archiving_records for select to anon, authenticated using (true);
create policy archiving_staff on public.archiving_records for all to authenticated using (private.is_staff()) with check (private.is_staff());
create policy news_public on public.journal_news for select to anon, authenticated using (status = 'published');
create policy news_staff on public.journal_news for all to authenticated using (private.is_staff()) with check (private.is_staff());
create policy awards_public on public.journal_awards for select to anon, authenticated using (true);
create policy awards_staff on public.journal_awards for all to authenticated using (private.is_staff()) with check (private.is_staff());
create policy apc_public on public.journal_apc for select to anon, authenticated using (true);
create policy apc_staff on public.journal_apc for all to authenticated using (private.is_staff()) with check (private.is_staff());
create policy apcpay_staff on public.apc_payments for all to authenticated using (private.is_staff()) with check (private.is_staff());
create policy apcaudit_staff on public.apc_audit_log for select to authenticated using (private.is_staff());

-- ---------------------------------------------------------------- functions
-- Counters: views and downloads are real events recorded when a reader opens or downloads an article.
create function public.track_article(p_id uuid, p_kind text) returns void language sql security definer set search_path = '' as $$
 update public.articles set view_count = view_count + (p_kind = 'view')::int, download_count = download_count + (p_kind = 'download')::int
 where id = p_id and p_kind in ('view','download')
$$;

-- Statistics come only from database records (no manual numbers). Aggregates only: no personal data leaves the database.
create function public.public_statistics(p_journal uuid default null) returns jsonb language sql stable security definer set search_path = '' as $$
 select jsonb_build_object(
  'articles', (select count(*) from public.articles a join public.journals j on j.id = a.journal_id where j.status = 'published' and (p_journal is null or a.journal_id = p_journal)),
  'views', (select coalesce(sum(a.view_count), 0) from public.articles a join public.journals j on j.id = a.journal_id where j.status = 'published' and (p_journal is null or a.journal_id = p_journal)),
  'downloads', (select coalesce(sum(a.download_count), 0) from public.articles a join public.journals j on j.id = a.journal_id where j.status = 'published' and (p_journal is null or a.journal_id = p_journal)),
  'journals', (select count(*) from public.journals where status = 'published' and (p_journal is null or id = p_journal)),
  'issues', (select count(*) from public.issues i where i.status = 'published' and (p_journal is null or i.journal_id = p_journal)),
  'authors', case when p_journal is null then (select count(*) from public.user_roles where role = 'author') else null end,
  'published_authors', (select count(distinct m.author_id) from public.articles a join public.manuscripts m on m.id = a.manuscript_id where p_journal is null or a.journal_id = p_journal),
  'editorial_members', (select count(*) from public.editorial_members e where e.is_published and (p_journal is null or e.journal_id = p_journal)),
  'countries', (select count(*) from (
     select lower(trim(country)) c from public.editorial_members where is_published and coalesce(trim(country), '') <> '' and (p_journal is null or journal_id = p_journal)
     union select lower(trim(country)) from public.profiles where p_journal is null and coalesce(trim(country), '') <> '') t),
  'indexed_journals', (select count(distinct journal_id) from public.indexing_records where coverage_status = 'current' and (p_journal is null or journal_id = p_journal)))
$$;

create function public.search_articles(
 p_q text default null, p_journal uuid default null, p_type text default null, p_author text default null, p_keyword text default null,
 p_from date default null, p_to date default null, p_volume int default null, p_issue int default null, p_doi text default null,
 p_subject text default null, p_access text default null, p_section uuid default null, p_collection uuid default null, p_collection_kind text default null,
 p_sort text default 'relevance', p_limit int default 10, p_offset int default 0)
returns table(id uuid, title_en text, title_fr text, abstract_en text, authors_text text, doi text, category text, keywords text[], published_at timestamptz,
 view_count bigint, download_count bigint, citation_count int, access_type text, pdf_path text, journal_id uuid, journal_slug text, journal_title text,
 journal_abbr text, volume int, issue_number int, issue_year int, total_count bigint)
language sql stable set search_path = '' as $$
 select a.id, a.title_en, a.title_fr, a.abstract_en, a.authors_text, a.doi, a.category, a.keywords, a.published_at,
  a.view_count, a.download_count, a.citation_count, a.access_type, a.pdf_path, a.journal_id, j.slug, j.title, j.abbreviation,
  i.volume, i.number, i.year, count(*) over()
 from public.articles a
 join public.journals j on j.id = a.journal_id
 left join public.issues i on i.id = a.issue_id
 cross join lateral (select concat_ws(' ', a.title_en, a.title_fr, a.authors_text, a.doi, a.abstract_en, a.abstract_fr, array_to_string(a.keywords, ' '),
   j.title, j.abbreviation, extract(year from a.published_at)::text) as hay) h
 where (p_q is null or trim(p_q) = '' or not exists (
    select 1 from unnest(string_to_array(trim(p_q), ' ')) w
    where w <> '' and h.hay not ilike '%' || replace(replace(replace(w, '\', '\\'), '%', '\%'), '_', '\_') || '%'))
  and (p_journal is null or a.journal_id = p_journal)
  and (p_type is null or p_type = '' or a.category ilike '%' || replace(replace(p_type, '%', '\%'), '_', '\_') || '%')
  and (p_author is null or p_author = '' or a.authors_text ilike '%' || replace(replace(p_author, '%', '\%'), '_', '\_') || '%')
  and (p_keyword is null or p_keyword = '' or exists (select 1 from unnest(a.keywords) k where k ilike '%' || replace(replace(p_keyword, '%', '\%'), '_', '\_') || '%'))
  and (p_from is null or a.published_at >= p_from) and (p_to is null or a.published_at < p_to + 1)
  and (p_volume is null or i.volume = p_volume) and (p_issue is null or i.number = p_issue)
  and (p_doi is null or p_doi = '' or a.doi ilike '%' || replace(replace(p_doi, '%', '\%'), '_', '\_') || '%')
  and (p_subject is null or p_subject = '' or j.subject_area = p_subject)
  and (p_access is null or p_access = '' or a.access_type = p_access)
  and (p_section is null or a.section_id = p_section)
  and (p_collection is null or exists (select 1 from public.collection_articles ca where ca.article_id = a.id and ca.collection_id = p_collection))
  and (p_collection_kind is null or exists (select 1 from public.collection_articles ca join public.journal_collections c on c.id = ca.collection_id
        where ca.article_id = a.id and c.kind = p_collection_kind and c.status = 'published'))
 order by
  case when p_sort = 'oldest' then a.published_at end asc,
  case when p_sort = 'views' then a.view_count end desc,
  case when p_sort = 'downloads' then a.download_count end desc,
  case when p_sort = 'cited' then a.citation_count end desc,
  case when p_sort = 'title' then a.title_en end asc,
  case when p_q is not null and trim(p_q) <> '' and a.title_en ilike '%' || replace(replace(trim(p_q), '%', '\%'), '_', '\_') || '%' then 0 else 1 end,
  a.published_at desc
 limit least(greatest(coalesce(p_limit, 10), 1), 50) offset greatest(coalesce(p_offset, 0), 0)
$$;

-- Accepted (not yet published) manuscripts: title, authors and abstract only, nothing about the review.
create function public.accepted_articles(p_journal uuid default null) returns table(id uuid, title_en text, title_fr text, abstract_en text, authors_text text, category text, keywords text[], accepted_at timestamptz)
language sql stable security definer set search_path = '' as $$
 select m.id, m.title_en, m.title_fr, m.abstract_en,
  coalesce((select string_agg(ma.full_name, '; ' order by ma.position) from public.manuscript_authors ma where ma.manuscript_id = m.id), ''),
  m.category, m.keywords,
  (select max(h.created_at) from public.manuscript_status_history h where h.manuscript_id = m.id and h.to_status = 'accepted')
 from public.manuscripts m join public.journals j on j.id = m.journal_id
 where m.status = 'accepted' and j.status = 'published' and (p_journal is null or m.journal_id = p_journal)
 order by 8 desc nulls last
$$;

revoke execute on function public.track_article, public.public_statistics, public.search_articles, public.accepted_articles from public, anon, authenticated;
grant execute on function public.track_article, public.public_statistics, public.search_articles, public.accepted_articles to anon, authenticated;

-- ---------------------------------------------------------------- API role access
-- This project does not grant API roles access to new tables automatically, so grant exactly what the RLS policies above expect.
grant select on public.journals, public.journal_sections, public.journal_collections, public.collection_articles, public.editorial_members,
 public.indexing_records, public.archiving_records, public.journal_news, public.journal_awards, public.journal_apc to anon;
grant select, insert, update, delete on public.journals, public.journal_sections, public.journal_collections, public.collection_articles, public.editorial_members,
 public.indexing_records, public.archiving_records, public.journal_news, public.journal_awards, public.journal_apc, public.apc_payments to authenticated;
grant select on public.apc_audit_log to authenticated;
