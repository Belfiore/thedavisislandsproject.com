-- Apply once to a new disposable database with permission to install PostGIS.
begin;
create extension if not exists postgis;
create schema archive;
revoke all on schema archive from public;
set local search_path = archive, public;

create type date_precision as enum ('day','month','year','decade','range','approximate','unknown');
create type confidence as enum
  ('verified','supported','approximate','inferred','recollection','unverified','unknown');

create table source (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  source_type text not null,
  url text,
  archival_id text,
  publication_label text,
  retrieved_on date not null,
  rights text not null,
  check (url is not null or archival_id is not null)
);

-- The asserted period is distinct from the calendar date evidence entered the archive.
create table claim (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references source,
  citation text not null,
  assertion text not null,
  valid_during daterange,
  precision date_precision not null,
  original_date text,
  observed_on date,
  certainty confidence not null default 'unknown',
  accuracy_m numeric check (accuracy_m >= 0),
  notes text,
  supersedes uuid references claim,
  conflicts_with uuid references claim,
  recorded_at timestamptz not null default now(),
  check ((precision = 'unknown') = (valid_during is null)),
  check (not isempty(valid_during) and not (lower_inf(valid_during) and upper_inf(valid_during))),
  check (id <> supersedes and id <> conflicts_with)
);
create index claim_period on claim using gist (valid_during);

create table place (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null
);
create table place_claim (
  place_id uuid references place,
  claim_id uuid references claim,
  anchor geometry(Point,4326),
  primary key (place_id, claim_id)
);
create table parcel (
  id uuid primary key default gen_random_uuid(),
  boundary geometry(MultiPolygon,4326) not null check (st_isvalid(boundary) and not st_isempty(boundary)),
  claim_id uuid not null references claim
);
create table address (
  id uuid primary key default gen_random_uuid(),
  parcel_id uuid references parcel,
  place_id uuid references place,
  label text not null,
  claim_id uuid not null references claim,
  check (num_nonnulls(parcel_id, place_id) >= 1)
);
create table building (
  id uuid primary key default gen_random_uuid()
);
create table place_building (
  place_id uuid references place,
  building_id uuid references building,
  claim_id uuid references claim,
  primary key (place_id, building_id, claim_id)
);
create table asset (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('photograph','document','model','audio','raster')),
  object_key text not null unique,
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  claim_id uuid not null references claim,
  rights text not null
);
create table building_version (
  id uuid primary key default gen_random_uuid(),
  building_id uuid not null references building,
  parcel_id uuid references parcel,
  claim_id uuid not null references claim,
  phase text not null check (phase in ('planned','construction','standing','demolition','removed')),
  footprint geometry(MultiPolygon,4326) check (st_isvalid(footprint) and not st_isempty(footprint)),
  height_m numeric check (height_m > 0),
  floors integer check (floors > 0),
  roof text,
  model_id uuid references asset
);
create index building_footprints on building_version using gist (footprint);
create index building_history on building_version (building_id);

create table commercial_unit (
  id uuid primary key default gen_random_uuid(),
  building_id uuid not null references building,
  address_id uuid references address,
  label text,
  claim_id uuid not null references claim
);
create table business (
  id uuid primary key default gen_random_uuid(),
  name text not null
);
create table occupancy (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references commercial_unit,
  business_id uuid references business,
  vacant boolean not null default false,
  claim_id uuid not null references claim,
  check (vacant = (business_id is null))
);
create index unit_history on occupancy (unit_id);
create index business_history on occupancy (business_id);

create table feature (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('land','shoreline','road','canal','runway','other'))
);
create table feature_version (
  id uuid primary key default gen_random_uuid(),
  feature_id uuid not null references feature,
  claim_id uuid not null references claim,
  shape geometry(Geometry,4326) not null check (st_isvalid(shape) and not st_isempty(shape))
);
create index feature_shapes on feature_version using gist (shape);
create table development (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references place,
  title text not null
);
create table development_update (
  development_id uuid references development,
  claim_id uuid references claim,
  status text not null check (status in
    ('unverified','announced','submitted','approved','construction','confirmed_opening','withdrawn')),
  last_checked date not null,
  primary key (development_id, claim_id)
);

create table story (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  body text not null
);
-- One subject can span several places and time windows. No need to clone the media.
create table context (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references place,
  claim_id uuid not null references claim,
  story_id uuid references story,
  asset_id uuid references asset,
  check (num_nonnulls(story_id, asset_id) = 1)
);

-- Preserve evidence even for editors. Corrections append a new claim and linked versions.
create function protect_evidence() returns trigger language plpgsql as $$
begin
  raise exception 'Evidence is append-only. Add a new record and reference the original.';
end;
$$;
do $$
declare
  t text;
begin
  foreach t in array array['source','claim','place_claim','place_building','asset','building_version',
                            'feature_version','occupancy','development_update','context'] loop
    execute format('create trigger immutable before update or delete on archive.%I
                    for each row execute function archive.protect_evidence()', t);
  end loop;
  for t in select tablename from pg_tables where schemaname = 'archive' loop
    execute format('alter table archive.%I enable row level security', t);
  end loop;
end;
$$;
revoke all on all tables in schema archive from public;
commit;
