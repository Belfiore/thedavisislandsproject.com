-- Synthetic data exists only in this rolled back test transaction.
begin;
set local search_path = archive, public;

do $$
declare
  src uuid;
  old_claim uuid;
  new_claim uuid;
  structure uuid;
  tenant uuid;
  first_unit uuid;
  second_unit uuid;
begin
  if exists (select from pg_tables where schemaname = 'archive' and not rowsecurity) then
    raise exception 'Unprotected archive table';
  end if;
  insert into source(title,source_type,archival_id,retrieved_on,rights)
    values ('TEST','fixture','fixture-1',current_date,'tests only') returning id into src;
  insert into claim(source_id,citation,assertion,precision,valid_during)
    values (src,'A','TEST','decade','[1900-01-01,1910-01-01)') returning id into old_claim;
  insert into claim(source_id,citation,assertion,precision,valid_during,conflicts_with)
    values (src,'B','TEST','range','[1910-01-01,)',old_claim) returning id into new_claim;
  if (select count(*) from claim where source_id = src and valid_during @> date '1910-01-01') <> 1 then
    raise exception 'Unexpected boundary overlap';
  end if;
  begin
    insert into claim(source_id,citation,assertion,precision,valid_during)
      values (src,'C','TEST','unknown','[1900-01-01,)');
    raise exception 'Allowed a dated unknown';
  exception when check_violation then null;
  end;
  begin
    update claim set assertion = 'changed' where id = old_claim;
    raise exception 'Mutable evidence' using errcode = '23000';
  exception when raise_exception then null;
  end;

  insert into building default values returning id into structure;
  insert into building_version(building_id,claim_id,phase,footprint)
    values (structure,old_claim,'standing',st_geomfromtext(
      'MULTIPOLYGON(((0 0,1 0,1 1,0 1,0 0)))',4326));
  if not exists (select from building_version where building_id = structure
      and st_contains(footprint,st_setsrid(st_point(0.5,0.5),4326))) then
    raise exception 'Spatial lookup failed';
  end if;
  insert into commercial_unit(building_id,claim_id) values (structure,old_claim) returning id into first_unit;
  insert into commercial_unit(building_id,claim_id) values (structure,new_claim) returning id into second_unit;
  insert into business(name) values ('TEST') returning id into tenant;
  insert into occupancy(unit_id,business_id,claim_id)
    values (first_unit,tenant,old_claim),(second_unit,tenant,new_claim);
  insert into occupancy(unit_id,vacant,claim_id) values (first_unit,true,new_claim);
  begin
    insert into occupancy(unit_id,business_id,vacant,claim_id) values (first_unit,tenant,true,new_claim);
    raise exception 'Allowed a tenant in a vacant unit';
  exception when check_violation then null;
  end;
end;
$$;
rollback;
