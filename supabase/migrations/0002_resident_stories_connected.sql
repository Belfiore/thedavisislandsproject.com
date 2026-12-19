-- Resident Stories, phase 2: connected stories. Additive only, safe on phase 1 data.
--
-- 1. featured_rank: the order an editor gives featured stories on the homepage. Null sorts after
--    every ranked story, newest first, so existing featured stories keep showing as they did.
--    Readers may see it (it is part of the public card), but only the server can write it: the
--    column grants from 0001 give contributors no insert or update right on it.
-- 2. resident_story_notifications: one row per transactional email, keyed so a retried or
--    repeated request can never send the same message twice. It holds no addresses and no story
--    text, only who and what. Nobody but the server can read or write it.
-- 3. set_order joins the moderation audit trail's actions.

begin;

alter table public.resident_stories
  add column featured_rank integer check (featured_rank is null or featured_rank between 0 and 999);
grant select (featured_rank) on public.resident_stories to anon;
create index resident_stories_featured_order on public.resident_stories (featured_rank asc nulls last, published_at desc)
  where status = 'published' and featured;

-- Batch lookups need no new index: 0001 already indexes links by (entity_type, entity_id), and
-- its unique (story_id, entity_type, entity_id) constraint serves lookups by story.

alter table public.moderation_actions drop constraint moderation_actions_action_check;
alter table public.moderation_actions add constraint moderation_actions_action_check check (action in (
  'approve', 'request_changes', 'decline', 'unpublish', 'republish', 'feature', 'unfeature', 'set_quote',
  'clear_quote', 'set_links', 'set_cover', 'set_order', 'resolve_report', 'dismiss_report', 'review_place',
  'decline_place', 'contributor_withdraw', 'removal_request_done'));

create table public.resident_story_notifications (
  id uuid primary key default gen_random_uuid(),
  -- kind:revision:moment. Unique, so the second attempt at the same message is refused.
  dedupe_key text not null unique check (char_length(dedupe_key) between 8 and 200),
  story_id uuid references public.resident_stories (id) on delete cascade,
  recipient_id uuid references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('submitted', 'published', 'changes_requested')),
  status text not null default 'pending' check (status in ('pending', 'sent', 'skipped', 'failed')),
  -- An editor can send a failed or stuck message again, up to five tries in all. Each try first
  -- raises attempts on the row it read, so two editors pressing at once send it only once.
  attempts integer not null default 1 check (attempts between 1 and 5),
  claimed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index resident_story_notifications_story on public.resident_story_notifications (story_id, created_at desc);
create index resident_story_notifications_unsent on public.resident_story_notifications (created_at)
  where status in ('pending', 'failed');

alter table public.resident_story_notifications enable row level security;
revoke all on public.resident_story_notifications from anon, authenticated;
grant all on public.resident_story_notifications to service_role;
-- No policies: with row level security on and no policy, anon and authenticated see nothing.

commit;
