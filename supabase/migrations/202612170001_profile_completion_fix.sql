begin;

alter table public.profiles
  add column if not exists avatar_url text,
  add column if not exists mobile_number text not null default '',
  add column if not exists whatsapp_number text not null default '',
  add column if not exists country_code text not null default '',
  add column if not exists city text not null default '',
  add column if not exists state text,
  add column if not exists country text not null default '',
  add column if not exists bio text,
  add column if not exists is_profile_complete boolean not null default false,
  add column if not exists is_suspended boolean not null default false,
  add column if not exists updated_at timestamptz not null default now();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, avatar_url)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      ''
    ),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create or replace function public.set_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_profile_updated_at();

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_completed_required_fields'
  ) then
    alter table public.profiles
      add constraint profiles_completed_required_fields check (
        not is_profile_complete or (
          char_length(trim(full_name)) >= 2
          and char_length(mobile_number) between 8 and 16
          and translate(substring(mobile_number from 2), '0123456789', '') = ''
          and char_length(whatsapp_number) between 8 and 16
          and translate(substring(whatsapp_number from 2), '0123456789', '') = ''
          and char_length(country_code) between 2 and 4
          and left(country_code, 1) = '+'
          and translate(substring(country_code from 2), '0123456789', '') = ''
          and char_length(trim(city)) > 0
          and char_length(trim(country)) > 0
          and mobile_number like country_code || '%'
          and whatsapp_number like country_code || '%'
        )
      );
  end if;
end;
$$;

alter table public.profiles enable row level security;

grant select on public.profiles to authenticated;
grant insert (id, full_name, email, mobile_number, whatsapp_number, country_code, city, state, country, bio, is_profile_complete) on public.profiles to authenticated;
grant update (full_name, email, mobile_number, whatsapp_number, country_code, city, state, country, bio, is_profile_complete) on public.profiles to authenticated;

 drop policy if exists profiles_own_select on public.profiles;
 drop policy if exists profiles_own_insert on public.profiles;
 drop policy if exists profiles_own_update on public.profiles;
create policy profiles_own_select
  on public.profiles for select to authenticated
  using (auth.uid() = id);
create policy profiles_own_insert
  on public.profiles for insert to authenticated
  with check (auth.uid() = id);
create policy profiles_own_update
  on public.profiles for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

commit;
