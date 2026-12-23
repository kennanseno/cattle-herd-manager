create or replace function public.create_cattle_with_optional_breeding(payload jsonb)
returns public.cattle
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_farm_id uuid;
  created_cattle public.cattle;
  dam_tag text;
  birth_date date;
begin
  select farms.id into current_farm_id
  from public.farms
  where farms.owner_id = auth.uid();

  if current_farm_id is null then
    raise exception 'Authentication required.';
  end if;

  dam_tag := nullif(btrim(payload ->> 'damTagNumber'), '');
  birth_date := (payload ->> 'dateOfBirth')::date;

  insert into public.cattle (
    farm_id, tag_number, nickname, date_of_birth, sire_tag_number,
    dam_tag_number, sex, breed, birth_weight, weaning_weight, notes, status,
    sale_date, buyer_name, sale_price
  ) values (
    current_farm_id,
    payload ->> 'tagNumber',
    coalesce(payload ->> 'nickname', ''),
    birth_date,
    coalesce(payload ->> 'sireTagNumber', ''),
    coalesce(dam_tag, ''),
    payload ->> 'sex',
    payload ->> 'breed',
    nullif(payload ->> 'birthWeight', '')::numeric,
    nullif(payload ->> 'weaningWeight', '')::numeric,
    coalesce(payload ->> 'notes', ''),
    coalesce(payload ->> 'status', 'active'),
    nullif(payload ->> 'saleDate', '')::date,
    coalesce(payload ->> 'buyerName', ''),
    nullif(payload ->> 'salePrice', '')::numeric
  )
  returning * into created_cattle;

  if dam_tag is not null then
    insert into public.breeding (
      farm_id, cow_tag_number, sire_tag_number, breed_date,
      possible_calving_date, actual_calving_date, calf_tag_number, notes, status
    ) values (
      current_farm_id,
      dam_tag,
      coalesce(payload ->> 'sireTagNumber', ''),
      (birth_date - 283),
      birth_date,
      birth_date,
      payload ->> 'tagNumber',
      'Auto-created from calf ' || (payload ->> 'tagNumber'),
      'calved'
    );
  end if;

  return created_cattle;
end;
$$;

revoke all on function public.create_cattle_with_optional_breeding(jsonb) from public, anon;
grant execute on function public.create_cattle_with_optional_breeding(jsonb) to authenticated;

create or replace function public.create_health_with_optional_finance(payload jsonb)
returns public.health
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_farm_id uuid;
  created_health public.health;
  cost numeric;
  tag_numbers text;
  tag_label text;
  first_tag text;
begin
  select farms.id into current_farm_id
  from public.farms
  where farms.owner_id = auth.uid();

  if current_farm_id is null then
    raise exception 'Authentication required.';
  end if;

  tag_numbers := payload ->> 'tagNumbers';
  cost := nullif(payload ->> 'cost', '')::numeric;

  insert into public.health (
    farm_id, record_date, vaccination_type, tag_numbers,
    veterinarian, cost, notes
  ) values (
    current_farm_id,
    (payload ->> 'recordDate')::date,
    payload ->> 'vaccinationType',
    tag_numbers,
    coalesce(payload ->> 'veterinarian', ''),
    cost,
    coalesce(payload ->> 'notes', '')
  )
  returning * into created_health;

  if cost is not null and cost > 0 then
    if tag_numbers = 'ALL' then
      tag_label := 'All Cattle';
      first_tag := '';
    else
      tag_label := tag_numbers;
      first_tag := btrim(split_part(tag_numbers, ',', 1));
    end if;

    insert into public.finances (
      farm_id, date, type, category, amount, description, notes, related_tag_number
    ) values (
      current_farm_id,
      (payload ->> 'recordDate')::date,
      'expense',
      'Veterinary',
      cost,
      (payload ->> 'vaccinationType') || ' – ' || tag_label,
      coalesce(payload ->> 'notes', ''),
      first_tag
    );
  end if;

  return created_health;
end;
$$;

revoke all on function public.create_health_with_optional_finance(jsonb) from public, anon;
grant execute on function public.create_health_with_optional_finance(jsonb) to authenticated;

create or replace function public.save_farm_settings(payload jsonb)
returns public.farm_settings
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_farm_id uuid;
  saved_settings public.farm_settings;
begin
  select farms.id into current_farm_id
  from public.farms
  where farms.owner_id = auth.uid();

  if current_farm_id is null then
    raise exception 'Authentication required.';
  end if;

  update public.farms
  set name = payload ->> 'farmName'
  where public.farms.id = current_farm_id;

  insert into public.farm_settings (
    farm_id, owner_name, address, phone, email, website
  ) values (
    current_farm_id,
    coalesce(payload ->> 'ownerName', ''),
    coalesce(payload ->> 'address', ''),
    coalesce(payload ->> 'phone', ''),
    coalesce(payload ->> 'email', ''),
    coalesce(payload ->> 'website', '')
  )
  on conflict (farm_id) do update
  set
    owner_name = excluded.owner_name,
    address = excluded.address,
    phone = excluded.phone,
    email = excluded.email,
    website = excluded.website
  returning * into saved_settings;

  return saved_settings;
end;
$$;

revoke all on function public.save_farm_settings(jsonb) from public, anon;
grant execute on function public.save_farm_settings(jsonb) to authenticated;
