begin;

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

do $$ begin
  create type public.book_availability as enum ('available','pending_request','lent_out','unavailable','removed');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.borrow_request_status as enum ('pending','approved','rejected','cancelled','completed','expired');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  avatar_url text,
  mobile_number text not null default '',
  whatsapp_number text not null default '',
  country_code text not null default '',
  city text not null default '',
  state text,
  country text not null default '',
  bio text,
  is_profile_complete boolean not null default false,
  is_suspended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint completed_profile_has_required_fields check (
    not is_profile_complete or (
      char_length(trim(full_name)) >= 2 and mobile_number ~ '^\+[0-9]{7,15}$' and
      whatsapp_number ~ '^\+[0-9]{7,15}$' and country_code ~ '^\+[0-9]{1,3}$' and
      char_length(trim(city)) > 0 and char_length(trim(country)) > 0 and
      mobile_number like country_code || '%' and whatsapp_number like country_code || '%'
    )
  )
);

create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  title text not null check (char_length(title) between 1 and 180),
  author text not null check (char_length(author) between 1 and 160),
  description text check (char_length(description) <= 4000),
  isbn text check (isbn is null or char_length(isbn) <= 24),
  category text not null check (char_length(category) between 1 and 80),
  publisher text,
  edition text,
  publication_year integer check (publication_year is null or publication_year between 1000 and 2100),
  language text,
  condition text not null check (condition in ('New','Like New','Very Good','Good','Acceptable')),
  cover_image_url text,
  availability_status public.book_availability not null default 'available',
  lending_duration_days integer check (lending_duration_days is null or lending_duration_days between 1 and 365),
  city text,
  state text,
  country text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.borrow_requests (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete restrict,
  requester_id uuid not null references public.profiles(id) on delete restrict,
  owner_id uuid not null references public.profiles(id) on delete restrict,
  message text not null default '' check (char_length(message) <= 1200),
  requested_duration_days integer not null check (requested_duration_days between 1 and 365),
  expected_return_date date not null,
  status public.borrow_request_status not null default 'pending',
  owner_response text check (owner_response is null or char_length(owner_response) <= 1200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint borrow_request_not_self check (requester_id <> owner_id)
);

create unique index if not exists borrow_requests_one_active_per_pair
  on public.borrow_requests(book_id, requester_id) where status in ('pending','approved');

create table if not exists public.lending_transactions (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.borrow_requests(id) on delete restrict,
  book_id uuid not null references public.books(id) on delete restrict,
  owner_id uuid not null references public.profiles(id) on delete restrict,
  borrower_id uuid not null references public.profiles(id) on delete restrict,
  start_date date not null default current_date,
  expected_return_date date not null,
  actual_return_date date,
  status text not null default 'active' check (status in ('active','return_pending','completed')),
  owner_return_confirmed boolean not null default false,
  borrower_return_confirmed boolean not null default false,
  relist_after_return boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (owner_id <> borrower_id)
);
create unique index if not exists lending_one_active_per_book on public.lending_transactions(book_id) where status <> 'completed';

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) <= 160),
  message text not null check (char_length(message) <= 1000),
  type text not null check (type in ('request_received','request_approved','request_rejected','request_cancelled','return_reminder','return_marked','lending_completed')),
  related_book_id uuid references public.books(id) on delete set null,
  related_request_id uuid references public.borrow_requests(id) on delete set null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  description text,
  created_at timestamptz not null default now()
);
insert into public.categories(name) values
 ('Engineering'),('Computer Science'),('Programming'),('Mathematics'),('Science'),('Literature'),('Fiction'),('Non-fiction'),('Competitive Exams'),('Business'),('Self-Development'),('History'),('Other')
on conflict(name) do nothing;

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.lending_transactions(id) on delete restrict,
  reviewer_id uuid not null references public.profiles(id) on delete restrict,
  reviewed_user_id uuid not null references public.profiles(id) on delete restrict,
  rating integer not null check (rating between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 1500),
  created_at timestamptz not null default now(),
  unique(transaction_id, reviewer_id),
  check (reviewer_id <> reviewed_user_id)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete restrict,
  book_id uuid not null references public.books(id) on delete restrict,
  reason text not null check (reason in ('incorrect_listing','inappropriate_content','misleading_description','suspicious_activity','other')),
  details text not null check (char_length(details) between 5 and 1500),
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_roles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  role text not null check (role in ('admin','moderator')),
  created_at timestamptz not null default now()
);

create index if not exists books_title_trgm_idx on public.books using gin (title gin_trgm_ops);
create index if not exists books_author_trgm_idx on public.books using gin (author gin_trgm_ops);
create index if not exists books_isbn_idx on public.books(isbn);
create index if not exists books_category_idx on public.books(category);
create index if not exists books_availability_idx on public.books(availability_status, is_active);
create index if not exists books_owner_idx on public.books(owner_id);
create index if not exists books_created_idx on public.books(created_at desc);
create index if not exists borrow_requests_requester_idx on public.borrow_requests(requester_id, created_at desc);
create index if not exists borrow_requests_owner_status_idx on public.borrow_requests(owner_id, status, created_at desc);
create index if not exists notifications_user_idx on public.notifications(user_id, is_read, created_at desc);
create index if not exists transactions_owner_idx on public.lending_transactions(owner_id, status);
create index if not exists transactions_borrower_idx on public.lending_transactions(borrower_id, status);
create index if not exists reports_status_idx on public.reports(status, created_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end; $$;
create or replace function public.notify_new_borrow_request()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications(user_id,title,message,type,related_book_id,related_request_id)
  select new.owner_id, 'New book request', 'A reader requested “' || b.title || '”. Review it in your dashboard.', 'request_received', new.book_id, new.id
  from public.books b where b.id = new.book_id;
  return new;
end; $$;
create trigger borrow_request_notify_owner after insert on public.borrow_requests for each row execute function public.notify_new_borrow_request();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, full_name, email, avatar_url)
  values(new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.email, new.raw_user_meta_data->>'avatar_url')
  on conflict(id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

drop trigger if exists books_set_updated_at on public.books;
create trigger books_set_updated_at before update on public.books for each row execute function public.set_updated_at();
drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
drop trigger if exists requests_set_updated_at on public.borrow_requests;
create trigger requests_set_updated_at before update on public.borrow_requests for each row execute function public.set_updated_at();
drop trigger if exists transactions_set_updated_at on public.lending_transactions;
create trigger transactions_set_updated_at before update on public.lending_transactions for each row execute function public.set_updated_at();

create or replace view public.owner_public_profiles with (security_invoker = false) as
select id, full_name, avatar_url, city, state, country from public.profiles where is_profile_complete = true and is_suspended = false;
grant select on public.owner_public_profiles to anon, authenticated;

create or replace function public.is_bookbridge_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.user_roles where user_id = auth.uid() and role = 'admin');
$$;
revoke all on function public.is_bookbridge_admin() from public;
grant execute on function public.is_bookbridge_admin() to authenticated;

create or replace function public.admin_set_profile_suspension(p_user_id uuid, p_suspended boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_bookbridge_admin() then raise exception 'Administrator access required'; end if;
  if p_user_id = auth.uid() then raise exception 'Administrators cannot suspend their own account'; end if;
  update public.profiles set is_suspended = p_suspended, updated_at = now() where id = p_user_id;
  if not found then raise exception 'User not found'; end if;
end; $$;

create or replace function public.admin_remove_book(p_book_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_bookbridge_admin() then raise exception 'Administrator access required'; end if;
  if exists(select 1 from public.lending_transactions where book_id = p_book_id and status <> 'completed') then raise exception 'Cannot remove an actively lent book'; end if;
  update public.books set is_active = false, availability_status = 'removed', updated_at = now() where id = p_book_id;
  if not found then raise exception 'Book not found'; end if;
end; $$;

create or replace function public.admin_update_report(p_report_id uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_bookbridge_admin() then raise exception 'Administrator access required'; end if;
  if p_status not in ('reviewing','resolved','dismissed') then raise exception 'Invalid report status'; end if;
  update public.reports set status = p_status, reviewed_by = auth.uid(), updated_at = now() where id = p_report_id;
  if not found then raise exception 'Report not found'; end if;
end; $$;

create or replace function public.approve_borrow_request(p_request_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare r public.borrow_requests%rowtype; b public.books%rowtype; transaction_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into r from public.borrow_requests where id = p_request_id for update;
  if not found or r.owner_id <> auth.uid() then raise exception 'Request not found'; end if;
  if r.status <> 'pending' then raise exception 'Request is no longer pending'; end if;
  select * into b from public.books where id = r.book_id for update;
  if not found or b.owner_id <> auth.uid() or not b.is_active or b.availability_status <> 'available' then raise exception 'Book is no longer available'; end if;
  if exists (
    select 1 from public.profiles p
    where p.id in (r.requester_id, r.owner_id)
      and (not p.is_profile_complete or p.is_suspended)
  ) then raise exception 'Both participants must have active complete profiles'; end if;
  update public.borrow_requests set status = 'approved', updated_at = now() where id = r.id;
  update public.books set availability_status = 'lent_out', updated_at = now() where id = b.id;
  insert into public.lending_transactions(request_id, book_id, owner_id, borrower_id, expected_return_date)
    values(r.id, r.book_id, r.owner_id, r.requester_id, r.expected_return_date) returning id into transaction_id;
  insert into public.notifications(user_id,title,message,type,related_book_id,related_request_id)
    values(r.requester_id,'Your request was approved','The owner approved your request. You can now contact them to arrange the exchange.','request_approved',r.book_id,r.id);
  with rejected_requests as (
    update public.borrow_requests set status = 'rejected', owner_response = 'This book has been lent to another reader.', updated_at = now()
    where book_id = b.id and id <> r.id and status = 'pending' returning id, requester_id
  )
  insert into public.notifications(user_id,title,message,type,related_book_id,related_request_id)
    select requester_id,'Book no longer available','Another request for this book was approved.','request_rejected',r.book_id,id from rejected_requests;
  return transaction_id;
end; $$;

create or replace function public.respond_to_borrow_request(p_request_id uuid, p_action text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.borrow_requests%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_action not in ('reject','cancel') then raise exception 'Invalid action'; end if;
  select * into r from public.borrow_requests where id = p_request_id for update;
  if not found or r.status <> 'pending' then raise exception 'Request is no longer pending'; end if;
  if p_action = 'reject' and r.owner_id <> auth.uid() then raise exception 'Request not found'; end if;
  if p_action = 'cancel' and r.requester_id <> auth.uid() then raise exception 'Request not found'; end if;
  update public.borrow_requests set status = case when p_action = 'reject' then 'rejected'::public.borrow_request_status else 'cancelled'::public.borrow_request_status end, updated_at = now() where id = r.id;
  insert into public.notifications(user_id,title,message,type,related_book_id,related_request_id)
  values(case when p_action = 'reject' then r.requester_id else r.owner_id end,
    case when p_action = 'reject' then 'Request declined' else 'Request cancelled' end,
    case when p_action = 'reject' then 'The owner declined your request.' else 'A borrower cancelled their request.' end,
    case when p_action = 'reject' then 'request_rejected' else 'request_cancelled' end,r.book_id,r.id);
end; $$;

create or replace function public.confirm_lending_return(p_transaction_id uuid, p_relist boolean default false)
returns text language plpgsql security definer set search_path = '' as $$
declare t public.lending_transactions%rowtype; final_status text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into t from public.lending_transactions where id = p_transaction_id for update;
  if not found or t.status = 'completed' or auth.uid() not in (t.owner_id,t.borrower_id) then raise exception 'Transaction not found'; end if;
  update public.lending_transactions set
    owner_return_confirmed = owner_return_confirmed or (auth.uid() = t.owner_id),
    borrower_return_confirmed = borrower_return_confirmed or (auth.uid() = t.borrower_id),
    relist_after_return = case when auth.uid() = t.owner_id then p_relist else relist_after_return end,
    status = 'return_pending', updated_at = now()
    where id = t.id returning * into t;
  if t.owner_return_confirmed and t.borrower_return_confirmed then
    update public.lending_transactions set status = 'completed', actual_return_date = current_date, updated_at = now() where id = t.id;
    update public.borrow_requests set status = 'completed', updated_at = now() where id = t.request_id;
    update public.books set availability_status = case when t.relist_after_return then 'available'::public.book_availability else 'unavailable'::public.book_availability end, updated_at = now() where id = t.book_id;
    insert into public.notifications(user_id,title,message,type,related_book_id,related_request_id)
    values(t.owner_id,'Book returned','The lending is complete and the book return has been confirmed.','lending_completed',t.book_id,t.request_id),
      (t.borrower_id,'Return confirmed','Both readers confirmed the book return.','lending_completed',t.book_id,t.request_id);
    final_status := 'completed';
  else
    final_status := 'return_pending';
    insert into public.notifications(user_id,title,message,type,related_book_id,related_request_id)
    values(case when auth.uid() = t.owner_id then t.borrower_id else t.owner_id end,'Return confirmation needed','The other reader marked this book as returned. Confirm once the handoff is complete.','return_marked',t.book_id,t.request_id);
  end if;
  return final_status;
end; $$;

create or replace function public.set_book_availability(p_book_id uuid, p_status public.book_availability)
returns void language plpgsql security definer set search_path = '' as $$
declare b public.books%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_status not in ('available','unavailable','removed') then raise exception 'Invalid availability'; end if;
  select * into b from public.books where id = p_book_id for update;
  if not found or b.owner_id <> auth.uid() then raise exception 'Book not found'; end if;
  if not exists(select 1 from public.profiles p where p.id = auth.uid() and p.is_profile_complete and not p.is_suspended) then raise exception 'An active complete profile is required'; end if;
  if exists(select 1 from public.lending_transactions t where t.book_id = b.id and t.status <> 'completed') then raise exception 'A book with an active lending cannot be made available'; end if;
  update public.books set availability_status = p_status, updated_at = now() where id = b.id;
end; $$;

create or replace function public.get_approved_contacts(p_request_id uuid)
returns table (counterparty_name text, counterparty_whatsapp text, book_title text, current_user_is_owner boolean)
language plpgsql security definer set search_path = '' as $$
declare r public.borrow_requests%rowtype; current_user_id uuid;
begin
  current_user_id := auth.uid();
  if current_user_id is null then raise exception 'Authentication required'; end if;
  select * into r from public.borrow_requests where id = p_request_id and status = 'approved';
  if not found or current_user_id not in (r.requester_id, r.owner_id) then raise exception 'Contact unavailable'; end if;
  return query
    select p.full_name, p.whatsapp_number, b.title, current_user_id = r.owner_id
    from public.profiles p join public.books b on b.id = r.book_id
    where p.id = case when current_user_id = r.requester_id then r.owner_id else r.requester_id end
      and p.is_profile_complete and not p.is_suspended;
end; $$;

alter table public.profiles enable row level security;
alter table public.books enable row level security;
alter table public.borrow_requests enable row level security;
alter table public.lending_transactions enable row level security;
alter table public.notifications enable row level security;
alter table public.categories enable row level security;
alter table public.reviews enable row level security;
alter table public.reports enable row level security;
alter table public.user_roles enable row level security;

grant select on public.profiles to authenticated;
grant update (full_name, avatar_url, mobile_number, whatsapp_number, country_code, city, state, country, bio, is_profile_complete) on public.profiles to authenticated;
grant select on public.books, public.categories to anon, authenticated;
grant insert, delete on public.books to authenticated;
grant update (title, author, description, isbn, category, publisher, edition, publication_year, language, condition, cover_image_url, lending_duration_days, city, state, country, is_active) on public.books to authenticated;
grant select, insert on public.borrow_requests to authenticated;
grant select on public.lending_transactions to authenticated;
grant select on public.notifications to authenticated;
grant update (is_read) on public.notifications to authenticated;
grant select, insert on public.reviews, public.reports to authenticated;
grant select on public.user_roles to authenticated;

drop policy if exists profiles_own_select on public.profiles;
create policy profiles_own_select on public.profiles for select to authenticated using (auth.uid() = id);
create policy profiles_admin_select on public.profiles for select to authenticated using (public.is_bookbridge_admin());
drop policy if exists profiles_own_insert on public.profiles;
create policy profiles_own_insert on public.profiles for insert to authenticated with check (auth.uid() = id);
drop policy if exists profiles_own_update on public.profiles;
create policy profiles_own_update on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists books_public_read on public.books;
create policy books_public_read on public.books for select to anon, authenticated using (is_active = true and availability_status <> 'removed');
drop policy if exists books_owner_read on public.books;
create policy books_owner_read on public.books for select to authenticated using (auth.uid() = owner_id);
create policy books_admin_read on public.books for select to authenticated using (public.is_bookbridge_admin());
drop policy if exists books_owner_insert on public.books;
create policy books_owner_insert on public.books for insert to authenticated with check (auth.uid() = owner_id and exists(select 1 from public.profiles p where p.id = auth.uid() and p.is_profile_complete and not p.is_suspended));
drop policy if exists books_owner_update on public.books;
create policy books_owner_update on public.books for update to authenticated
  using (auth.uid() = owner_id and exists(select 1 from public.profiles p where p.id = auth.uid() and p.is_profile_complete and not p.is_suspended))
  with check (auth.uid() = owner_id and exists(select 1 from public.profiles p where p.id = auth.uid() and p.is_profile_complete and not p.is_suspended));
drop policy if exists books_owner_delete on public.books;
create policy books_owner_delete on public.books for delete to authenticated using (auth.uid() = owner_id and availability_status <> 'lent_out');

drop policy if exists requests_participant_read on public.borrow_requests;
create policy requests_participant_read on public.borrow_requests for select to authenticated using (auth.uid() in (requester_id,owner_id));
drop policy if exists requests_requester_insert on public.borrow_requests;
create policy requests_requester_insert on public.borrow_requests for insert to authenticated with check (auth.uid() = requester_id and requester_id <> owner_id and status = 'pending' and expected_return_date >= current_date and exists(select 1 from public.books b join public.profiles p on p.id = auth.uid() where b.id = book_id and b.owner_id = owner_id and b.availability_status = 'available' and b.is_active and p.is_profile_complete and not p.is_suspended));
drop policy if exists requests_participant_update on public.borrow_requests;
-- Request state changes are only allowed through the owner/requester checked RPC below; clients cannot write status directly.

create policy transactions_participant_read on public.lending_transactions for select to authenticated using (auth.uid() in (owner_id,borrower_id));
create policy notifications_own_read on public.notifications for select to authenticated using (auth.uid() = user_id);
create policy notifications_own_update on public.notifications for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy categories_public_read on public.categories for select to anon, authenticated using (true);
create policy reviews_participant_read on public.reviews for select to authenticated using (auth.uid() in (reviewer_id,reviewed_user_id));
create policy reviews_eligible_insert on public.reviews for insert to authenticated with check (
  reviewer_id = auth.uid() and exists(select 1 from public.lending_transactions t where t.id = transaction_id and t.status = 'completed' and auth.uid() in (t.owner_id,t.borrower_id) and reviewed_user_id = case when auth.uid() = t.owner_id then t.borrower_id else t.owner_id end)
);
create policy reports_own_read on public.reports for select to authenticated using (auth.uid() = reporter_id);
create policy reports_admin_read on public.reports for select to authenticated using (public.is_bookbridge_admin());
create policy reports_own_insert on public.reports for insert to authenticated with check (auth.uid() = reporter_id and exists(select 1 from public.books b where b.id = book_id and b.is_active));
create policy roles_self_read on public.user_roles for select to authenticated using (auth.uid() = user_id or public.is_bookbridge_admin());

revoke all on function public.admin_set_profile_suspension(uuid,boolean) from public;
grant execute on function public.admin_set_profile_suspension(uuid,boolean) to authenticated;
revoke all on function public.admin_remove_book(uuid) from public;
grant execute on function public.admin_remove_book(uuid) to authenticated;
revoke all on function public.admin_update_report(uuid,text) from public;
grant execute on function public.admin_update_report(uuid,text) to authenticated;
revoke all on function public.approve_borrow_request(uuid) from public;
grant execute on function public.approve_borrow_request(uuid) to authenticated;
revoke all on function public.respond_to_borrow_request(uuid,text) from public;
grant execute on function public.respond_to_borrow_request(uuid,text) to authenticated;
revoke all on function public.confirm_lending_return(uuid,boolean) from public;
grant execute on function public.confirm_lending_return(uuid,boolean) to authenticated;
revoke all on function public.set_book_availability(uuid,public.book_availability) from public;
grant execute on function public.set_book_availability(uuid,public.book_availability) to authenticated;
revoke all on function public.get_approved_contacts(uuid) from public;
grant execute on function public.get_approved_contacts(uuid) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('book-covers','book-covers',true,5242880,array['image/jpeg','image/png','image/webp']), ('profile-avatars','profile-avatars',true,2097152,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
create policy "Public read book covers" on storage.objects for select to anon, authenticated using (bucket_id = 'book-covers');
create policy "Owners upload their own covers" on storage.objects for insert to authenticated with check (bucket_id = 'book-covers' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Owners update their own covers" on storage.objects for update to authenticated using (bucket_id in ('book-covers','profile-avatars') and (storage.foldername(name))[1] = auth.uid()::text) with check (bucket_id in ('book-covers','profile-avatars') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Public read avatars" on storage.objects for select to anon, authenticated using (bucket_id = 'profile-avatars');
create policy "Owners upload their own avatars" on storage.objects for insert to authenticated with check (bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = auth.uid()::text);

commit;
