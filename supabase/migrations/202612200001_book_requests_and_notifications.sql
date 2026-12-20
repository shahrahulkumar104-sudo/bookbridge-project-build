begin;

-- Extend public.borrow_requests to support both book-specific and general book requests
alter table public.borrow_requests
  alter column book_id drop not null,
  alter column owner_id drop not null;

alter table public.borrow_requests
  add column if not exists book_title text,
  add column if not exists author text,
  add column if not exists isbn text,
  add column if not exists category text,
  add column if not exists preferred_format text,
  add column if not exists requester_name text,
  add column if not exists requester_contact text,
  add column if not exists request_type text not null default 'borrow';

-- Update self-request constraint so owner_id can be null for general requests
alter table public.borrow_requests
  drop constraint if exists borrow_request_not_self;

alter table public.borrow_requests
  add constraint borrow_request_not_self
  check (owner_id is null or requester_id <> owner_id);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.borrow_requests'::regclass
      and conname = 'borrow_requests_request_type_check'
  ) then
    alter table public.borrow_requests
      add constraint borrow_requests_request_type_check
      check (request_type in ('borrow', 'general', 'interest'));
  end if;
end $$;

-- Update owner notification trigger: notify owner only when owner_id is set and avoid duplicates
create or replace function public.notify_new_borrow_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  resolved_title text;
  resolved_requester text;
begin
  if new.owner_id is null then
    return new;
  end if;

  if exists (
    select 1 from public.notifications n
    where n.related_request_id = new.id
      and n.type = 'request_received'
      and n.user_id = new.owner_id
  ) then
    return new;
  end if;

  select coalesce(
    nullif(trim(new.book_title), ''),
    (select b.title from public.books b where b.id = new.book_id),
    'your book'
  ) into resolved_title;

  select coalesce(
    nullif(trim(new.requester_name), ''),
    (select p.full_name from public.profiles p where p.id = new.requester_id),
    'A reader'
  ) into resolved_requester;

  insert into public.notifications(user_id, title, message, type, related_book_id, related_request_id)
  values (
    new.owner_id,
    'New book request',
    resolved_requester || ' requested “' || resolved_title || '”. Review it in Incoming Requests.',
    'request_received',
    new.book_id,
    new.id
  );

  return new;
end;
$$;

-- Allow owner to mark an approved request as completed (when no active lending transaction blocks it)
create or replace function public.complete_borrow_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.borrow_requests%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into r from public.borrow_requests where id = p_request_id for update;
  if not found or r.owner_id <> auth.uid() then
    raise exception 'Request not found';
  end if;
  if r.status <> 'approved' then
    raise exception 'Only approved requests can be marked completed';
  end if;

  update public.borrow_requests
  set status = 'completed', updated_at = now()
  where id = r.id;

  update public.lending_transactions
  set status = 'completed', actual_return_date = coalesce(actual_return_date, current_date), updated_at = now()
  where request_id = r.id and status <> 'completed';

  if r.book_id is not null then
    update public.books
    set availability_status = 'available', updated_at = now()
    where id = r.book_id and availability_status = 'lent_out';
  end if;

  insert into public.notifications(user_id, title, message, type, related_book_id, related_request_id)
  values (
    r.requester_id,
    'Request completed',
    'The owner marked your book request as completed.',
    'lending_completed',
    r.book_id,
    r.id
  );
end;
$$;

revoke all on function public.complete_borrow_request(uuid) from public;
grant execute on function public.complete_borrow_request(uuid) to authenticated;

-- Update RLS insert policy on borrow_requests to support both book-linked and general requests
drop policy if exists requests_requester_insert on public.borrow_requests;
create policy requests_requester_insert
  on public.borrow_requests for insert
  to authenticated
  with check (
    auth.uid() = requester_id
    and status = 'pending'
    and expected_return_date >= current_date
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.is_profile_complete
        and not p.is_suspended
    )
    and (
      (
        book_id is not null
        and owner_id is not null
        and requester_id <> owner_id
        and exists (
          select 1 from public.books b
          where b.id = book_id
            and b.owner_id = owner_id
            and b.is_active
            and b.availability_status <> 'removed'
        )
      )
      or
      (
        book_id is null
        and owner_id is null
        and request_type = 'general'
        and char_length(trim(coalesce(book_title, ''))) >= 1
      )
    )
  );

-- Allow admins to read general requests (owner_id is null)
drop policy if exists requests_admin_general_read on public.borrow_requests;
create policy requests_admin_general_read
  on public.borrow_requests for select
  to authenticated
  using (owner_id is null and public.is_bookbridge_admin());

commit;
