-- Remove the phrase "University of Calabar" from stored text, keeping the rest of each sentence.
update public.journals
 set publisher = btrim(regexp_replace(publisher, ',?\s*(at\s+)?(the\s+)?University of Calabar', '', 'gi'))
 where publisher ilike '%University of Calabar%';
update public.invoices
 set bill_to_lines = regexp_replace(bill_to_lines, ',?\s*(at\s+)?(the\s+)?University of Calabar', '', 'gi')
 where bill_to_lines ilike '%University of Calabar%';
