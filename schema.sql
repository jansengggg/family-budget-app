begin;
-- Run in a NEW Supabase project SQL editor. All amounts are in original currency.
create table public.families(id uuid primary key default gen_random_uuid(), name text not null, owner_id uuid not null references auth.users(id), created_at timestamptz default now());
create table public.members(family_id uuid references public.families on delete cascade, user_id uuid references auth.users on delete cascade, role text not null check(role in ('admin','member')), primary key(family_id,user_id));
create table public.invites(code uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade, expires_at timestamptz default now()+interval '7 days', used_at timestamptz);
create table public.records(id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade, kind text not null check(kind in ('account','transaction','subscription','budget','bill')), data jsonb not null check(jsonb_typeof(data)='object'), created_by uuid not null default auth.uid() references auth.users, updated_at timestamptz default now());
create index records_family on public.records(family_id,kind);
alter table public.families enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
alter table public.records enable row level security;
create function public.is_member(fid uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.members where family_id=fid and user_id=auth.uid()) $$;
create function public.is_admin(fid uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.members where family_id=fid and user_id=auth.uid() and role='admin') $$;
create policy family_read on public.families for select to authenticated using(public.is_member(id));
create policy member_read on public.members for select to authenticated using(public.is_member(family_id));
create policy records_read on public.records for select to authenticated using(public.is_member(family_id));
create policy records_insert on public.records for insert to authenticated with check(public.is_member(family_id) and created_by=auth.uid());
create policy records_update on public.records for update to authenticated using(public.is_member(family_id)) with check(public.is_member(family_id));
create policy records_delete on public.records for delete to authenticated using(public.is_member(family_id));
-- Limit column updates so records cannot be moved between families or impersonate creators.
revoke all on public.families,public.members,public.invites,public.records from anon,authenticated;
grant select on public.families,public.members to authenticated;
grant select,delete on public.records to authenticated;
grant insert(id,family_id,kind,data) on public.records to authenticated;
grant update(data) on public.records to authenticated;
create function public.create_family(label text) returns uuid language plpgsql security definer set search_path='' as $$ declare fid uuid; begin if auth.uid() is null or length(trim(label)) not between 1 and 100 then raise exception 'Invalid family'; end if; insert into public.families(name,owner_id) values(trim(label),auth.uid()) returning id into fid; insert into public.members values(fid,auth.uid(),'admin'); return fid; end $$;
create function public.create_invite(fid uuid) returns uuid language plpgsql security definer set search_path='' as $$ declare token uuid; begin if not public.is_admin(fid) then raise exception 'Admin required'; end if; insert into public.invites(family_id) values(fid) returning code into token; return token; end $$;
create function public.join_family(token uuid) returns uuid language plpgsql security definer set search_path='' as $$ declare fid uuid; begin if auth.uid() is null then raise exception 'Login required'; end if; update public.invites set used_at=now() where code=token and used_at is null and expires_at>now() returning family_id into fid; if fid is null then raise exception 'Invalid or expired invitation'; end if; insert into public.members values(fid,auth.uid(),'member') on conflict do nothing; return fid; end $$;
revoke execute on function public.is_member(uuid),public.is_admin(uuid),public.create_family(text),public.create_invite(uuid),public.join_family(uuid) from public,anon;
grant execute on function public.is_member(uuid),public.is_admin(uuid),public.create_family(text),public.create_invite(uuid),public.join_family(uuid) to authenticated;
create function public.touch_record() returns trigger language plpgsql set search_path='' as $$ begin new.updated_at=now(); return new; end $$;
create trigger touch_record before update on public.records for each row execute function public.touch_record();
alter publication supabase_realtime add table public.records;

commit;
