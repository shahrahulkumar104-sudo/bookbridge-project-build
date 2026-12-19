begin;

-- Add sharing_type and additional_notes to public.books (backward-compatible)
alter table public.books
  add column if not exists sharing_type text not null default 'Borrow',
  add column if not exists additional_notes text;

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

-- Ensure owners can update the new columns on their own books
grant update (sharing_type, additional_notes) on public.books to authenticated;

-- Ensure newly inserted books can only start as 'available' or 'unavailable'
drop policy if exists books_owner_insert on public.books;
create policy books_owner_insert on public.books
  for insert to authenticated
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

create index if not exists books_sharing_type_idx on public.books(sharing_type);

commit;
