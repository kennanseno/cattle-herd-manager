alter table public.cattle
  add column sale_date date,
  add column buyer_name text not null default '',
  add column sale_price numeric;

update public.cattle
set
  sale_date = coalesce(sale_date, created_at::date),
  buyer_name = case
    when btrim(buyer_name) = '' then 'Unknown buyer'
    else buyer_name
  end
where status = 'sold';

alter table public.cattle
  add constraint cattle_sale_details_check
  check (
    status <> 'sold'
    or (sale_date is not null and btrim(buyer_name) <> '')
  ),
  add constraint cattle_sale_price_check
  check (sale_price is null or sale_price >= 0);

create or replace function public.validate_cattle_lineage()
returns trigger
language plpgsql
set search_path = ''
security definer
as $$
declare
  sire public.cattle;
  dam public.cattle;
  cycle_found boolean;
begin
  if new.sire_tag_number = new.tag_number then
    raise exception 'A cattle record cannot use itself as its sire.';
  end if;

  if new.dam_tag_number = new.tag_number then
    raise exception 'A cattle record cannot use itself as its dam.';
  end if;

  if new.sire_tag_number <> '' then
    select * into sire
    from public.cattle
    where farm_id = new.farm_id
      and tag_number = new.sire_tag_number;

    if sire.tag_number is not null then
      if sire.sex <> 'male' then
        raise exception 'Sire must be male.';
      end if;
      if sire.date_of_birth > new.date_of_birth then
        raise exception 'Sire cannot be born after the calf.';
      end if;
    end if;
  end if;

  if new.dam_tag_number <> '' then
    select * into dam
    from public.cattle
    where farm_id = new.farm_id
      and tag_number = new.dam_tag_number;

    if dam.tag_number is not null then
      if dam.sex <> 'female' then
        raise exception 'Dam must be female.';
      end if;
      if dam.date_of_birth > new.date_of_birth then
        raise exception 'Dam cannot be born after the calf.';
      end if;
    end if;
  end if;

  with recursive ancestors(tag) as (
    select parent_tag
    from (
      values (new.sire_tag_number), (new.dam_tag_number)
    ) as parents(parent_tag)
    where btrim(parent_tag) <> ''

    union

    select parent.tag
    from public.cattle c
    join ancestors a on c.farm_id = new.farm_id and c.tag_number = a.tag
    cross join lateral (
      values (c.sire_tag_number), (c.dam_tag_number)
    ) parent(tag)
    where btrim(parent.tag) <> ''
  )
  select exists(select 1 from ancestors where tag = new.tag_number)
  into cycle_found;

  if cycle_found then
    raise exception 'Cattle lineage cannot contain a cycle.';
  end if;

  return new;
end;
$$;

revoke all on function public.validate_cattle_lineage() from public, anon, authenticated;

create trigger validate_cattle_lineage
before insert or update of tag_number, sire_tag_number, dam_tag_number, date_of_birth, sex
on public.cattle
for each row execute function public.validate_cattle_lineage();
