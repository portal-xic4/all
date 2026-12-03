create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) between 1 and 80),
  phone text not null check (phone ~ '^\+?[0-9 ()-]{8,20}$'),
  class_name text,
  created_at timestamptz not null default now()
);

grant usage on schema public to authenticated;
alter table public.profiles enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, phone, class_name) on public.profiles to authenticated;

create policy "Users can read their own profile"
  on public.profiles for select
  using ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  profile_name text;
  profile_phone text;
begin
  profile_name := nullif(btrim(new.raw_user_meta_data ->> 'full_name'), '');
  profile_phone := nullif(btrim(new.raw_user_meta_data ->> 'phone'), '');

  if profile_name is null or length(profile_name) > 80 then
    raise exception 'A valid full name is required.';
  end if;
  if profile_phone is null or profile_phone !~ '^\+?[0-9 ()-]{8,20}$' then
    raise exception 'A valid phone number is required.';
  end if;

  insert into public.profiles (id, full_name, phone)
  values (new.id, profile_name, profile_phone);
  return new;
end;
$$;

revoke all on function public.create_profile_for_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

create table public.user_app_state (
  user_id uuid not null references auth.users (id) on delete cascade,
  state_key text not null,
  state_value jsonb,
  primary key (user_id, state_key)
);

alter table public.user_app_state enable row level security;

revoke all on public.user_app_state from anon, authenticated;
grant select, insert, update on public.user_app_state to authenticated;

create policy "Users can read their own app state"
  on public.user_app_state for select
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own app state"
  on public.user_app_state for insert
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own app state"
  on public.user_app_state for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
