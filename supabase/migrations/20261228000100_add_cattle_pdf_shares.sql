alter table public.cattle
  add column if not exists certificate_id uuid;

update public.cattle
set certificate_id = gen_random_uuid()
where certificate_id is null;

alter table public.cattle
  alter column certificate_id set not null,
  alter column certificate_id set default gen_random_uuid();

create unique index if not exists cattle_farm_certificate_idx
  on public.cattle (farm_id, certificate_id);

create table public.cattle_pdf_shares (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id) on delete cascade,
  cattle_tag_number text not null,
  certificate_id uuid not null,
  token text not null unique,
  owner_name text not null default '',
  notes text not null default '',
  sample_copy boolean not null default false,
  snapshot_cattle jsonb,
  snapshot_all_cattle jsonb,
  snapshot_settings jsonb,
  snapshot_at timestamptz,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (expires_at > created_at)
);

create index cattle_pdf_shares_farm_created_idx
  on public.cattle_pdf_shares (farm_id, created_at desc);
create index cattle_pdf_shares_token_idx
  on public.cattle_pdf_shares (token);

alter table public.cattle_pdf_shares enable row level security;
revoke all on table public.cattle_pdf_shares from anon, authenticated;
grant select, insert on table public.cattle_pdf_shares to authenticated;

create policy "Farm owners can create cattle PDF shares"
  on public.cattle_pdf_shares for insert
  to authenticated
  with check ((select public.user_owns_farm(farm_id)));

create policy "Farm owners can view cattle PDF shares"
  on public.cattle_pdf_shares for select
  to authenticated
  using ((select public.user_owns_farm(farm_id)));

create or replace function public.revoke_cattle_pdf_share(target_token text)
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

  update public.cattle_pdf_shares
  set revoked_at = pg_catalog.now()
  where farm_id = current_farm_id
    and token = target_token
    and revoked_at is null;

  return found;
end;
$$;

revoke all on function public.revoke_cattle_pdf_share(text) from public, anon;
grant execute on function public.revoke_cattle_pdf_share(text) to authenticated;

create table public.cattle_pdf_share_access (
  token text not null,
  ip_address text not null,
  window_started_at timestamptz not null default now(),
  attempted_at timestamptz not null default now(),
  attempts integer not null default 1,
  primary key (token, ip_address)
);

create index cattle_pdf_share_access_attempted_idx
  on public.cattle_pdf_share_access (attempted_at);

alter table public.cattle_pdf_share_access enable row level security;
revoke all on table public.cattle_pdf_share_access from anon, authenticated;

create or replace function public.get_cattle_pdf_share(target_token text, client_ip text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  share_row public.cattle_pdf_shares;
  cattle_row public.cattle;
  farm_row public.farms;
  settings_row public.farm_settings;
  recent_attempts integer;
  normalized_ip text;
begin
  if target_token is null or char_length(target_token) < 32 then
    return null;
  end if;

  normalized_ip := coalesce(nullif(btrim(client_ip), ''), 'unknown');

  insert into public.cattle_pdf_share_access (
    token, ip_address, window_started_at, attempted_at, attempts
  ) values (
    target_token, normalized_ip, pg_catalog.now(), pg_catalog.now(), 1
  )
  on conflict (token, ip_address) do update
  set
    attempts = case
      when public.cattle_pdf_share_access.window_started_at <= pg_catalog.now() - interval '10 minutes'
        then 1
      else public.cattle_pdf_share_access.attempts + 1
    end,
    window_started_at = case
      when public.cattle_pdf_share_access.window_started_at <= pg_catalog.now() - interval '10 minutes'
        then pg_catalog.now()
      else public.cattle_pdf_share_access.window_started_at
    end,
    attempted_at = pg_catalog.now()
  returning attempts into recent_attempts;

  if recent_attempts > 30 then
    raise exception 'Share link rate limit exceeded.';
  end if;

  delete from public.cattle_pdf_share_access
  where attempted_at < pg_catalog.now() - interval '1 day';

  select * into share_row
  from public.cattle_pdf_shares
  where token = target_token;

  if share_row.id is null then
    return null;
  end if;

  if share_row.revoked_at is not null then
    return jsonb_build_object('status', 'revoked');
  end if;

  if share_row.expires_at <= pg_catalog.now() then
    return jsonb_build_object('status', 'expired');
  end if;

  select * into farm_row
  from public.farms
  where id = share_row.farm_id;

  select * into cattle_row
  from public.cattle
  where farm_id = share_row.farm_id
    and tag_number = share_row.cattle_tag_number
    and deleted_at is null;

  if cattle_row.tag_number is null then
    return jsonb_build_object('status', 'unavailable');
  end if;

  select * into settings_row
  from public.farm_settings
  where farm_id = share_row.farm_id;

  if share_row.snapshot_cattle is not null then
    return jsonb_build_object(
      'status', 'active',
      'certificateId', share_row.certificate_id,
      'ownerName', share_row.owner_name,
      'notes', share_row.notes,
      'sampleCopy', share_row.sample_copy,
      'generatedAt', coalesce(share_row.snapshot_at, share_row.created_at),
      'cattle', share_row.snapshot_cattle,
      'allCattle', coalesce(share_row.snapshot_all_cattle, '[]'::jsonb),
      'settings', coalesce(share_row.snapshot_settings, '{}'::jsonb)
    );
  end if;

  return jsonb_build_object(
    'status', 'active',
    'certificateId', share_row.certificate_id,
    'ownerName', share_row.owner_name,
    'notes', share_row.notes,
    'sampleCopy', share_row.sample_copy,
    'generatedAt', share_row.created_at,
    'cattle', jsonb_build_object(
      'tagNumber', cattle_row.tag_number,
      'nickname', cattle_row.nickname,
      'dateOfBirth', cattle_row.date_of_birth,
      'sireTagNumber', cattle_row.sire_tag_number,
      'damTagNumber', cattle_row.dam_tag_number,
      'sex', cattle_row.sex,
      'breed', cattle_row.breed,
      'birthWeight', cattle_row.birth_weight,
      'weaningWeight', cattle_row.weaning_weight,
      'notes', cattle_row.notes,
      'status', cattle_row.status,
      'createdAt', cattle_row.created_at,
      'updatedAt', cattle_row.updated_at
    ),
    'allCattle', coalesce((
      select jsonb_agg(jsonb_build_object(
        'tagNumber', c.tag_number,
        'nickname', c.nickname,
        'dateOfBirth', c.date_of_birth,
        'sireTagNumber', c.sire_tag_number,
        'damTagNumber', c.dam_tag_number,
        'sex', c.sex,
        'breed', c.breed,
        'birthWeight', c.birth_weight,
        'weaningWeight', c.weaning_weight,
        'notes', c.notes,
        'status', c.status,
        'createdAt', c.created_at,
        'updatedAt', c.updated_at
      ) order by c.tag_number)
      from public.cattle c
      where c.farm_id = share_row.farm_id
        and c.deleted_at is null
    ), '[]'::jsonb),
    'settings', jsonb_build_object(
      'farmName', farm_row.name,
      'ownerName', coalesce(settings_row.owner_name, ''),
      'address', coalesce(settings_row.address, ''),
      'phone', coalesce(settings_row.phone, ''),
      'email', coalesce(settings_row.email, ''),
      'website', coalesce(settings_row.website, '')
    )
  );
end;
$$;

revoke all on function public.get_cattle_pdf_share(text, text) from public, anon, authenticated;
grant execute on function public.get_cattle_pdf_share(text, text) to anon, authenticated;
