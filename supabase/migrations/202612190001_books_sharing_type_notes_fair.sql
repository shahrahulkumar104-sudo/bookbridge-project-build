begin;

-- Ensure book_availability enum exists
do $$
begin
  create type public.book_availability as enum (
    'available',
    'pending_request',
    'lent_out',
    'unavailable',
    'removed'
  );
exception
  when duplicate_object then null;
end $$;

-- Ensure all required columns exist on public.books (backward-compatible if table pre-existed)
alter table public.books
  add column if not exists owner_id uuid references public.profiles(id) on delete restrict,
  add column if not exists description text,
  add column if not exists isbn text,
  add column if not exists category text not null default 'Other',
  add column if not exists publisher text,
  add column if not exists edition text,
  add column if not exists publication_year integer,
  add column if not exists language text,
  add column if not exists condition text not null default 'Good',
  add column if not exists sharing_type text not null default 'Borrow',
  add column if not exists additional_notes text,
  add column if not exists cover_image_url text,
  add column if not exists availability_status public.book_availability not null default 'available',
  add column if not exists lending_duration_days integer,
  add column if not exists city text,
  add column if not exists state text,
  add column if not exists country text,
  add column if not exists is_active boolean not null default true,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

-- If an older schema used user_id or book_condition, backfill owner_id / condition safely
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'books' and column_name = 'user_id'
  ) then
    execute 'update public.books set owner_id = user_id where owner_id is null and user_id is not null';
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'books' and column_name = 'book_condition'
  ) then
    execute $q$
      update public.books
      set condition = case lower(trim(book_condition))
        when 'new' then 'New'
        when 'like new' then 'Like New'
        when 'very good' then 'Very Good'
        when 'good' then 'Good'
        when 'fair' then 'Fair'
        when 'acceptable' then 'Acceptable'
        else condition
      end
      where book_condition is not null
    $q$;
  end if;
end $$;

-- Normalize any existing condition values before applying the check constraint
update public.books
set condition = case lower(trim(condition))
  when 'new' then 'New'
  when 'like new' then 'Like New'
  when 'like_new' then 'Like New'
  when 'very good' then 'Very Good'
  when 'very_good' then 'Very Good'
  when 'good' then 'Good'
  when 'fair' then 'Fair'
  when 'acceptable' then 'Acceptable'
  else 'Good'
end
where condition is null
   or condition not in ('New', 'Like New', 'Very Good', 'Good', 'Fair', 'Acceptable');

-- Update condition check constraint to support 'Fair' alongside existing values
do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select conname
    from pg_constraint
    where conrelid = 'public.books'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%condition%'
  loop
    execute format('alter table public.books drop constraint if exists %I', constraint_name);
  end loop;

  alter table public.books
    add constraint books_condition_check
    check (condition in ('New', 'Like New', 'Very Good', 'Good', 'Fair', 'Acceptable'));
end $$;

-- Add sharing_type and additional_notes check constraints idempotently
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.books'::regclass
      and conname = 'books_sharing_type_check'
  ) then
    alter table public.books
      add constraint books_sharing_type_check
      check (sharing_type in ('Give Away', 'Borrow', 'Exchange'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.books'::regclass
      and conname = 'books_additional_notes_check'
  ) then
    alter table public.books
      add constraint books_additional_notes_check
      check (additional_notes is null or char_length(additional_notes) <= 1000);
  end if;
end $$;

-- Ensure RLS is enabled and table/column grants are complete
alter table public.books enable row level security;

grant select on public.books to anon, authenticated;
grant insert, delete on public.books to authenticated;
grant update (
  title,
  author,
  description,
  isbn,
  category,
  publisher,
  edition,
  publication_year,
  language,
  condition,
  sharing_type,
  additional_notes,
  cover_image_url,
  lending_duration_days,
  city,
  state,
  country,
  is_active
) on public.books to authenticated;

-- Ensure book RLS policies enforce public read for active listings and owner-only write
drop policy if exists books_public_read on public.books;
create policy books_public_read
  on public.books for select
  to anon, authenticated
  using (is_active = true and availability_status <> 'removed');

drop policy if exists books_owner_read on public.books;
create policy books_owner_read
  on public.books for select
  to authenticated
  using (auth.uid() = owner_id);

drop policy if exists books_owner_insert on public.books;
create policy books_owner_insert
  on public.books for insert
  to authenticated
  with check (
    auth.uid() = owner_id
    and availability_status in ('available', 'unavailable')
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.is_profile_complete
        and not p.is_suspended
    )
  );

drop policy if exists books_owner_update on public.books;
create policy books_owner_update
  on public.books for update
  to authenticated
  using (
    auth.uid() = owner_id
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.is_profile_complete
        and not p.is_suspended
    )
  )
  with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.is_profile_complete
        and not p.is_suspended
    )
  );

drop policy if exists books_owner_delete on public.books;
create policy books_owner_delete
  on public.books for delete
  to authenticated
  using (auth.uid() = owner_id and availability_status <> 'lent_out');

create index if not exists books_sharing_type_idx on public.books(sharing_type);
create index if not exists books_category_idx on public.books(category);
create index if not exists books_availability_idx on public.books(availability_status, is_active);
create index if not exists books_owner_idx on public.books(owner_id);

-- Ensure book-covers storage bucket and RLS policies exist (idempotent)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('book-covers', 'book-covers', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read book covers" on storage.objects;
create policy "Public read book covers"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'book-covers');

drop policy if exists "Owners upload their own covers" on storage.objects;
create policy "Owners upload their own covers"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'book-covers'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Owners update their own covers" on storage.objects;
create policy "Owners update their own covers"
  on storage.objects for update
  to authenticated
  using (
    bucket_id in ('book-covers', 'profile-avatars')
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id in ('book-covers', 'profile-avatars')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Owners delete their own covers" on storage.objects;
create policy "Owners delete their own covers"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'book-covers'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

commit;
