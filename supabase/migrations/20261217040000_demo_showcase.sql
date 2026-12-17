begin;

create table if not exists public.demo_profiles (
  id text primary key check (id like 'demo-profile-%'),
  full_name text not null,
  city text not null,
  state text not null,
  country text not null,
  bio text not null,
  is_profile_complete boolean not null default true check (is_profile_complete),
  is_demo boolean not null default true check (is_demo),
  created_at timestamptz not null default now()
);

create table if not exists public.demo_profile_contacts (
  profile_id text primary key references public.demo_profiles(id) on delete cascade,
  email text not null unique check (email like '%@example.com'),
  mobile_number text not null,
  whatsapp_number text not null
);

create table if not exists public.demo_books (
  id text primary key check (id like 'demo-book-%'),
  owner_id text not null references public.demo_profiles(id) on delete restrict,
  title text not null,
  author text not null,
  category text not null,
  description text not null,
  isbn text not null,
  condition text not null check (condition in ('New','Like New','Very Good','Good','Acceptable')),
  availability_status text not null check (availability_status in ('available','pending_request','lent_out','unavailable')),
  city text not null,
  state text not null,
  country text not null,
  cover_style text not null check (cover_style in ('forest','amber','paper','night')),
  is_demo boolean not null default true check (is_demo),
  created_at timestamptz not null default now()
);

create table if not exists public.demo_requests (
  id text primary key check (id like 'demo-request-%'),
  book_id text not null references public.demo_books(id) on delete restrict,
  requester_id text not null references public.demo_profiles(id) on delete restrict,
  owner_id text not null references public.demo_profiles(id) on delete restrict,
  message text not null default '' check (char_length(message) <= 1200),
  requested_duration_days integer not null check (requested_duration_days between 1 and 365),
  expected_return_date date not null,
  status text not null check (status in ('pending','approved','rejected','returned','cancelled')),
  is_demo boolean not null default true check (is_demo),
  created_at timestamptz not null default now(),
  constraint demo_request_not_self check (requester_id <> owner_id)
);

create unique index if not exists demo_requests_one_active_per_pair
  on public.demo_requests(book_id, requester_id) where status in ('pending','approved');

create table if not exists public.demo_transactions (
  id text primary key check (id like 'demo-transaction-%'),
  request_id text not null unique references public.demo_requests(id) on delete restrict,
  book_id text not null references public.demo_books(id) on delete restrict,
  owner_id text not null references public.demo_profiles(id) on delete restrict,
  borrower_id text not null references public.demo_profiles(id) on delete restrict,
  start_date date not null,
  expected_return_date date not null,
  actual_return_date date,
  status text not null check (status in ('active','return_pending','completed')),
  is_demo boolean not null default true check (is_demo),
  created_at timestamptz not null default now(),
  constraint demo_transaction_not_self check (owner_id <> borrower_id)
);

create unique index if not exists demo_transactions_one_active_per_book
  on public.demo_transactions(book_id) where status <> 'completed';

create table if not exists public.demo_notifications (
  id text primary key check (id like 'demo-notification-%'),
  user_id text not null references public.demo_profiles(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null check (type in ('request_received','request_approved','request_rejected','return_reminder','listing_success','return_marked','lending_completed')),
  related_book_id text references public.demo_books(id) on delete set null,
  related_request_id text references public.demo_requests(id) on delete set null,
  is_read boolean not null default false,
  is_demo boolean not null default true check (is_demo),
  created_at timestamptz not null default now()
);

create table if not exists public.demo_reviews (
  id text primary key check (id like 'demo-review-%'),
  transaction_id text not null references public.demo_transactions(id) on delete restrict,
  book_id text not null references public.demo_books(id) on delete restrict,
  reviewer_id text not null references public.demo_profiles(id) on delete restrict,
  reviewed_user_id text not null references public.demo_profiles(id) on delete restrict,
  rating integer not null check (rating between 1 and 5),
  comment text not null,
  is_demo boolean not null default true check (is_demo),
  created_at timestamptz not null default now(),
  constraint demo_review_not_self check (reviewer_id <> reviewed_user_id),
  unique (transaction_id, reviewer_id)
);

alter table public.demo_profiles enable row level security;
alter table public.demo_profile_contacts enable row level security;
alter table public.demo_books enable row level security;
alter table public.demo_requests enable row level security;
alter table public.demo_transactions enable row level security;
alter table public.demo_notifications enable row level security;
alter table public.demo_reviews enable row level security;

revoke all on table public.demo_profiles, public.demo_profile_contacts, public.demo_books,
  public.demo_requests, public.demo_transactions, public.demo_notifications, public.demo_reviews
  from public, anon, authenticated;

grant select on public.demo_profiles to anon, authenticated;
grant select on public.demo_books, public.demo_requests, public.demo_transactions,
  public.demo_notifications, public.demo_reviews to anon, authenticated;

do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'demo_profiles' and policyname = 'demo_profiles_public_read') then
    create policy demo_profiles_public_read on public.demo_profiles for select to anon, authenticated using (is_demo);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'demo_books' and policyname = 'demo_books_public_read') then
    create policy demo_books_public_read on public.demo_books for select to anon, authenticated using (is_demo);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'demo_requests' and policyname = 'demo_requests_public_read') then
    create policy demo_requests_public_read on public.demo_requests for select to anon, authenticated using (is_demo);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'demo_transactions' and policyname = 'demo_transactions_public_read') then
    create policy demo_transactions_public_read on public.demo_transactions for select to anon, authenticated using (is_demo);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'demo_notifications' and policyname = 'demo_notifications_public_read') then
    create policy demo_notifications_public_read on public.demo_notifications for select to anon, authenticated using (is_demo);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'demo_reviews' and policyname = 'demo_reviews_public_read') then
    create policy demo_reviews_public_read on public.demo_reviews for select to anon, authenticated using (is_demo);
  end if;
end $$;

create or replace function public.demo_submit_request(
  p_book_id text,
  p_requester_id text,
  p_message text,
  p_duration_days integer
) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_book public.demo_books%rowtype;
  request_id text := 'demo-request-' || gen_random_uuid()::text;
begin
  if p_message is null or char_length(p_message) > 1200 then raise exception 'Message is too long'; end if;
  if p_duration_days is null or p_duration_days < 1 or p_duration_days > 365 then raise exception 'Invalid lending duration'; end if;
  select * into selected_book from public.demo_books where id = p_book_id and is_demo and availability_status = 'available' for update;
  if not found then raise exception 'This demo book is no longer available'; end if;
  if p_requester_id = selected_book.owner_id or not exists (select 1 from public.demo_profiles where id = p_requester_id and is_demo and is_profile_complete) then
    raise exception 'Choose a different demo reader';
  end if;
  insert into public.demo_requests (id,book_id,requester_id,owner_id,message,requested_duration_days,expected_return_date,status)
  values (request_id,p_book_id,p_requester_id,selected_book.owner_id,p_message,p_duration_days,current_date + p_duration_days,'pending');
  update public.demo_books set availability_status = 'pending_request' where id = p_book_id;
  insert into public.demo_notifications (id,user_id,title,message,type,related_book_id,related_request_id)
  values ('demo-notification-' || gen_random_uuid()::text,selected_book.owner_id,'New demo borrow request','A demo reader requested “' || selected_book.title || '”.','request_received',p_book_id,request_id);
  return request_id;
end;
$$;

create or replace function public.demo_resolve_request(p_request_id text, p_action text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_request public.demo_requests%rowtype;
  selected_book public.demo_books%rowtype;
  transaction_id text;
  other_request record;
begin
  if p_action not in ('approve','reject') then raise exception 'Invalid demo action'; end if;
  select * into selected_request from public.demo_requests where id = p_request_id and is_demo for update;
  if not found or selected_request.status <> 'pending' then raise exception 'This demo request is no longer pending'; end if;
  select * into selected_book from public.demo_books where id = selected_request.book_id and is_demo for update;
  if not found then raise exception 'Demo book not found'; end if;
  if p_action = 'reject' then
    update public.demo_requests set status = 'rejected' where id = selected_request.id;
    insert into public.demo_notifications (id,user_id,title,message,type,related_book_id,related_request_id)
    values ('demo-notification-' || gen_random_uuid()::text,selected_request.requester_id,'Demo request declined','The demo owner declined this request.','request_rejected',selected_request.book_id,selected_request.id);
    if not exists (select 1 from public.demo_requests where book_id = selected_book.id and status = 'pending' and id <> selected_request.id) then
      update public.demo_books set availability_status = 'available' where id = selected_book.id and availability_status = 'pending_request';
    end if;
    return 'rejected';
  end if;
  if selected_book.availability_status not in ('available','pending_request') then raise exception 'This demo book is no longer available'; end if;
  update public.demo_requests set status = 'approved' where id = selected_request.id;
  update public.demo_books set availability_status = 'lent_out' where id = selected_book.id;
  transaction_id := 'demo-transaction-' || gen_random_uuid()::text;
  insert into public.demo_transactions (id,request_id,book_id,owner_id,borrower_id,start_date,expected_return_date,status)
  values (transaction_id,selected_request.id,selected_request.book_id,selected_request.owner_id,selected_request.requester_id,current_date,selected_request.expected_return_date,'active');
  insert into public.demo_notifications (id,user_id,title,message,type,related_book_id,related_request_id)
  values ('demo-notification-' || gen_random_uuid()::text,selected_request.requester_id,'Demo request approved','The demo owner approved the request.','request_approved',selected_request.book_id,selected_request.id);
  for other_request in
    update public.demo_requests set status = 'rejected'
    where book_id = selected_book.id and id <> selected_request.id and status = 'pending'
    returning id,requester_id
  loop
    insert into public.demo_notifications (id,user_id,title,message,type,related_book_id,related_request_id)
    values ('demo-notification-' || gen_random_uuid()::text,other_request.requester_id,'Demo book no longer available','Another demo request was approved.','request_rejected',selected_book.id,other_request.id);
  end loop;
  return transaction_id;
end;
$$;

create or replace function public.demo_confirm_return(p_transaction_id text, p_relist boolean default true)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_transaction public.demo_transactions%rowtype;
begin
  select * into selected_transaction from public.demo_transactions where id = p_transaction_id and is_demo for update;
  if not found or selected_transaction.status <> 'active' then raise exception 'This demo lending is no longer active'; end if;
  update public.demo_transactions set status = 'completed', actual_return_date = current_date where id = selected_transaction.id;
  update public.demo_requests set status = 'returned' where id = selected_transaction.request_id;
  update public.demo_books set availability_status = case when p_relist then 'available' else 'unavailable' end where id = selected_transaction.book_id;
  insert into public.demo_notifications (id,user_id,title,message,type,related_book_id,related_request_id)
  values
    ('demo-notification-' || gen_random_uuid()::text,selected_transaction.owner_id,'Demo book returned','The demo lending has been marked complete.','lending_completed',selected_transaction.book_id,selected_transaction.request_id),
    ('demo-notification-' || gen_random_uuid()::text,selected_transaction.borrower_id,'Demo return confirmed','The demo book is back with its owner.','lending_completed',selected_transaction.book_id,selected_transaction.request_id);
  return 'completed';
end;
$$;

create or replace function public.demo_get_approved_contact(p_request_id text)
returns table (owner_name text, whatsapp_number text, book_title text)
language sql
stable
security definer
set search_path = ''
as $$
  select profile.full_name, contact.whatsapp_number, book.title
  from public.demo_requests request
  join public.demo_profiles profile on profile.id = request.owner_id and profile.is_demo
  join public.demo_profile_contacts contact on contact.profile_id = profile.id
  join public.demo_books book on book.id = request.book_id and book.is_demo
  where request.id = p_request_id and request.is_demo and request.status = 'approved'
$$;

revoke all on function public.demo_submit_request(text,text,text,integer) from public;
revoke all on function public.demo_resolve_request(text,text) from public;
revoke all on function public.demo_confirm_return(text,boolean) from public;
revoke all on function public.demo_get_approved_contact(text) from public;
grant execute on function public.demo_submit_request(text,text,text,integer) to anon, authenticated;
grant execute on function public.demo_resolve_request(text,text) to anon, authenticated;
grant execute on function public.demo_confirm_return(text,boolean) to anon, authenticated;
grant execute on function public.demo_get_approved_contact(text) to anon, authenticated;

insert into public.demo_profiles (id,full_name,city,state,country,bio) values
('demo-profile-001','Avery Linden','Harborlight','North Coast','United States','A curious reader who loves practical science and quiet mysteries.'),
('demo-profile-002','Milo Hartwell','Maple Quay','East Reach','United States','Collects well-loved programming books and passes them along.'),
('demo-profile-003','Nia Bellweather','Cedar Vale','Westmere','United States','Reads across history, literature, and the natural world.'),
('demo-profile-004','Theo Marlowe','Juniper Bay','South Cape','United States','A neighborhood engineer with a shelf full of useful ideas.'),
('demo-profile-005','Sana Wren','Silver Fern','North Coast','United States','Enjoys thoughtful fiction and books that make big ideas approachable.'),
('demo-profile-006','Rowan Finch','Foxglove Point','East Reach','United States','Shares study guides and favorite stories with local readers.'),
('demo-profile-007','Iris Calder','Blue Heron','Westmere','United States','A lifelong learner with a soft spot for mathematics.'),
('demo-profile-008','Ezra Moss','Willow Crossing','South Cape','United States','Keeps a small shelf of books for curious neighbors.'),
('demo-profile-009','Lena Solstice','Tideglass','North Coast','United States','Interested in design, business, and the history behind everyday things.'),
('demo-profile-010','Ari Fenwick','Stonebridge Cove','East Reach','United States','Reads widely and believes every book deserves another reader.')
on conflict (id) do nothing;

insert into public.demo_profile_contacts (profile_id,email,mobile_number,whatsapp_number) values
('demo-profile-001','avery.linden@example.com','+12025550101','+12025550101'),
('demo-profile-002','milo.hartwell@example.com','+12025550102','+12025550102'),
('demo-profile-003','nia.bellweather@example.com','+12025550103','+12025550103'),
('demo-profile-004','theo.marlowe@example.com','+12025550104','+12025550104'),
('demo-profile-005','sana.wren@example.com','+12025550105','+12025550105'),
('demo-profile-006','rowan.finch@example.com','+12025550106','+12025550106'),
('demo-profile-007','iris.calder@example.com','+12025550107','+12025550107'),
('demo-profile-008','ezra.moss@example.com','+12025550108','+12025550108'),
('demo-profile-009','lena.solstice@example.com','+12025550109','+12025550109'),
('demo-profile-010','ari.fenwick@example.com','+12025550110','+12025550110')
on conflict (profile_id) do nothing;

insert into public.demo_books (id,owner_id,title,author,category,description,isbn,condition,availability_status,city,state,country,cover_style,created_at) values
('demo-book-001','demo-profile-001','The Quiet Logic of Things','Maren Vale','Computer Science','A friendly tour through the ideas that make everyday software dependable, from clear interfaces to careful testing.','DEMO-CS-001','Very Good','pending_request','Harborlight','North Coast','United States','forest','2026-12-14T10:00:00Z'),
('demo-book-002','demo-profile-002','Small Programs, Wide Worlds','Jonah Reed','Programming','Short projects introduce readable code, practical debugging, and the habit of building one useful thing at a time.','DEMO-PR-002','Good','pending_request','Maple Quay','East Reach','United States','amber','2026-12-13T09:00:00Z'),
('demo-book-003','demo-profile-003','Patterns for Patient Data','Elowen Finch','Artificial Intelligence','An accessible fictional primer on datasets, model evaluation, and asking better questions of automated systems.','DEMO-AI-003','Like New','pending_request','Cedar Vale','Westmere','United States','paper','2026-12-12T08:00:00Z'),
('demo-book-004','demo-profile-004','The Algorithm Garden','Tomas Alder','Data Structures & Algorithms','Visual explanations of trees, graphs, and sorting, framed as a collection of small problems to solve.','DEMO-DS-004','Very Good','lent_out','Juniper Bay','South Cape','United States','night','2026-12-11T07:00:00Z'),
('demo-book-005','demo-profile-005','Bridges Made of Questions','Asha Bell','Engineering','A fictional introduction to structural thinking, materials, and the trade-offs behind resilient design.','DEMO-EN-005','Good','lent_out','Silver Fern','North Coast','United States','forest','2026-12-10T06:00:00Z'),
('demo-book-006','demo-profile-006','A Map of Numberland','Cleo Hart','Mathematics','A story-led collection of number puzzles, geometric patterns, and ways to build confidence with proofs.','DEMO-MA-006','Like New','lent_out','Foxglove Point','East Reach','United States','amber','2026-12-09T05:00:00Z'),
('demo-book-007','demo-profile-007','Field Notes from the Blue Hour','Rhea Wills','Science','A fictional field journal following a small coastal research team through a season of observations.','DEMO-SC-007','Acceptable','available','Blue Heron','Westmere','United States','paper','2026-12-08T04:00:00Z'),
('demo-book-008','demo-profile-008','Letters from the Lantern Room','Noah Venn','Literature','A set of linked letters about friendship, memory, and the stories people keep for one another.','DEMO-LI-008','Very Good','available','Willow Crossing','South Cape','United States','night','2026-12-07T03:00:00Z'),
('demo-book-009','demo-profile-009','The Orchard at the Edge of Rain','Mira Sol','Fiction','A quiet fictional novel about a family-run orchard and a town learning how to begin again.','DEMO-FI-009','Good','available','Tideglass','North Coast','United States','forest','2026-12-06T02:00:00Z'),
('demo-book-010','demo-profile-010','Make Room for the Next Step','Perry Ash','Self-Development','Gentle exercises for setting a realistic direction, learning from setbacks, and noticing incremental progress.','DEMO-SD-010','Like New','available','Stonebridge Cove','East Reach','United States','amber','2026-12-05T01:00:00Z'),
('demo-book-011','demo-profile-001','The Clockmaker’s Atlas','Ivo North','History','A fictional atlas of inventions and the communities that shaped how people measure and share time.','DEMO-HI-011','Very Good','available','Harborlight','North Coast','United States','paper','2026-12-04T10:00:00Z'),
('demo-book-012','demo-profile-002','A Ledger for New Ideas','June Mercer','Business','A practical fictional workbook on customer interviews, ethical experiments, and building a durable small venture.','DEMO-BU-012','Good','unavailable','Maple Quay','East Reach','United States','night','2026-12-03T09:00:00Z'),
('demo-book-013','demo-profile-003','The Long Exam Morning','Talia Moss','Competitive Examinations','A study companion with fictional practice schedules, calm review routines, and sample reasoning exercises.','DEMO-CE-013','Like New','available','Cedar Vale','Westmere','United States','forest','2026-12-02T08:00:00Z'),
('demo-book-014','demo-profile-004','Signals in the Stack','Remy Cole','Computer Science','A concise fictional guide to networks, protocols, and the design choices that keep services understandable.','DEMO-CS-014','Good','available','Juniper Bay','South Cape','United States','amber','2026-12-01T07:00:00Z'),
('demo-book-015','demo-profile-005','The Good Error','Luca Fern','Programming','A collection of tiny programming challenges that treat mistakes as clues rather than dead ends.','DEMO-PR-015','Very Good','available','Silver Fern','North Coast','United States','paper','2026-11-30T06:00:00Z'),
('demo-book-016','demo-profile-006','Machines That Learn Slowly','Amara Quill','Artificial Intelligence','A fictional guide to learning systems that emphasizes evaluation, uncertainty, and responsible deployment.','DEMO-AI-016','Like New','pending_request','Foxglove Point','East Reach','United States','night','2026-11-29T05:00:00Z'),
('demo-book-017','demo-profile-007','Graph Paper City','Eli Rowan','Data Structures & Algorithms','A playful tour through graph problems, route finding, and the hidden structure of connected systems.','DEMO-DS-017','Good','available','Blue Heron','Westmere','United States','forest','2026-11-28T04:00:00Z'),
('demo-book-018','demo-profile-008','Workshop of Small Engines','Nell Harper','Engineering','Fictional workshop notes on mechanisms, repair-minded design, and making prototypes safer to test.','DEMO-EN-018','Acceptable','available','Willow Crossing','South Cape','United States','amber','2026-11-27T03:00:00Z'),
('demo-book-019','demo-profile-009','The Geometry of Windows','Soren Lake','Mathematics','An illustrated fictional course in symmetry, measurement, and the mathematics of everyday spaces.','DEMO-MA-019','Very Good','available','Tideglass','North Coast','United States','paper','2026-11-26T02:00:00Z'),
('demo-book-020','demo-profile-010','Tidepool Observations','Willa Brook','Science','A naturalist’s fictional notebook of shoreline habitats, careful measurements, and seasonal change.','DEMO-SC-020','Good','available','Stonebridge Cove','East Reach','United States','night','2026-11-25T01:00:00Z'),
('demo-book-021','demo-profile-001','The Borrowed Constellation','Eden Lark','Literature','A lyrical fictional collection about neighbors who discover a shared archive of night-sky stories.','DEMO-LI-021','Like New','available','Harborlight','North Coast','United States','forest','2026-11-24T10:00:00Z'),
('demo-book-022','demo-profile-002','A House That Remembers Spring','Mina Grey','Fiction','A fictional family story told through a changing house, a garden, and the objects left behind.','DEMO-FI-022','Very Good','available','Maple Quay','East Reach','United States','amber','2026-11-23T09:00:00Z'),
('demo-book-023','demo-profile-003','Practice for the Uncertain Day','Oren Vale','Self-Development','Short fictional prompts for focusing attention, making a manageable plan, and asking for support.','DEMO-SD-023','Good','available','Cedar Vale','Westmere','United States','paper','2026-11-22T08:00:00Z'),
('demo-book-024','demo-profile-004','The Cartographers of Ember Bay','Lydia Pike','History','A fictional local history of mapmakers, ferries, and the changing shape of a harbor community.','DEMO-HI-024','Like New','available','Juniper Bay','South Cape','United States','night','2026-11-21T07:00:00Z'),
('demo-book-025','demo-profile-005','The Cooperative Notebook','Finn Alder','Business','A fictional field guide to shared ownership, thoughtful planning, and neighborhood-scale enterprise.','DEMO-BU-025','Very Good','available','Silver Fern','North Coast','United States','forest','2026-11-20T06:00:00Z'),
('demo-book-026','demo-profile-006','Reasoning Under the Open Sky','Maya Wren','Competitive Examinations','Fictional timed practice sets for logic, reading comprehension, and quantitative reasoning.','DEMO-CE-026','Good','available','Foxglove Point','East Reach','United States','amber','2026-11-19T05:00:00Z'),
('demo-book-027','demo-profile-007','Readable Systems','Tobin Vale','Computer Science','A fictional handbook on naming, boundaries, observability, and making complex systems easier to maintain.','DEMO-CS-027','Like New','available','Blue Heron','Westmere','United States','paper','2026-11-18T04:00:00Z'),
('demo-book-028','demo-profile-008','Loops, Lists, and Lanterns','Pia North','Programming','A beginner-friendly fictional workbook for learning control flow by building small interactive stories.','DEMO-PR-028','Good','available','Willow Crossing','South Cape','United States','night','2026-11-17T03:00:00Z'),
('demo-book-029','demo-profile-009','The Model Garden','Ari Sol','Artificial Intelligence','Fictional case studies in model testing, data stewardship, and knowing when not to automate.','DEMO-AI-029','Very Good','available','Tideglass','North Coast','United States','forest','2026-11-16T02:00:00Z'),
('demo-book-030','demo-profile-010','Routes Through a Thousand Nodes','Bea Moss','Data Structures & Algorithms','A fictional collection of graph and search exercises with step-by-step visual explanations.','DEMO-DS-030','Acceptable','available','Stonebridge Cove','East Reach','United States','amber','2026-11-15T01:00:00Z'),
('demo-book-031','demo-profile-001','Materials for a Kinder Bridge','Cyrus Bell','Engineering','A fictional introduction to sustainable materials, load paths, and community-minded infrastructure.','DEMO-EN-031','Good','available','Harborlight','North Coast','United States','paper','2026-11-14T10:00:00Z'),
('demo-book-032','demo-profile-002','Proofs by the Window','Inez Hart','Mathematics','An approachable fictional set of proofs and puzzles built around patterns seen in daily life.','DEMO-MA-032','Very Good','available','Maple Quay','East Reach','United States','night','2026-11-13T09:00:00Z'),
('demo-book-033','demo-profile-003','The Field Station at Dusk','Omar Finch','Science','A fictional account of a small research team studying migration, weather, and local ecosystems.','DEMO-SC-033','Like New','available','Cedar Vale','Westmere','United States','forest','2026-11-12T08:00:00Z'),
('demo-book-034','demo-profile-004','A Shelf of Unsent Letters','Mara Pike','Literature','A fictional novel about a community reading room and the letters that gradually bring its visitors together.','DEMO-LI-034','Good','available','Juniper Bay','South Cape','United States','amber','2026-11-11T07:00:00Z'),
('demo-book-035','demo-profile-005','The Last Train to Bellflower','Jules Wren','Fiction','A hopeful fictional mystery set on a coastal rail line during the final week of its old timetable.','DEMO-FI-035','Very Good','available','Silver Fern','North Coast','United States','paper','2026-11-10T06:00:00Z'),
('demo-book-036','demo-profile-006','Build a Habit of Beginning','Nora Vale','Self-Development','A fictional workbook about small experiments, compassionate routines, and making room for a fresh start.','DEMO-SD-036','Like New','available','Foxglove Point','East Reach','United States','night','2026-11-09T05:00:00Z')
on conflict (id) do nothing;

insert into public.demo_requests (id,book_id,requester_id,owner_id,message,requested_duration_days,expected_return_date,status,created_at) values
('demo-request-001','demo-book-001','demo-profile-002','demo-profile-001','I’m exploring dependable software design for a study group.','14','2026-12-28','pending','2026-12-15T10:00:00Z'),
('demo-request-002','demo-book-002','demo-profile-003','demo-profile-002','Could I borrow this for a weekend project?','21','2027-01-02','pending','2026-12-14T10:00:00Z'),
('demo-request-003','demo-book-003','demo-profile-004','demo-profile-003','This sounds like a good introduction for our reading circle.','10','2026-12-27','pending','2026-12-13T10:00:00Z'),
('demo-request-004','demo-book-004','demo-profile-005','demo-profile-004','I’d like to work through the graph chapters.','14','2026-12-29','approved','2026-12-12T10:00:00Z'),
('demo-request-005','demo-book-005','demo-profile-006','demo-profile-005','Our neighborhood group is learning about resilient design.','28','2027-01-08','approved','2026-12-11T10:00:00Z'),
('demo-request-006','demo-book-006','demo-profile-007','demo-profile-006','I’m revisiting geometry and number puzzles.','14','2026-12-24','approved','2026-12-10T10:00:00Z'),
('demo-request-007','demo-book-007','demo-profile-008','demo-profile-007','I’m interested in the field journal format.','7','2026-12-20','rejected','2026-12-09T10:00:00Z'),
('demo-request-008','demo-book-008','demo-profile-009','demo-profile-008','Would love to read this with a friend.','14','2026-12-22','rejected','2026-12-08T10:00:00Z'),
('demo-request-009','demo-book-009','demo-profile-010','demo-profile-009','I enjoy quiet stories set in small communities.','21','2026-12-29','rejected','2026-12-07T10:00:00Z'),
('demo-request-010','demo-book-010','demo-profile-001','demo-profile-010','I’m looking for a gentle planning workbook.','14','2026-12-19','returned','2026-12-06T10:00:00Z'),
('demo-request-011','demo-book-011','demo-profile-002','demo-profile-001','This atlas sounds perfect for my history group.','10','2026-12-18','returned','2026-12-05T10:00:00Z'),
('demo-request-012','demo-book-012','demo-profile-004','demo-profile-002','I’d like to study the cooperative planning chapters.','14','2026-12-17','returned','2026-12-04T10:00:00Z'),
('demo-request-013','demo-book-013','demo-profile-005','demo-profile-003','I’m preparing a small study schedule.','14','2026-12-23','cancelled','2026-12-03T10:00:00Z'),
('demo-request-014','demo-book-014','demo-profile-006','demo-profile-004','Could I read the network chapters this month?','21','2026-12-25','cancelled','2026-12-02T10:00:00Z'),
('demo-request-015','demo-book-015','demo-profile-007','demo-profile-005','I’m learning to write clearer small programs.','7','2026-12-15','cancelled','2026-12-01T10:00:00Z'),
('demo-request-016','demo-book-016','demo-profile-009','demo-profile-006','I’m researching careful model evaluation.','14','2026-12-30','pending','2026-11-30T10:00:00Z')
on conflict (id) do nothing;

insert into public.demo_transactions (id,request_id,book_id,owner_id,borrower_id,start_date,expected_return_date,actual_return_date,status,created_at) values
('demo-transaction-004','demo-request-004','demo-book-004','demo-profile-004','demo-profile-005','2026-12-12','2026-12-29',null,'active','2026-12-12T10:10:00Z'),
('demo-transaction-005','demo-request-005','demo-book-005','demo-profile-005','demo-profile-006','2026-12-11','2027-01-08',null,'active','2026-12-11T10:10:00Z'),
('demo-transaction-006','demo-request-006','demo-book-006','demo-profile-006','demo-profile-007','2026-12-10','2026-12-24',null,'active','2026-12-10T10:10:00Z'),
('demo-transaction-010','demo-request-010','demo-book-010','demo-profile-010','demo-profile-001','2026-12-06','2026-12-19','2026-12-17','completed','2026-12-06T10:10:00Z'),
('demo-transaction-011','demo-request-011','demo-book-011','demo-profile-001','demo-profile-002','2026-12-05','2026-12-18','2026-12-16','completed','2026-12-05T10:10:00Z'),
('demo-transaction-012','demo-request-012','demo-book-012','demo-profile-002','demo-profile-004','2026-12-04','2026-12-17','2026-12-15','completed','2026-12-04T10:10:00Z')
on conflict (id) do nothing;

insert into public.demo_notifications (id,user_id,title,message,type,related_book_id,related_request_id,is_read,created_at) values
('demo-notification-001','demo-profile-001','New demo borrow request','A reader requested The Quiet Logic of Things.','request_received','demo-book-001','demo-request-001',false,'2026-12-15T10:01:00Z'),
('demo-notification-002','demo-profile-002','New demo borrow request','A reader requested Small Programs, Wide Worlds.','request_received','demo-book-002','demo-request-002',false,'2026-12-14T10:01:00Z'),
('demo-notification-003','demo-profile-003','New demo borrow request','A reader requested Patterns for Patient Data.','request_received','demo-book-003','demo-request-003',false,'2026-12-13T10:01:00Z'),
('demo-notification-004','demo-profile-005','Demo request approved','The demo owner approved The Algorithm Garden.','request_approved','demo-book-004','demo-request-004',false,'2026-12-12T10:02:00Z'),
('demo-notification-005','demo-profile-006','Demo request approved','The demo owner approved Bridges Made of Questions.','request_approved','demo-book-005','demo-request-005',false,'2026-12-11T10:02:00Z'),
('demo-notification-006','demo-profile-007','Demo request approved','The demo owner approved A Map of Numberland.','request_approved','demo-book-006','demo-request-006',false,'2026-12-10T10:02:00Z'),
('demo-notification-007','demo-profile-008','Demo request declined','The demo owner declined Field Notes from the Blue Hour.','request_rejected','demo-book-007','demo-request-007',true,'2026-12-09T10:02:00Z'),
('demo-notification-008','demo-profile-009','Demo request declined','The demo owner declined Letters from the Lantern Room.','request_rejected','demo-book-008','demo-request-008',true,'2026-12-08T10:02:00Z'),
('demo-notification-009','demo-profile-010','Demo request declined','The demo owner declined The Orchard at the Edge of Rain.','request_rejected','demo-book-009','demo-request-009',true,'2026-12-07T10:02:00Z'),
('demo-notification-010','demo-profile-001','Demo return confirmed','Make Room for the Next Step was returned.','lending_completed','demo-book-010','demo-request-010',true,'2026-12-17T10:02:00Z'),
('demo-notification-011','demo-profile-002','Demo return confirmed','The Clockmaker’s Atlas was returned.','lending_completed','demo-book-011','demo-request-011',true,'2026-12-16T10:02:00Z'),
('demo-notification-012','demo-profile-004','Demo return confirmed','A Ledger for New Ideas was returned.','lending_completed','demo-book-012','demo-request-012',true,'2026-12-15T10:02:00Z'),
('demo-notification-013','demo-profile-004','Return reminder','The demo lending period ends soon for The Algorithm Garden.','return_reminder','demo-book-004','demo-request-004',false,'2026-12-16T08:00:00Z'),
('demo-notification-014','demo-profile-005','Return reminder','The demo lending period ends soon for Bridges Made of Questions.','return_reminder','demo-book-005','demo-request-005',false,'2026-12-16T08:05:00Z'),
('demo-notification-015','demo-profile-006','Return reminder','The demo lending period ends soon for A Map of Numberland.','return_reminder','demo-book-006','demo-request-006',true,'2026-12-15T08:00:00Z'),
('demo-notification-016','demo-profile-007','Listing shared','Tidepool Observations is now on the demo shelf.','listing_success','demo-book-020',null,true,'2026-11-25T09:00:00Z'),
('demo-notification-017','demo-profile-008','Listing shared','Graph Paper City is now on the demo shelf.','listing_success','demo-book-017',null,true,'2026-11-28T09:00:00Z'),
('demo-notification-018','demo-profile-009','Listing shared','The Cooperative Notebook is now on the demo shelf.','listing_success','demo-book-025',null,true,'2026-11-20T09:00:00Z'),
('demo-notification-019','demo-profile-003','Request cancelled','A demo reader cancelled The Long Exam Morning.','request_rejected','demo-book-013','demo-request-013',true,'2026-12-03T11:00:00Z'),
('demo-notification-020','demo-profile-004','Request cancelled','A demo reader cancelled Signals in the Stack.','request_rejected','demo-book-014','demo-request-014',true,'2026-12-02T11:00:00Z')
on conflict (id) do nothing;

insert into public.demo_reviews (id,transaction_id,book_id,reviewer_id,reviewed_user_id,rating,comment,created_at) values
('demo-review-001','demo-transaction-010','demo-book-010','demo-profile-001','demo-profile-010',5,'A thoughtful handoff and a genuinely helpful set of exercises.','2026-12-17T11:00:00Z'),
('demo-review-002','demo-transaction-010','demo-book-010','demo-profile-010','demo-profile-001',5,'Returned right on time; the book came back in lovely condition.','2026-12-17T11:05:00Z'),
('demo-review-003','demo-transaction-011','demo-book-011','demo-profile-002','demo-profile-001',4,'A fascinating read and an easy neighborhood exchange.','2026-12-16T11:00:00Z'),
('demo-review-004','demo-transaction-011','demo-book-011','demo-profile-001','demo-profile-002',5,'Great communication throughout the lending.','2026-12-16T11:05:00Z'),
('demo-review-005','demo-transaction-012','demo-book-012','demo-profile-004','demo-profile-002',5,'The shared notebook sparked a useful conversation.','2026-12-15T11:00:00Z'),
('demo-review-006','demo-transaction-012','demo-book-012','demo-profile-002','demo-profile-004',4,'A smooth exchange and a careful return.','2026-12-15T11:05:00Z')
on conflict (id) do nothing;

commit;
