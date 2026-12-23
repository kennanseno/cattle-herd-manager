alter table public.cattle add column deleted_at timestamptz;
alter table public.breeding add column deleted_at timestamptz;
alter table public.health add column deleted_at timestamptz;
alter table public.finances add column deleted_at timestamptz;

create table public.audit_history (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  table_name text not null,
  record_key text not null,
  action text not null check (action in ('insert', 'update', 'delete')),
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

create index audit_history_farm_created_idx
  on public.audit_history (farm_id, created_at desc);

create or replace function public.record_audit_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_farm_id uuid;
  record_key_value text;
begin
  if tg_op = 'DELETE' then
    current_farm_id := old.farm_id;
  else
    current_farm_id := new.farm_id;
  end if;

  if tg_table_name = 'cattle' then
    record_key_value := case
      when tg_op = 'DELETE' then old.tag_number
      else new.tag_number
    end;
  else
    record_key_value := case
      when tg_op = 'DELETE' then old.id::text
      else new.id::text
    end;
  end if;

  insert into public.audit_history (
    farm_id, actor_id, table_name, record_key, action, old_data, new_data
  ) values (
    current_farm_id,
    auth.uid(),
    tg_table_name,
    record_key_value,
    lower(tg_op),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) else null end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) else null end
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function public.record_audit_history() from public, anon, authenticated;

create trigger cattle_audit_history
after insert or update or delete on public.cattle
for each row execute function public.record_audit_history();

create trigger breeding_audit_history
after insert or update or delete on public.breeding
for each row execute function public.record_audit_history();

create trigger health_audit_history
after insert or update or delete on public.health
for each row execute function public.record_audit_history();

create trigger finances_audit_history
after insert or update or delete on public.finances
for each row execute function public.record_audit_history();

alter table public.audit_history enable row level security;
revoke all on table public.audit_history from anon, authenticated;
grant select on table public.audit_history to authenticated;

create policy "Farm owners can view audit history"
  on public.audit_history for select
  to authenticated
  using ((select public.user_owns_farm(farm_id)));

create or replace function public.soft_delete_cattle(target_tag text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_farm_id uuid;
begin
  select farms.id into current_farm_id
  from public.farms
  where farms.owner_id = auth.uid();

  if current_farm_id is null then
    raise exception 'Authentication required.';
  end if;

  update public.cattle
  set deleted_at = pg_catalog.now()
  where farm_id = current_farm_id
    and tag_number = target_tag
    and deleted_at is null;

  return found;
end;
$$;

create or replace function public.restore_cattle(target_tag text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_farm_id uuid;
begin
  select farms.id into current_farm_id
  from public.farms
  where farms.owner_id = auth.uid();

  if current_farm_id is null then
    raise exception 'Authentication required.';
  end if;

  update public.cattle
  set deleted_at = null
  where farm_id = current_farm_id
    and tag_number = target_tag
    and deleted_at is not null;

  return found;
end;
$$;

create or replace function public.soft_delete_record(target_table text, target_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_farm_id uuid;
begin
  select farms.id into current_farm_id
  from public.farms
  where farms.owner_id = auth.uid();

  if current_farm_id is null then
    raise exception 'Authentication required.';
  end if;

  if target_table = 'breeding' then
    update public.breeding set deleted_at = pg_catalog.now()
    where farm_id = current_farm_id and id = target_id and deleted_at is null;
  elsif target_table = 'health' then
    update public.health set deleted_at = pg_catalog.now()
    where farm_id = current_farm_id and id = target_id and deleted_at is null;
  elsif target_table = 'finances' then
    update public.finances set deleted_at = pg_catalog.now()
    where farm_id = current_farm_id and id = target_id and deleted_at is null;
  else
    raise exception 'Unsupported record type.';
  end if;

  return found;
end;
$$;

create or replace function public.restore_record(target_table text, target_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_farm_id uuid;
begin
  select farms.id into current_farm_id
  from public.farms
  where farms.owner_id = auth.uid();

  if current_farm_id is null then
    raise exception 'Authentication required.';
  end if;

  if target_table = 'breeding' then
    update public.breeding set deleted_at = null
    where farm_id = current_farm_id and id = target_id and deleted_at is not null;
  elsif target_table = 'health' then
    update public.health set deleted_at = null
    where farm_id = current_farm_id and id = target_id and deleted_at is not null;
  elsif target_table = 'finances' then
    update public.finances set deleted_at = null
    where farm_id = current_farm_id and id = target_id and deleted_at is not null;
  else
    raise exception 'Unsupported record type.';
  end if;

  return found;
end;
$$;

revoke all on function public.soft_delete_cattle(text), public.restore_cattle(text),
  public.soft_delete_record(text, uuid), public.restore_record(text, uuid)
  from public, anon;
grant execute on function public.soft_delete_cattle(text), public.restore_cattle(text),
  public.soft_delete_record(text, uuid), public.restore_record(text, uuid)
  to authenticated;
