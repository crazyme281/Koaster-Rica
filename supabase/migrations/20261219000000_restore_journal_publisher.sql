-- A journal's publisher record may name its institution; only the platform company's own details must not.
update public.journals set publisher = 'Department of Modern Languages and Diplomatic Studies, University of Calabar'
 where slug = 'koastal-rica' and publisher = 'Department of Modern Languages and Diplomatic Studies';
-- The invoice issuer (the platform company) should not carry a university contact address; set it in Admin > Invoices.
update public.invoice_settings set issuer = issuer || '{"email":""}'::jsonb where issuer->>'email' = 'koastalrica@unical.edu.ng';
