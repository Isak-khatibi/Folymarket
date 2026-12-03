-- Folymarket: accounts and friend groups.
-- Paste this whole file into Supabase → SQL Editor → "Run" (once).

-- ---------------------------------------------------------------------------
-- Profiles: one row per user, created automatically when someone signs up.
-- (Supabase keeps the login itself in auth.users; this is our public info.)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  avatar_url text,
  created_at timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(new.email, '@', 1)
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Friend groups and who is in them. Each member gets their own play-point
-- balance per group, so a bad week in one group doesn't affect another.
-- ---------------------------------------------------------------------------
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 50),
  invite_code text not null unique,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  -- Points at profiles (not auth.users) so the app can fetch names with members.
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  points integer not null default 1000,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index group_members_user_id_idx on public.group_members (user_id);

-- ---------------------------------------------------------------------------
-- Row Level Security: the database itself decides who may read what.
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;

-- Helper used by the policies below. "security definer" lets it look at
-- group_members without triggering those same policies again (no loop).
create function public.is_group_member(gid uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.group_members
    where group_id = gid and user_id = auth.uid()
  );
$$;

-- You can see your own profile and the profiles of people in your groups.
create policy "profiles: read self and groupmates" on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    or exists (
      select 1 from public.group_members gm
      where gm.user_id = profiles.id and public.is_group_member(gm.group_id)
    )
  );

create policy "profiles: update self" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- You can only see groups you are in (others need the invite code).
create policy "groups: members read" on public.groups
  for select to authenticated
  using (public.is_group_member(id));

-- You can see the member list of your groups.
create policy "group_members: members read" on public.group_members
  for select to authenticated
  using (public.is_group_member(group_id));

-- You can leave a group.
create policy "group_members: leave" on public.group_members
  for delete to authenticated
  using (user_id = auth.uid());

-- Creating and joining go through the two functions below instead of plain
-- inserts, so nobody can hand themselves extra points or join without a code.

-- 6 characters, without look-alikes such as 0/O and 1/I/L.
create function public.generate_invite_code()
returns text
language plpgsql
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.groups where invite_code = code);
  end loop;
  return code;
end;
$$;

create function public.create_group(group_name text)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  new_id uuid;
  clean_name text := btrim(group_name);
begin
  if auth.uid() is null then
    raise exception 'You need to be logged in';
  end if;
  if clean_name is null or char_length(clean_name) not between 1 and 50 then
    raise exception 'Group name must be 1 to 50 characters';
  end if;

  insert into public.groups (name, invite_code, created_by)
  values (clean_name, public.generate_invite_code(), auth.uid())
  returning id into new_id;

  insert into public.group_members (group_id, user_id, role)
  values (new_id, auth.uid(), 'owner');

  return new_id;
end;
$$;

create function public.join_group(code text)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  gid uuid;
begin
  if auth.uid() is null then
    raise exception 'You need to be logged in';
  end if;

  select id into gid from public.groups
  where invite_code = upper(btrim(code));

  if gid is null then
    raise exception 'No group has that code';
  end if;

  insert into public.group_members (group_id, user_id)
  values (gid, auth.uid())
  on conflict (group_id, user_id) do nothing;

  return gid;
end;
$$;

revoke execute on function public.create_group(text) from public, anon;
revoke execute on function public.join_group(text) from public, anon;
grant execute on function public.create_group(text) to authenticated;
grant execute on function public.join_group(text) to authenticated;
