-- Journal directory (categories, verified metrics, filters, recommendations), dynamic editorial process, image uploads,
-- journal-linked submissions and platform invoices. Additive: run after 20261216000000_publishing_portal.sql.

-- ---------------------------------------------------------------- categories and extra journal fields
create table public.journal_categories(id uuid primary key default gen_random_uuid(),
 name text not null unique, slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'), position int not null default 1,
 created_at timestamptz not null default now());
insert into public.journal_categories(name, slug, position) values
 ('Computer Science','computer-science',1),('Engineering and Technology','engineering-and-technology',2),('Medical and Health Sciences','medical-and-health-sciences',3),
 ('Biological Sciences','biological-sciences',4),('Physical Sciences','physical-sciences',5),('Chemical Sciences','chemical-sciences',6),
 ('Environmental Sciences','environmental-sciences',7),('Social Sciences','social-sciences',8),('Economics and Management','economics-and-management',9),
 ('Mathematics','mathematics',10),('Education','education',11),('Arts and Humanities','arts-and-humanities',12);

alter table public.journals
 add column category_id uuid references public.journal_categories(id) on delete set null,
 add column launched_year int check (launched_year is null or launched_year between 1600 and 2200),
 add column publisher text, add column peer_review_model text, add column publication_ethics text, add column website_url text,
 add column keywords text[] not null default '{}',
 add column operating_status text not null default 'active' check (operating_status in ('active','inactive','discontinued')),
 add column owner_id uuid references public.profiles(id) on delete set null; -- the publisher account that receives platform invoices
create index on public.journals(category_id); create index on public.journals(owner_id);

-- Fill the seeded journal only from what the app already says about it.
update public.journals set
 category_id = (select id from public.journal_categories where slug = 'arts-and-humanities'),
 publisher = 'Department of Modern Languages and Diplomatic Studies, University of Calabar',
 peer_review_model = 'Double-blind peer review',
 keywords = array['modern languages','diplomatic studies','linguistics','cultural studies','education technology','multilingual scholarship']
where slug = 'koastal-rica';
-- The app is named Koastal Rica; correct the name seeded by the first migration (only if still unchanged).
update public.journal_settings set value = value || '{"name":"Koastal Rica","contact_email":"koastalrica@gmail.com"}'::jsonb
 where key = 'journal' and value->>'name' = 'Koaster Rica';

-- Verified performance indicators. Every value needs a source and a verification date.
create table public.journal_metrics(id uuid primary key default gen_random_uuid(),
 journal_id uuid not null references public.journals(id) on delete cascade,
 metric text not null check (metric in ('impact_factor','citescore','first_decision_days','acceptance_to_publication_days','average_review_days')),
 value numeric(10,2) not null check (value >= 0), metric_year int, source text not null, source_url text, verified_on date not null,
 unique(journal_id, metric));
create index on public.journal_metrics(journal_id);

-- ---------------------------------------------------------------- dynamic editorial process
create table public.editorial_process_stages(id uuid primary key default gen_random_uuid(),
 journal_id uuid references public.journals(id) on delete cascade, -- null = platform-wide default
 position int not null default 1, title text not null, description text not null, is_published boolean not null default true);
create index on public.editorial_process_stages(journal_id, position);
insert into public.editorial_process_stages(position, title, description) values
 (1,'Manuscript submission','Authors register, choose a journal, complete the submission form (multilingual title and abstract, authors, keywords, declarations) and upload the manuscript file. The manuscript is recorded as Submitted and can be followed from the author dashboard.'),
 (2,'Initial editorial assessment','An editor screens the manuscript for scope, completeness, originality declarations and formatting. Manuscripts that do not fit the journal can be rejected at this stage; the rest move on.'),
 (3,'Editor assignment','An editor takes responsibility for the manuscript and invites suitable reviewers. Reviewers accept or decline the invitation, and may not review work they have a conflict of interest with.'),
 (4,'Peer review','Accepted reviewers evaluate originality, methodology, clarity and significance and make a recommendation (accept, minor revision, major revision or reject). Review is double-blind: reviewers and authors do not see each other''s identity.'),
 (5,'Author revision','When revisions are required, the author receives the reviewers'' comments, uploads a revised file with a response to the reviewers, and the manuscript returns to review for a new round.'),
 (6,'Final editorial decision','The editor weighs the reviews and records a decision: accept, reject or request revision. The author is notified and sees the decision and reviewer comments on their dashboard.'),
 (7,'Production and proofreading','Accepted manuscripts are prepared for publication: language and format checks, a DOI is assigned, and the article is assigned to a volume and issue.'),
 (8,'Publication','The final article is published online with its multilingual title and abstract, DOI and downloadable PDF, and becomes searchable in the journal archive.');

-- ---------------------------------------------------------------- recommendation log (no manuscript text is stored)
create table public.recommendation_logs(id uuid primary key default gen_random_uuid(),
 user_id uuid references public.profiles(id) on delete set null, category_id uuid references public.journal_categories(id) on delete set null,
 term_count int not null default 0, result_count int not null default 0,
 top_journal_id uuid references public.journals(id) on delete set null, top_match int,
 selected_journal_id uuid references public.journals(id) on delete set null, created_at timestamptz not null default now());
create index on public.recommendation_logs(created_at desc);

-- ---------------------------------------------------------------- submissions must target an open journal
create function private.check_ms_journal() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if not exists (select 1 from public.journals where id = new.journal_id and status = 'published' and operating_status = 'active') then
  raise exception 'This journal is not accepting submissions';
 end if;
 return new;
end $$;
create trigger t_zcheck_ms_journal before insert on public.manuscripts for each row execute function private.check_ms_journal();

-- ---------------------------------------------------------------- invoices (platform -> publisher)
create table public.invoice_settings(id int primary key default 1 check (id = 1),
 issuer jsonb not null default '{}'::jsonb,          -- company_name, website, email, phone, logo_url
 payment jsonb not null default '{}'::jsonb,         -- account_name, account_number, bank
 template_items jsonb not null default '[]'::jsonb,  -- default service lines for new invoices
 currency text not null default 'NGN' check (currency ~ '^[A-Z]{3}$'),
 due_business_days int not null default 7, thank_you text, auto_issue boolean not null default true,
 updated_at timestamptz not null default now());
insert into public.invoice_settings(id, issuer, thank_you) values (1,
 '{"company_name":"Koastal Rica","email":"","website":"","phone":"","logo_url":"/logo-journal.jpg"}'::jsonb,
 'Thank you for choosing Koastal Rica!');
create trigger t_touch_invoice_settings before update on public.invoice_settings for each row execute function private.touch();

create table public.invoice_counters(period text primary key, last int not null default 0);

create table public.invoices(id uuid primary key default gen_random_uuid(), invoice_no text not null unique,
 journal_id uuid references public.journals(id) on delete set null, issued_on date not null default current_date,
 bill_to_lines text not null default '', currency text not null default 'NGN' check (currency ~ '^[A-Z]{3}$'),
 total numeric(14,2) not null default 0, status text not null default 'unpaid' check (status in ('unpaid','paid','void')), paid_on date,
 issuer jsonb not null default '{}'::jsonb, payment jsonb not null default '{}'::jsonb, thank_you text, due_business_days int,
 created_by uuid references public.profiles(id) on delete set null, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check (status <> 'paid' or paid_on is not null));
create trigger t_touch_invoices before update on public.invoices for each row execute function private.touch();
create index on public.invoices(journal_id); create index on public.invoices(issued_on desc);

create table public.invoice_items(id uuid primary key default gen_random_uuid(),
 invoice_id uuid not null references public.invoices(id) on delete cascade, position int not null default 1,
 title text not null, details text, qty_label text, quantity numeric(12,2) not null default 1 check (quantity >= 0),
 price numeric(14,2) check (price is null or price >= 0), price_note text, line_total numeric(14,2) not null default 0, total_note text);
create index on public.invoice_items(invoice_id);

create function private.recompute_invoice() returns trigger language plpgsql security definer set search_path = '' as $$
declare inv uuid := coalesce(new.invoice_id, old.invoice_id);
begin
 update public.invoices set total = coalesce((select sum(line_total) from public.invoice_items where invoice_id = inv), 0) where id = inv;
 return null;
end $$;
create trigger t_invoice_total after insert or update or delete on public.invoice_items for each row execute function private.recompute_invoice();

create function private.next_invoice_no(d date) returns text language plpgsql security definer set search_path = '' as $$
declare per text := to_char(d, 'YY-MM'); n int;
begin
 insert into public.invoice_counters(period, last) values (per, 1)
  on conflict (period) do update set last = public.invoice_counters.last + 1 returning last into n;
 return per || '-' || lpad(n::text, 3, '0');
end $$;

create function private.owns_journal(j uuid) returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.journals where id = j and owner_id = (select auth.uid())) $$;
create function private.can_see_invoice(inv uuid) returns boolean language sql stable security definer set search_path = '' as $$
 select private.is_staff() or exists(select 1 from public.invoices i where i.id = inv and private.owns_journal(i.journal_id)) $$;

create function private.make_invoice(p_journal uuid, p_items jsonb, p_bill_to text, p_currency text, p_by uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s public.invoice_settings; j public.journals; inv uuid; it jsonb; pos int := 0; items jsonb; price numeric; qty numeric; cur text;
begin
 select * into s from public.invoice_settings where id = 1;
 select * into j from public.journals where id = p_journal;
 items := case when p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then s.template_items else p_items end;
 if items is null or jsonb_array_length(items) = 0 then raise exception 'No invoice items: add items or configure the invoice template first'; end if;
 cur := upper(coalesce(nullif(trim(p_currency), ''), s.currency));
 insert into public.invoices(invoice_no, journal_id, issued_on, bill_to_lines, currency, issuer, payment, thank_you, due_business_days, created_by)
 values (private.next_invoice_no(current_date), p_journal, current_date,
  coalesce(nullif(trim(p_bill_to), ''), concat_ws(E'\n', 'The Managing Editor,', j.title, j.publisher)), cur, s.issuer, s.payment, s.thank_you, s.due_business_days, p_by)
 returning id into inv;
 for it in select * from jsonb_array_elements(items) loop
  pos := pos + 1; price := nullif(it->>'price', '')::numeric; qty := coalesce(nullif(it->>'quantity', '')::numeric, 1);
  insert into public.invoice_items(invoice_id, position, title, details, qty_label, quantity, price, price_note, line_total, total_note)
  values (inv, pos, it->>'title', nullif(it->>'details', ''), coalesce(nullif(it->>'qty_label', ''), trim_scale(qty)::text), qty, price, nullif(it->>'price_note', ''),
   case when nullif(it->>'price_note', '') is not null then 0 else qty * coalesce(price, 0) end, nullif(it->>'total_note', ''));
 end loop;
 return inv;
end $$;

create function public.create_invoice(p_journal uuid, p_items jsonb default null, p_bill_to text default null, p_currency text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
 if not private.is_staff() then raise exception 'forbidden'; end if;
 return private.make_invoice(p_journal, p_items, p_bill_to, p_currency, (select auth.uid()));
end $$;

-- When a journal is published on the platform, its publisher is invoiced using the configured template (if auto-issue is on).
create function private.auto_invoice() returns trigger language plpgsql security definer set search_path = '' as $$
declare s public.invoice_settings;
begin
 if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from 'published') then
  select * into s from public.invoice_settings where id = 1;
  if s.auto_issue and jsonb_array_length(s.template_items) > 0 and not exists (select 1 from public.invoices where journal_id = new.id) then
   perform private.make_invoice(new.id, null, null, s.currency, (select auth.uid()));
  end if;
 end if;
 return new;
end $$;
create trigger t_auto_invoice after insert or update of status on public.journals for each row execute function private.auto_invoice();

-- ---------------------------------------------------------------- directory, facets and recommendations
create function public.directory_journals(
 p_q text default null, p_category uuid default null, p_indexing text default null, p_open_access boolean default null, p_fee text default null,
 p_has_if boolean default false, p_has_cs boolean default false, p_status text default 'active', p_frequency text default null,
 p_sort text default 'name', p_limit int default 12, p_offset int default 0)
returns table(id uuid, slug text, title text, abbreviation text, logo_url text, issn_print text, issn_online text, subject_area text, category_id uuid, category_name text,
 open_access boolean, frequency text, launched_year int, publisher text, peer_review_model text, operating_status text, description text, aims_excerpt text,
 article_count bigint, editor_in_chief text, impact_factor numeric, citescore numeric, first_decision_days numeric, acceptance_to_publication_days numeric,
 average_review_days numeric, apc_min numeric, apc_max numeric, apc_currency text, indexing text[], total_count bigint)
language sql stable set search_path = '' as $$
 select j.id, j.slug, j.title, j.abbreviation, j.logo_url, j.issn_print, j.issn_online, j.subject_area, j.category_id, c.name,
  j.open_access, j.frequency, j.launched_year, j.publisher, j.peer_review_model, j.operating_status, j.description, left(coalesce(j.aims_scope, j.description, ''), 280),
  (select count(*) from public.articles a where a.journal_id = j.id),
  (select m.full_name from public.editorial_members m where m.journal_id = j.id and m.role = 'editor_in_chief' and m.is_published order by m.position limit 1),
  mt.impact_factor, mt.citescore, mt.first_decision_days, mt.acceptance_days, mt.review_days, ap.lo, ap.hi, ap.cur, ix.names, count(*) over()
 from public.journals j
 left join public.journal_categories c on c.id = j.category_id
 left join lateral (select max(value) filter (where metric = 'impact_factor') impact_factor, max(value) filter (where metric = 'citescore') citescore,
   max(value) filter (where metric = 'first_decision_days') first_decision_days, max(value) filter (where metric = 'acceptance_to_publication_days') acceptance_days,
   max(value) filter (where metric = 'average_review_days') review_days from public.journal_metrics m where m.journal_id = j.id) mt on true
 left join lateral (select min(fee) lo, max(fee) hi, (array_agg(currency order by fee))[1] cur from public.journal_apc a where a.journal_id = j.id) ap on true
 left join lateral (select coalesce(array_agg(distinct r.organization order by r.organization), '{}') names from public.indexing_records r
   where r.journal_id = j.id and r.coverage_status = 'current') ix on true
 where j.status = 'published'
  and (p_status is null or p_status = '' or j.operating_status = p_status)
  and (p_q is null or trim(p_q) = '' or concat_ws(' ', j.title, j.abbreviation, j.issn_print, j.issn_online, j.subject_area, c.name, array_to_string(j.keywords, ' '))
       ilike '%' || replace(replace(replace(trim(p_q), '\', '\\'), '%', '\%'), '_', '\_') || '%')
  and (p_category is null or j.category_id = p_category)
  and (p_indexing is null or p_indexing = '' or exists (select 1 from unnest(ix.names) n where lower(n) = lower(p_indexing)))
  and (p_open_access is null or j.open_access = p_open_access)
  and (p_fee is null or p_fee = '' or (p_fee = 'free' and ap.hi = 0) or (p_fee = 'paid' and ap.hi > 0))
  and (not coalesce(p_has_if, false) or mt.impact_factor is not null) and (not coalesce(p_has_cs, false) or mt.citescore is not null)
  and (p_frequency is null or p_frequency = '' or lower(j.frequency) = lower(p_frequency))
 order by
  case when p_sort = 'newest' then j.launched_year end desc nulls last,
  case when p_sort = 'articles' then (select count(*) from public.articles a where a.journal_id = j.id) end desc,
  case when p_sort = 'impact' then mt.impact_factor end desc nulls last,
  j.title
 limit least(greatest(coalesce(p_limit, 12), 1), 60) offset greatest(coalesce(p_offset, 0), 0)
$$;

create function public.directory_facets() returns jsonb language sql stable set search_path = '' as $$
 select jsonb_build_object(
  'total_active', (select count(*) from public.journals where status = 'published' and operating_status = 'active'),
  'categories', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'count',
      (select count(*) from public.journals j where j.category_id = c.id and j.status = 'published' and j.operating_status = 'active')) order by c.position, c.name)
      from public.journal_categories c), '[]'::jsonb),
  'indexing', coalesce((select jsonb_agg(jsonb_build_object('name', t.n, 'count', t.cnt) order by t.n) from (
      select min(r.organization) n, count(distinct r.journal_id) cnt from public.indexing_records r join public.journals j on j.id = r.journal_id
      where r.coverage_status = 'current' and j.status = 'published' and j.operating_status = 'active' group by lower(trim(r.organization))) t), '[]'::jsonb),
  'frequencies', coalesce((select jsonb_agg(f order by f) from (select distinct frequency f from public.journals where status = 'published' and coalesce(frequency, '') <> '') t), '[]'::jsonb))
$$;

-- Subject relevance only: the score is how much of the manuscript's weighted vocabulary appears in each journal's scope. Impact factor is never used.
create function public.recommend_journals(p_title text default null, p_abstract text default null, p_keywords text default null, p_category uuid default null, p_limit int default 6)
returns table(id uuid, slug text, title text, abbreviation text, logo_url text, subject_area text, category_name text, aims_excerpt text, open_access boolean,
 match_pct int, matched_terms text[], indexing text[], apc_min numeric, apc_max numeric, apc_currency text, has_guidelines boolean, website_url text, frequency text)
language sql stable set search_path = '' as $$
 select * from (
  with raw as (
   select lower(w) term, 3 weight from regexp_split_to_table(coalesce(p_keywords, ''), '[^[:alnum:]]+') w
   union all select lower(w), 2 from regexp_split_to_table(coalesce(p_title, ''), '[^[:alnum:]]+') w
   union all select lower(w), 1 from regexp_split_to_table(coalesce(p_abstract, ''), '[^[:alnum:]]+') w),
  terms as (select term, max(weight) weight from raw where length(term) > 3 and term <> all (array['about','above','after','again','also','among','because','been','before','being','between','both','could','does','each','from','have','into','more','most','other','over','same','should','some','such','than','that','their','them','then','there','these','they','this','those','through','under','very','were','what','when','where','which','while','will','with','within','without','would','your','using','used','based','study','analysis','paper','research','dans','pour','avec','sont','cette','nous','vous','leur','plus','mais','comme','entre','aussi','tout','sans','sous']) group by term),
  total as (select coalesce(sum(weight), 0) w from terms),
  cand as (
   select j.id, j.slug, j.title, j.abbreviation, j.logo_url, j.subject_area, j.category_id, c.name cat_name, j.aims_scope, j.description, j.open_access,
    j.instructions_for_authors, j.website_url, j.frequency,
    lower(concat_ws(' ', j.title, j.abbreviation, j.subject_area, c.name, j.aims_scope, j.description, array_to_string(j.keywords, ' '),
     (select string_agg(a.title_en || ' ' || array_to_string(a.keywords, ' '), ' ') from public.articles a where a.journal_id = j.id))) hay
   from public.journals j left join public.journal_categories c on c.id = j.category_id
   where j.status = 'published' and j.operating_status = 'active'),
  scored as (
   select cd.*, (select coalesce(sum(t.weight), 0) from terms t where position(t.term in cd.hay) > 0) mw,
    (select array_agg(t.term order by t.weight desc, t.term) from terms t where position(t.term in cd.hay) > 0) mt
   from cand cd)
  select s.id, s.slug, s.title, s.abbreviation, s.logo_url, s.subject_area, s.cat_name, left(coalesce(s.aims_scope, s.description, ''), 300), s.open_access,
   least(100, case when (select w from total) = 0 then (case when p_category is not null and s.category_id = p_category then 100 else 0 end)
     else round(85.0 * s.mw / (select w from total)) + (case when p_category is not null and s.category_id = p_category then 15 else 0 end) end)::int mp,
   coalesce(s.mt[1:10], '{}'::text[]),
   coalesce((select array_agg(distinct r.organization order by r.organization) from public.indexing_records r where r.journal_id = s.id and r.coverage_status = 'current'), '{}'::text[]),
   (select min(fee) from public.journal_apc a where a.journal_id = s.id), (select max(fee) from public.journal_apc a where a.journal_id = s.id),
   (select (array_agg(currency order by fee))[1] from public.journal_apc a where a.journal_id = s.id),
   coalesce(s.instructions_for_authors, '') <> '', s.website_url, s.frequency
  from scored s where s.mw > 0 or (p_category is not null and s.category_id = p_category)) x
 order by x.mp desc, x.title
 limit least(greatest(coalesce(p_limit, 6), 1), 20)
$$;

create function public.log_recommendation(p_category uuid, p_terms int, p_results jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare id uuid;
begin
 insert into public.recommendation_logs(user_id, category_id, term_count, result_count, top_journal_id, top_match)
 values ((select auth.uid()), p_category, greatest(coalesce(p_terms, 0), 0), coalesce(jsonb_array_length(p_results), 0),
  (select j.id from public.journals j where j.id = nullif(p_results->0->>'journal_id', '')::uuid), nullif(p_results->0->>'match', '')::int)
 returning recommendation_logs.id into id;
 return id;
end $$;
create function public.log_recommendation_click(p_id uuid, p_journal uuid) returns void language sql security definer set search_path = '' as $$
 update public.recommendation_logs set selected_journal_id = p_journal
 where id = p_id and selected_journal_id is null and exists (select 1 from public.journals where id = p_journal)
$$;

-- ---------------------------------------------------------------- row level security
alter table public.journal_categories enable row level security; alter table public.journal_metrics enable row level security;
alter table public.editorial_process_stages enable row level security; alter table public.recommendation_logs enable row level security;
alter table public.invoice_settings enable row level security; alter table public.invoice_counters enable row level security;
alter table public.invoices enable row level security; alter table public.invoice_items enable row level security;

create policy categories_public on public.journal_categories for select to anon, authenticated using (true);
create policy categories_staff on public.journal_categories for all to authenticated using (private.is_staff()) with check (private.is_staff());
create policy metrics_public on public.journal_metrics for select to anon, authenticated using (true);
create policy metrics_staff on public.journal_metrics for all to authenticated using (private.is_staff()) with check (private.is_staff());
create policy stages_public on public.editorial_process_stages for select to anon, authenticated using (is_published);
create policy stages_staff on public.editorial_process_stages for all to authenticated using (private.is_staff()) with check (private.is_staff());
create policy reclog_staff on public.recommendation_logs for select to authenticated using (private.is_staff());
create policy invset_staff on public.invoice_settings for all to authenticated using (private.is_staff()) with check (private.is_staff());
create policy invoices_read on public.invoices for select to authenticated using (private.is_staff() or private.owns_journal(journal_id));
create policy invoices_staff on public.invoices for all to authenticated using (private.is_staff()) with check (private.is_staff());
create policy invitems_read on public.invoice_items for select to authenticated using (private.can_see_invoice(invoice_id));
create policy invitems_staff on public.invoice_items for all to authenticated using (private.is_staff()) with check (private.is_staff());
-- invoice_counters: no policies, reachable only through the security definer numbering function.

-- ---------------------------------------------------------------- image uploads (logos, editor photos, news images)
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 3145728, array['image/png','image/jpeg','image/webp','image/gif']) on conflict (id) do nothing;
create policy media_staff_read on storage.objects for select to authenticated using (bucket_id = 'media' and private.is_staff());
create policy media_staff_insert on storage.objects for insert to authenticated with check (bucket_id = 'media' and private.is_staff());
create policy media_staff_update on storage.objects for update to authenticated using (bucket_id = 'media' and private.is_staff()) with check (bucket_id = 'media' and private.is_staff());
create policy media_staff_delete on storage.objects for delete to authenticated using (bucket_id = 'media' and private.is_staff());

-- ---------------------------------------------------------------- API role access
revoke execute on function public.directory_journals, public.directory_facets, public.recommend_journals, public.log_recommendation, public.log_recommendation_click, public.create_invoice from public, anon, authenticated;
grant execute on function public.directory_journals, public.directory_facets, public.recommend_journals, public.log_recommendation, public.log_recommendation_click to anon, authenticated;
grant execute on function public.create_invoice to authenticated;
revoke execute on function private.owns_journal, private.can_see_invoice from public, anon;
grant execute on function private.owns_journal, private.can_see_invoice to authenticated;

grant select on public.journal_categories, public.journal_metrics, public.editorial_process_stages to anon;
grant select, insert, update, delete on public.journal_categories, public.journal_metrics, public.editorial_process_stages, public.invoices, public.invoice_items to authenticated;
grant select, insert, update on public.invoice_settings to authenticated;
grant select on public.recommendation_logs to authenticated;
