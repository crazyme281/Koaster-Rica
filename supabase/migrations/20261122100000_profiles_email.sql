alter table public.profiles add column if not exists email text;
update public.profiles p set email = u.email from auth.users u where u.id = p.id and p.email is null;
create or replace function private.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 insert into public.profiles(id, full_name, email, preferred_language)
 values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.email, case when new.raw_user_meta_data->>'preferred_language' = 'fr' then 'fr' else 'en' end);
 insert into public.user_roles(user_id, role) values (new.id, 'author');
 return new;
end $$;
