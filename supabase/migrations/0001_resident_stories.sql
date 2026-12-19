-- Resident Stories, phase 1. Supabase Postgres: auth.users, auth.uid() and the anon,
-- authenticated and service_role roles come from Supabase.
--
-- Two kinds of record are kept apart (research/decisions/ADR-0009-community-submissions.md):
--   * resident_stories, resident_story_media and resident_story_links hold only what an editor has
--     published. These are the only tables the public can read, and only for published stories.
--   * resident_story_revisions holds every version a contributor writes. One open revision per
--     story is the working copy. A published story stays live while a later revision is reviewed.
-- Every resident story is a community recollection, never verified research.
--
-- The site's server checks the signed-in user, then reads and writes with the service role.
-- The policies below are the second wall: they hold for anyone who calls the API directly with
-- the public anon key or a user's own token. Roles, statuses, authors and editors' fields are never
-- taken from a browser.

begin;

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------------------------
-- Helpers

-- True for the database owner and the service role (the site's server), never for a browser.
create or replace function public.rs_privileged() returns boolean
language sql stable set search_path = '' as $$
  select current_user in ('postgres', 'service_role', 'supabase_admin')
$$;

-- ---------------------------------------------------------------------------------------------
-- Profiles

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text not null check (char_length(first_name) between 1 and 60),
  last_name text not null check (char_length(last_name) between 1 and 80),
  -- Always derived by the trigger below: "First L." or the chosen pseudonym.
  public_byline text not null check (char_length(public_byline) between 1 and 64),
  allow_pseudonym boolean not null default false,
  pseudonym text check (pseudonym is null or char_length(pseudonym) between 2 and 40),
  residency_status text check (residency_status in ('current', 'former', 'visitor', 'family')),
  years_on_island smallint check (years_on_island between 0 and 100),
  role text not null default 'contributor' check (role in ('contributor', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated, service_role;

create or replace function public.rs_byline(first text, last text, allow boolean, pen text)
returns text language sql immutable set search_path = '' as $$
  select case
    when allow and pen is not null and char_length(btrim(pen)) >= 2 then btrim(pen)
    when char_length(btrim(regexp_replace(coalesce(last, ''), '^[^[:alpha:]]+', ''))) > 0 then
      btrim(first) || ' ' || upper(left(regexp_replace(btrim(last), '^[^[:alpha:]]+', ''), 1)) || '.'
    else btrim(first)
  end
$$;

create or replace function public.rs_profiles_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if not public.rs_privileged() then
      new.role := 'contributor';
      if new.id is distinct from auth.uid() then
        raise exception 'A profile belongs to its own account' using errcode = '42501';
      end if;
    end if;
    new.created_at := now();
  else
    new.id := old.id;
    new.created_at := old.created_at;
    -- The role is never writable by a browser, an admin's included. Grant it with SQL (docs).
    if not public.rs_privileged() then new.role := old.role; end if;
  end if;
  new.first_name := btrim(new.first_name);
  new.last_name := btrim(new.last_name);
  new.pseudonym := nullif(btrim(coalesce(new.pseudonym, '')), '');
  new.public_byline := public.rs_byline(new.first_name, new.last_name, new.allow_pseudonym, new.pseudonym);
  new.updated_at := now();
  return new;
end $$;
create trigger profiles_guard before insert or update on public.profiles
  for each row execute function public.rs_profiles_guard();

-- A new account gets a profile from the names given at sign-up. Role is always contributor.
create or replace function public.rs_handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  first text := left(btrim(coalesce(meta ->> 'first_name', '')), 60);
  last text := left(btrim(coalesce(meta ->> 'last_name', '')), 80);
  pen text := nullif(left(btrim(coalesce(meta ->> 'pseudonym', '')), 40), '');
begin
  if char_length(first) > 0 and char_length(last) > 0 then
    insert into public.profiles (id, first_name, last_name, public_byline, allow_pseudonym, pseudonym)
    values (new.id, first, last, first, coalesce((meta ->> 'allow_pseudonym')::boolean, false) and pen is not null,
            case when char_length(coalesce(pen, '')) >= 2 then pen end)
    on conflict (id) do nothing;
  end if;
  return new;
end $$;
create trigger rs_on_auth_user_created after insert on auth.users
  for each row execute function public.rs_handle_new_user();

-- ---------------------------------------------------------------------------------------------
-- Stories, revisions, media and links

create table public.resident_stories (
  id uuid primary key default gen_random_uuid(),
  -- The permanent address, set when an editor first publishes. Never changed after that.
  slug text unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 96),
  author_id uuid not null references public.profiles (id) on delete cascade,
  -- The published copy. Empty until first publication; contributors' edits live in revisions.
  title text not null default '' check (char_length(title) <= 140),
  body_doc jsonb not null default '{"type":"doc","content":[]}'::jsonb
    check (jsonb_typeof(body_doc) = 'object' and body_doc ->> 'type' = 'doc'
           and jsonb_typeof(body_doc -> 'content') = 'array' and pg_column_size(body_doc) < 400000),
  excerpt text not null default '' check (char_length(excerpt) <= 400),
  search_text text not null default '' check (char_length(search_text) <= 70000),
  category text check (category in ('growing_up', 'homes_streets', 'village_business', 'storms_weather',
    'water_boating', 'schools_churches', 'clubs_events', 'parks_recreation', 'hospital_work', 'aviation', 'other')),
  date_precision text not null default 'unknown'
    check (date_precision in ('exact', 'year', 'approximate', 'decade', 'range', 'unknown')),
  date_start date,
  date_end date,
  date_label text not null default '' check (char_length(date_label) <= 60),
  is_family_story boolean not null default false,
  status text not null default 'draft'
    check (status in ('draft', 'submitted', 'changes_requested', 'published', 'archived', 'declined')),
  published_revision_id uuid,
  featured boolean not null default false,
  approved_homepage_quote text check (approved_homepage_quote is null or char_length(approved_homepage_quote) between 12 and 320),
  evidence_class text not null default 'community_recollection' check (evidence_class = 'community_recollection'),
  consent_version text,
  consented_at timestamptz,
  author_byline text check (author_byline is null or char_length(author_byline) between 1 and 64),
  cover_media_id uuid,
  submitted_at timestamptz,
  published_at timestamptz,
  withdrawn_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Intervals are inclusive start, exclusive end (AGENTS.md). Unknown has neither.
  constraint resident_stories_dates check (
    (date_precision = 'unknown' and date_start is null and date_end is null)
    or (date_precision <> 'unknown' and date_start is not null and date_end is not null and date_end > date_start)),
  constraint resident_stories_published_shape check (
    status <> 'published' or (published_revision_id is not null and slug is not null and author_byline is not null
      and published_at is not null and consented_at is not null and char_length(title) >= 3)),
  constraint resident_stories_featured check (not featured or status = 'published')
);
create index resident_stories_public on public.resident_stories (published_at desc) where status = 'published';
create index resident_stories_featured_idx on public.resident_stories (published_at desc) where status = 'published' and featured;
create index resident_stories_author on public.resident_stories (author_id, updated_at desc);
create index resident_stories_dates on public.resident_stories (date_start, date_end) where status = 'published';
alter table public.resident_stories add column search_vector tsvector
  generated always as (to_tsvector('english', title || ' ' || excerpt || ' ' || search_text)) stored;
create index resident_stories_search on public.resident_stories using gin (search_vector);

create table public.resident_story_revisions (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.resident_stories (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  revision_number integer not null check (revision_number > 0),
  status text not null default 'draft'
    check (status in ('draft', 'submitted', 'changes_requested', 'published', 'superseded', 'declined', 'withdrawn')),
  title text not null default '' check (char_length(title) <= 140),
  body_doc jsonb not null default '{"type":"doc","content":[]}'::jsonb
    check (jsonb_typeof(body_doc) = 'object' and body_doc ->> 'type' = 'doc'
           and jsonb_typeof(body_doc -> 'content') = 'array' and pg_column_size(body_doc) < 400000),
  excerpt text not null default '' check (char_length(excerpt) <= 400),
  category text check (category in ('growing_up', 'homes_streets', 'village_business', 'storms_weather',
    'water_boating', 'schools_churches', 'clubs_events', 'parks_recreation', 'hospital_work', 'aviation', 'other')),
  date_precision text not null default 'unknown'
    check (date_precision in ('exact', 'year', 'approximate', 'decade', 'range', 'unknown')),
  date_start date,
  date_end date,
  date_label text not null default '' check (char_length(date_label) <= 60),
  is_family_story boolean not null default false,
  -- Stable-id links ({entity_type, entity_id}) and photo words, as written in this version.
  links jsonb not null default '[]'::jsonb check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 24),
  media jsonb not null default '[]'::jsonb check (jsonb_typeof(media) = 'array' and jsonb_array_length(media) <= 24),
  editor_note text check (editor_note is null or char_length(editor_note) <= 4000),
  consent_version text,
  consented_at timestamptz,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (story_id, revision_number),
  constraint resident_story_revisions_dates check (
    (date_precision = 'unknown' and date_start is null and date_end is null)
    or (date_precision <> 'unknown' and date_start is not null and date_end is not null and date_end > date_start)),
  constraint resident_story_revisions_consent check (status in ('draft', 'withdrawn') or consented_at is not null)
);
-- At most one working copy per story.
create unique index resident_story_revisions_open on public.resident_story_revisions (story_id)
  where status in ('draft', 'submitted', 'changes_requested');
create index resident_story_revisions_queue on public.resident_story_revisions (status, submitted_at);

alter table public.resident_stories add constraint resident_stories_published_revision
  foreign key (published_revision_id) references public.resident_story_revisions (id)
  on delete restrict deferrable initially deferred;

create table public.resident_story_media (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.resident_stories (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  -- Private bucket. Never exposed to the public.
  original_r2_key text not null unique,
  private_display_key text,
  private_thumb_key text,
  -- Public bucket, set only while the photo is part of a published story.
  public_r2_key text unique,
  thumb_r2_key text unique,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  byte_size integer not null check (byte_size between 1 and 20971520),
  sha256 text check (sha256 is null or sha256 ~ '^[0-9a-f]{64}$'),
  upload_state text not null default 'pending' check (upload_state in ('pending', 'ready', 'failed')),
  -- The published words. Working words live in the open revision's media list.
  caption text not null default '' check (char_length(caption) <= 600),
  photo_date text not null default '' check (char_length(photo_date) <= 60),
  attribution text not null default '' check (char_length(attribution) <= 200),
  alt_text text not null default '' check (char_length(alt_text) <= 300),
  sort_order integer not null default 0,
  is_cover boolean not null default false,
  width integer check (width > 0),
  height integer check (height > 0),
  created_at timestamptz not null default now(),
  constraint resident_story_media_public_pair check ((public_r2_key is null) = (thumb_r2_key is null))
);
create index resident_story_media_story on public.resident_story_media (story_id, sort_order);
create index resident_story_media_public on public.resident_story_media (created_at desc) where public_r2_key is not null;

alter table public.resident_stories add constraint resident_stories_cover
  foreign key (cover_media_id) references public.resident_story_media (id) on delete set null;

-- The published links, by stable id. Phase 2 reads these from place, event and story pages.
create table public.resident_story_links (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.resident_stories (id) on delete cascade,
  entity_type text not null check (entity_type in ('place', 'building', 'business', 'event', 'island_story')),
  entity_id text not null,
  added_by text not null default 'contributor' check (added_by in ('contributor', 'editor')),
  created_at timestamptz not null default now(),
  unique (story_id, entity_type, entity_id),
  constraint resident_story_links_id_shape check (
    (entity_type = 'place' and entity_id ~ '^(plc-[0-9]{4,}|gaz-[0-9]{3,}|P[0-9]{3})$')
    or (entity_type = 'building' and entity_id ~ '^bld-[0-9]{4,}$')
    or (entity_type = 'business' and entity_id ~ '^biz-[0-9]{4,}$')
    or (entity_type = 'event' and entity_id ~ '^evt-[0-9]{4,}$')
    or (entity_type = 'island_story' and entity_id ~ '^[a-z0-9]+(-[a-z0-9]+)*(/[a-z0-9]+(-[a-z0-9]+)*)?$'))
);
create index resident_story_links_entity on public.resident_story_links (entity_type, entity_id);

-- ---------------------------------------------------------------------------------------------
-- Review: suggested places, the audit trail, reports and removal requests

create table public.suggested_places (
  id uuid primary key default gen_random_uuid(),
  story_id uuid references public.resident_stories (id) on delete set null,
  suggested_by uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 140),
  description text not null default '' check (char_length(description) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'reviewed', 'declined')),
  review_note text check (review_note is null or char_length(review_note) <= 2000),
  created_at timestamptz not null default now()
);
create index suggested_places_status on public.suggested_places (status, created_at);

-- Append-only. Ids are kept as plain values so the record outlives a deleted story.
create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  story_id uuid,
  revision_id uuid,
  actor_id uuid not null,
  action text not null check (action in ('approve', 'request_changes', 'decline', 'unpublish', 'republish',
    'feature', 'unfeature', 'set_quote', 'clear_quote', 'set_links', 'set_cover', 'resolve_report',
    'dismiss_report', 'review_place', 'decline_place', 'contributor_withdraw', 'removal_request_done')),
  note text check (note is null or char_length(note) <= 4000),
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index moderation_actions_story on public.moderation_actions (story_id, created_at desc);

create or replace function public.rs_append_only() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'moderation_actions is an append-only audit trail' using errcode = '42501';
end $$;
create trigger moderation_actions_append_only before update or delete on public.moderation_actions
  for each row execute function public.rs_append_only();

create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.resident_stories (id) on delete cascade,
  reason text not null check (reason in ('privacy', 'copyright', 'attribution', 'moderation')),
  details text not null check (char_length(details) between 5 and 4000),
  reporter_id uuid references public.profiles (id) on delete set null,
  -- Private. Only editors see it.
  reporter_contact text check (reporter_contact is null or char_length(reporter_contact) <= 320),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolution_note text check (resolution_note is null or char_length(resolution_note) <= 2000),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index content_reports_status on public.content_reports (status, created_at);

create table public.removal_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  scope text not null check (scope in ('account', 'story')),
  story_id uuid references public.resident_stories (id) on delete set null,
  details text not null default '' check (char_length(details) <= 2000),
  status text not null default 'open' check (status in ('open', 'done', 'declined')),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------
-- Guards for anyone who is not the server. They keep editors' fields and statuses out of reach of
-- a contributor's own token, whatever the policies allow.

create or replace function public.rs_stories_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.slug is not null and new.slug is distinct from old.slug then
    raise exception 'A published story keeps its address' using errcode = '42501';
  end if;
  new.updated_at := now();
  if public.rs_privileged() then return new; end if;
  if tg_op = 'INSERT' then
    if new.author_id is distinct from auth.uid() then
      raise exception 'A story belongs to its own author' using errcode = '42501';
    end if;
    new.status := 'draft'; new.slug := null; new.featured := false; new.approved_homepage_quote := null;
    new.published_revision_id := null; new.author_byline := null; new.cover_media_id := null;
    new.published_at := null; new.submitted_at := null; new.withdrawn_at := null;
    new.title := ''; new.body_doc := '{"type":"doc","content":[]}'::jsonb; new.excerpt := ''; new.search_text := '';
    new.evidence_class := 'community_recollection'; new.created_at := now();
    return new;
  end if;
  -- A contributor may only withdraw a story (take it down). Everything else goes through the site.
  if new.status = 'archived' and old.status <> 'archived'
     and (to_jsonb(new) - array['status', 'withdrawn_at', 'updated_at', 'featured', 'search_vector'])
       = (to_jsonb(old) - array['status', 'withdrawn_at', 'updated_at', 'featured', 'search_vector'])
     and not new.featured then
    return new;
  end if;
  raise exception 'Only the site can change a story' using errcode = '42501';
end $$;
create trigger resident_stories_guard before insert or update on public.resident_stories
  for each row execute function public.rs_stories_guard();

create or replace function public.rs_revisions_guard() returns trigger
language plpgsql set search_path = '' as $$
declare
  owner uuid;
begin
  new.updated_at := now();
  if public.rs_privileged() then return new; end if;
  if tg_op = 'INSERT' then
    select author_id into owner from public.resident_stories where id = new.story_id;
    if owner is distinct from auth.uid() or new.author_id is distinct from auth.uid() then
      raise exception 'A revision belongs to its own story' using errcode = '42501';
    end if;
    new.status := 'draft'; new.editor_note := null; new.reviewed_at := null; new.submitted_at := null;
    new.consented_at := null; new.consent_version := null; new.created_at := now();
    return new;
  end if;
  if new.story_id <> old.story_id or new.author_id <> old.author_id
     or new.revision_number <> old.revision_number
     or new.editor_note is distinct from old.editor_note or new.reviewed_at is distinct from old.reviewed_at then
    raise exception 'Only an editor can change that' using errcode = '42501';
  end if;
  if old.status not in ('draft', 'changes_requested', 'submitted') then
    raise exception 'This version is closed' using errcode = '42501';
  end if;
  -- Contributors may save, send for review, take back to edit, or withdraw. Never publish.
  if new.status not in ('draft', 'submitted', 'changes_requested', 'withdrawn')
     or (new.status = 'changes_requested' and old.status <> 'changes_requested')
     or (old.status = 'submitted' and new.status not in ('submitted', 'draft', 'withdrawn')) then
    raise exception 'Only an editor can change that' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger resident_story_revisions_guard before insert or update on public.resident_story_revisions
  for each row execute function public.rs_revisions_guard();

create or replace function public.rs_media_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.rs_privileged() then return new; end if;
  -- Files are registered and published only by the server, after it has checked the bytes.
  raise exception 'Photos are added through the site' using errcode = '42501';
end $$;
create trigger resident_story_media_guard before insert or update on public.resident_story_media
  for each row execute function public.rs_media_guard();

create or replace function public.rs_reviewed_only() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.rs_privileged() then return new; end if;
  if tg_op = 'INSERT' then
    new.status := case tg_table_name when 'suggested_places' then 'pending' else 'open' end;
    if tg_table_name = 'suggested_places' then new.review_note := null; end if;
    return new;
  end if;
  raise exception 'Only an editor can change that' using errcode = '42501';
end $$;
create trigger suggested_places_guard before insert or update on public.suggested_places
  for each row execute function public.rs_reviewed_only();
create trigger removal_requests_guard before insert or update on public.removal_requests
  for each row execute function public.rs_reviewed_only();

-- ---------------------------------------------------------------------------------------------
-- Row level security

alter table public.profiles enable row level security;
alter table public.resident_stories enable row level security;
alter table public.resident_story_revisions enable row level security;
alter table public.resident_story_media enable row level security;
alter table public.resident_story_links enable row level security;
alter table public.suggested_places enable row level security;
alter table public.moderation_actions enable row level security;
alter table public.content_reports enable row level security;
alter table public.removal_requests enable row level security;

-- Start from nothing, then grant what each role needs.
revoke all on public.profiles, public.resident_stories, public.resident_story_revisions,
  public.resident_story_media, public.resident_story_links, public.suggested_places,
  public.moderation_actions, public.content_reports, public.removal_requests from anon, authenticated;
grant all on public.profiles, public.resident_stories, public.resident_story_revisions,
  public.resident_story_media, public.resident_story_links, public.suggested_places,
  public.moderation_actions, public.content_reports, public.removal_requests to service_role;

-- Profiles: never public. A person reads and edits their own; editors read all.
grant select, insert on public.profiles to authenticated;
grant update (first_name, last_name, allow_pseudonym, pseudonym, residency_status, years_on_island)
  on public.profiles to authenticated;
create policy profiles_own_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy profiles_own_insert on public.profiles for insert to authenticated with check (id = auth.uid());
create policy profiles_own_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Stories: the public columns only, and only for published stories. Authors read their own rows.
grant select (id, slug, title, body_doc, excerpt, category, date_precision, date_start, date_end, date_label,
  is_family_story, status, featured, approved_homepage_quote, evidence_class, author_byline, cover_media_id,
  published_at, updated_at, search_vector)
  on public.resident_stories to anon;
grant select on public.resident_stories to authenticated;
grant insert (author_id) on public.resident_stories to authenticated;
grant update (status, withdrawn_at) on public.resident_stories to authenticated;
create policy stories_public_read on public.resident_stories for select to anon, authenticated
  using (status = 'published');
create policy stories_own_read on public.resident_stories for select to authenticated
  using (author_id = auth.uid() or public.is_admin());
create policy stories_own_insert on public.resident_stories for insert to authenticated
  with check (author_id = auth.uid());
create policy stories_own_withdraw on public.resident_stories for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid() and status = 'archived');

-- Revisions: never public. Authors read and write their own working copy; editors read all.
grant select, insert on public.resident_story_revisions to authenticated;
grant update (status, title, body_doc, excerpt, category, date_precision, date_start, date_end, date_label,
  is_family_story, links, media, consent_version, consented_at, submitted_at)
  on public.resident_story_revisions to authenticated;
create policy revisions_own_read on public.resident_story_revisions for select to authenticated
  using (author_id = auth.uid() or public.is_admin());
create policy revisions_own_insert on public.resident_story_revisions for insert to authenticated
  with check (author_id = auth.uid());
create policy revisions_own_update on public.resident_story_revisions for update to authenticated
  using (author_id = auth.uid() and status in ('draft', 'submitted', 'changes_requested'))
  with check (author_id = auth.uid());

-- Media: the public columns of photos in published stories. Private keys are never granted.
grant select (id, story_id, public_r2_key, thumb_r2_key, caption, photo_date, attribution, alt_text,
  sort_order, is_cover, width, height, created_at)
  on public.resident_story_media to anon, authenticated;
create policy media_public_read on public.resident_story_media for select to anon, authenticated
  using (public_r2_key is not null and exists (
    select 1 from public.resident_stories s where s.id = story_id and s.status = 'published'));
create policy media_own_read on public.resident_story_media for select to authenticated
  using (author_id = auth.uid() or public.is_admin());

-- Links: public for published stories. Written only by the server on publication.
grant select (id, story_id, entity_type, entity_id, added_by, created_at)
  on public.resident_story_links to anon, authenticated;
create policy links_public_read on public.resident_story_links for select to anon, authenticated
  using (exists (select 1 from public.resident_stories s where s.id = story_id and s.status = 'published'));

-- Suggested places: a contributor suggests and sees their own; editors see all.
grant select, insert on public.suggested_places to authenticated;
create policy suggested_places_own on public.suggested_places for select to authenticated
  using (suggested_by = auth.uid() or public.is_admin());
create policy suggested_places_insert on public.suggested_places for insert to authenticated
  with check (suggested_by = auth.uid()
    and (story_id is null or exists (select 1 from public.resident_stories s where s.id = story_id and s.author_id = auth.uid())));

-- The audit trail and reports: editors only. Reports arrive through the site, which rate-limits.
grant select on public.moderation_actions, public.content_reports to authenticated;
create policy moderation_actions_admin on public.moderation_actions for select to authenticated using (public.is_admin());
create policy content_reports_admin on public.content_reports for select to authenticated using (public.is_admin());

-- Removal requests: a person asks for their own; editors see all.
grant select, insert on public.removal_requests to authenticated;
create policy removal_requests_own on public.removal_requests for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy removal_requests_insert on public.removal_requests for insert to authenticated
  with check (user_id = auth.uid()
    and (story_id is null or exists (select 1 from public.resident_stories s where s.id = story_id and s.author_id = auth.uid())));

commit;
