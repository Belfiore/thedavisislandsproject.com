-- Checks the Resident Stories migration's guards and row level security against a disposable
-- database: run auth-stub.sql, then the migration, then this file, with ON_ERROR_STOP.
-- Every block either does what is allowed or proves that a forbidden action fails.
\set ON_ERROR_STOP on
\set a '''aaaaaaaa-0000-4000-8000-000000000001'''
\set b '''bbbbbbbb-0000-4000-8000-000000000002'''
\set e '''eeeeeeee-0000-4000-8000-000000000003'''

insert into auth.users (id, email, raw_user_meta_data) values
  (:a, 'a@example.test', '{"first_name":"Margaret","last_name":"Whitaker"}'),
  (:b, 'b@example.test', '{"first_name":"Ben","last_name":"o''Hara","allow_pseudonym":true,"pseudonym":"Old Salt"}'),
  (:e, 'e@example.test', '{"first_name":"Edie","last_name":"Tor","role":"admin"}');

-- Profiles come from sign-up names. Metadata cannot make anyone an admin.
do $$ begin
  assert (select public_byline from public.profiles where first_name = 'Margaret') = 'Margaret W.', 'default byline';
  assert (select public_byline from public.profiles where first_name = 'Ben') = 'Old Salt', 'pseudonym byline';
  assert (select count(*) from public.profiles where role = 'admin') = 0, 'sign-up metadata granted a role';
end $$;
-- The owner grants the admin role with SQL, as the setup guide says.
update public.profiles set role = 'admin' where id = :e;

-- A contributor cannot raise their own role, or read anyone else's profile.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', :a, true);
do $$ begin
  begin
    update public.profiles set role = 'admin' where id = auth.uid();
    raise exception 'FAIL: role column was writable';
  exception when insufficient_privilege then null; end;
  update public.profiles set last_name = 'Wilson', first_name = 'Margaret' where id = auth.uid();
  assert (select public_byline from public.profiles where id = auth.uid()) = 'Margaret W.', 'byline recomputed';
  assert (select count(*) from public.profiles) = 1, 'read another profile';
  assert not public.is_admin(), 'contributor counted as admin';
end $$;
commit;

-- A contributor creates a story only as themselves, and only as a bare draft.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', :a, true);
do $$ begin
  begin
    insert into public.resident_stories (author_id) values ('bbbbbbbb-0000-4000-8000-000000000002');
    raise exception 'FAIL: wrote a story as someone else';
  exception when insufficient_privilege or check_violation then null; end;
  begin
    insert into public.resident_stories (author_id, status, featured) values (auth.uid(), 'published', true);
    raise exception 'FAIL: chose a status or feature';
  exception when insufficient_privilege then null; end;
  insert into public.resident_stories (author_id) values (auth.uid());
  assert (select status from public.resident_stories where author_id = auth.uid()) = 'draft', 'not a draft';
  insert into public.resident_story_revisions (story_id, author_id, revision_number, title, status, editor_note)
    select id, auth.uid(), 1, 'The night the water came', 'published', 'sneaky' from public.resident_stories where author_id = auth.uid();
  assert (select status from public.resident_story_revisions where author_id = auth.uid()) = 'draft', 'revision status forced';
  assert (select editor_note from public.resident_story_revisions where author_id = auth.uid()) is null, 'editor note forced';
  begin
    update public.resident_story_revisions set status = 'published' where author_id = auth.uid();
    raise exception 'FAIL: published own revision';
  exception when insufficient_privilege then null; end;
  begin
    update public.resident_stories set featured = true where author_id = auth.uid();
    raise exception 'FAIL: featured own story';
  exception when insufficient_privilege then null; end;
  begin
    update public.resident_stories set status = 'published' where author_id = auth.uid();
    raise exception 'FAIL: published own story';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.resident_story_media (story_id, author_id, original_r2_key, mime_type, byte_size)
      select id, auth.uid(), 'x', 'image/jpeg', 10 from public.resident_stories where author_id = auth.uid();
    raise exception 'FAIL: registered a file directly';
  exception when insufficient_privilege then null; end;
end $$;
commit;

-- Another contributor sees none of it.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', :b, true);
do $$ begin
  assert (select count(*) from public.resident_stories) = 0, 'B read A''s draft';
  assert (select count(*) from public.resident_story_revisions) = 0, 'B read A''s revision';
  update public.resident_story_revisions set title = 'hijack';
  assert not found, 'B updated A''s revision';
  begin
    update public.resident_stories set status = 'archived';
    assert not found, 'B withdrew A''s story';
  exception when insufficient_privilege then null; end;
end $$;
commit;

-- The public sees nothing before publication.
begin;
set local role anon;
do $$ begin
  assert (select count(*) from public.resident_stories) = 0, 'anon read a draft';
  begin
    perform 1 from public.resident_story_revisions;
    raise exception 'FAIL: anon read revisions';
  exception when insufficient_privilege then null; end;
  begin
    perform 1 from public.profiles;
    raise exception 'FAIL: anon read profiles';
  exception when insufficient_privilege then null; end;
end $$;
commit;

-- The server (service role) publishes, as an editor's approval does.
begin;
set local role service_role;
do $$
declare s uuid; r uuid; m uuid;
begin
  select id into s from public.resident_stories limit 1;
  select id into r from public.resident_story_revisions where story_id = s;
  update public.resident_story_revisions set status = 'published', consented_at = now(), submitted_at = now(), reviewed_at = now() where id = r;
  insert into public.resident_story_media (story_id, author_id, original_r2_key, public_r2_key, thumb_r2_key, mime_type, byte_size, upload_state, alt_text)
    values (s, 'aaaaaaaa-0000-4000-8000-000000000001', 'originals/x.jpg', 'stories/x.webp', 'stories/x-thumb.webp', 'image/jpeg', 1000, 'ready', 'A dock')
    returning id into m;
  update public.resident_stories set status = 'published', published_revision_id = r, slug = 'the-night-the-water-came-a1b2',
    title = 'The night the water came', author_byline = 'Margaret W.', published_at = now(), consented_at = now(),
    consent_version = 'test', cover_media_id = m where id = s;
  insert into public.resident_story_links (story_id, entity_type, entity_id) values (s, 'event', 'evt-1222');
  begin
    insert into public.resident_story_links (story_id, entity_type, entity_id) values (s, 'place', 'Marjorie Park');
    raise exception 'FAIL: free-text place link accepted';
  exception when check_violation then null; end;
  begin
    update public.resident_stories set evidence_class = 'verified_primary_fact' where id = s;
    raise exception 'FAIL: evidence class changed';
  exception when check_violation then null; end;
  insert into public.moderation_actions (story_id, revision_id, actor_id, action) values (s, r, 'eeeeeeee-0000-4000-8000-000000000003', 'approve');
end $$;
commit;

-- Now the public reads the published copy and public photo columns, and nothing private.
begin;
set local role anon;
do $$ begin
  assert (select count(*) from public.resident_stories) = 1, 'published story not public';
  assert (select title from public.resident_stories) = 'The night the water came', 'wrong copy';
  assert (select count(*) from public.resident_story_links) = 1, 'links not public';
  assert (select count(*) from public.resident_story_media) = 1, 'photo not public';
  begin
    perform author_id from public.resident_stories;
    raise exception 'FAIL: anon read author_id';
  exception when insufficient_privilege then null; end;
  begin
    perform original_r2_key from public.resident_story_media;
    raise exception 'FAIL: anon read a private original key';
  exception when insufficient_privilege then null; end;
  begin
    perform 1 from public.moderation_actions;
    raise exception 'FAIL: anon read the audit trail';
  exception when insufficient_privilege then null; end;
end $$;
commit;

-- The address is permanent and the audit trail is append-only, even for the server.
begin;
set local role service_role;
do $$ begin
  begin
    update public.resident_stories set slug = 'another-address';
    raise exception 'FAIL: slug changed';
  exception when insufficient_privilege then null; end;
  begin
    update public.moderation_actions set note = 'rewritten';
    raise exception 'FAIL: audit trail edited';
  exception when insufficient_privilege then null; end;
  begin
    delete from public.moderation_actions;
    raise exception 'FAIL: audit trail deleted';
  exception when insufficient_privilege then null; end;
end $$;
commit;

-- An editor reads the queue and the audit trail through their own token; a contributor cannot.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', :e, true);
do $$ begin
  assert public.is_admin(), 'admin not recognised';
  assert (select count(*) from public.moderation_actions) = 1, 'admin cannot read audit';
  assert (select count(*) from public.resident_story_revisions) = 1, 'admin cannot read revisions';
end $$;
select set_config('request.jwt.claim.sub', :b, true);
do $$ begin
  assert (select count(*) from public.moderation_actions) = 0, 'contributor read audit';
  -- B sees the published story like anyone else, but not its revisions.
  assert (select count(*) from public.resident_stories) = 1, 'B cannot read a published story';
  assert (select count(*) from public.resident_story_revisions) = 0, 'B read a revision';
end $$;
commit;

-- The author may take a published story down, and nothing else.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', :a, true);
do $$ begin
  update public.resident_stories set status = 'archived', withdrawn_at = now() where author_id = auth.uid();
  assert found, 'author could not withdraw';
end $$;
commit;
begin;
set local role anon;
do $$ begin
  assert (select count(*) from public.resident_stories) = 0, 'withdrawn story still public';
  assert (select count(*) from public.resident_story_media) = 0, 'withdrawn photo still public';
end $$;
commit;

-- Phase 2 (0002). Readers may read the homepage order; nobody but the server may set it.
begin;
set local role anon;
do $$ begin
  perform featured_rank from public.resident_stories;
end $$;
commit;
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', :a, true);
do $$ begin
  begin
    update public.resident_stories set featured_rank = 1 where author_id = auth.uid();
    raise exception 'FAIL: a contributor set the homepage order';
  exception when insufficient_privilege then null; end;
end $$;
commit;

-- The notification log is the server's alone: no reads, no writes, from anyone else.
insert into public.resident_story_notifications (dedupe_key, recipient_id, kind)
  values ('submitted:check:1', :a, 'submitted');
do $$ begin
  begin
    insert into public.resident_story_notifications (dedupe_key, kind) values ('submitted:check:1', 'submitted');
    raise exception 'FAIL: the same notification was logged twice';
  exception when unique_violation then null; end;
end $$;
-- A retry is a compare-and-set on attempts: of two editors who read attempts = 1, one wins.
do $$ declare first int; second int; begin
  update public.resident_story_notifications set status = 'failed' where dedupe_key = 'submitted:check:1';
  update public.resident_story_notifications set status = 'pending', attempts = 2, claimed_at = now()
    where dedupe_key = 'submitted:check:1' and attempts = 1 and status = 'failed';
  get diagnostics first = row_count;
  update public.resident_story_notifications set status = 'pending', attempts = 2, claimed_at = now()
    where dedupe_key = 'submitted:check:1' and attempts = 1 and status = 'failed';
  get diagnostics second = row_count;
  if first <> 1 or second <> 0 then raise exception 'FAIL: a retry was taken twice'; end if;
  begin
    update public.resident_story_notifications set attempts = 6 where dedupe_key = 'submitted:check:1';
    raise exception 'FAIL: a message was tried more than five times';
  exception when check_violation then null; end;
end $$;
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', :a, true);
do $$ begin
  begin
    perform 1 from public.resident_story_notifications;
    raise exception 'FAIL: a contributor read the notification log';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.resident_story_notifications (dedupe_key, kind) values ('published:forged:1', 'published');
    raise exception 'FAIL: a contributor wrote to the notification log';
  exception when insufficient_privilege then null; end;
end $$;
commit;
begin;
set local role anon;
do $$ begin
  begin
    perform 1 from public.resident_story_notifications;
    raise exception 'FAIL: the public read the notification log';
  exception when insufficient_privilege then null; end;
end $$;
commit;

\echo 'Resident Stories RLS checks passed'
