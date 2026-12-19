-- Wording: "bilingual" becomes "multilingual" in stored journal text; contact address updated.
update public.journals set
 title = replace(replace(title, 'Bilingual', 'Multilingual'), 'bilingual', 'multilingual'),
 description = replace(replace(description, 'Bilingual', 'Multilingual'), 'bilingual', 'multilingual'),
 aims_scope = replace(replace(aims_scope, 'Bilingual', 'Multilingual'), 'bilingual', 'multilingual'),
 highlights = replace(replace(highlights::text, 'Bilingual', 'Multilingual'), 'bilingual', 'multilingual')::jsonb,
 keywords = array(select replace(replace(k, 'Bilingual', 'Multilingual'), 'bilingual', 'multilingual') from unnest(keywords) with ordinality t(k, o) order by o)
where title ilike '%bilingual%' or description ilike '%bilingual%' or aims_scope ilike '%bilingual%' or highlights::text ilike '%bilingual%' or array_to_string(keywords, ' ') ilike '%bilingual%';
update public.editorial_process_stages set description = replace(replace(description, 'Bilingual', 'Multilingual'), 'bilingual', 'multilingual') where description ilike '%bilingual%';
update public.journals set contact_email = 'koastalrica@gmail.com' where slug = 'koastal-rica';
update public.journal_settings set value = value || '{"contact_email":"koastalrica@gmail.com"}'::jsonb where key = 'journal';
