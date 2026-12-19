# Resident Stories: setup

Resident Stories lets people create an account, write a story with photos, and send it to the
project's editors. Nothing is public until an editor approves it.

The code ships switched off. With no Supabase variables, every page builds and renders: the
Resident Stories tab shows an early-contributor invitation, and every write or sign-in route
answers `503` with a plain message. No paid service is provisioned by this code, and the build
and CI need no credentials.

This guide is the owner's checklist for switching it on. Nothing here has been done for you.

## 1. What you need

- A Supabase project (database and email sign-in).
- A Cloudflare account with R2 (photo storage). Optional: without R2 people can still write and
  send stories, only photo upload is off.
- The site's Vercel project.

## 2. Supabase

1. Create a project. Note the **Project URL**, the **anon public key** and the **service role
   key** (Project Settings > API). The service role key bypasses row level security: it goes only
   into Vercel as a server variable, never into a `NEXT_PUBLIC_` variable, Git or a chat.
2. Run the migrations, in order. In the SQL editor, paste and run
   `supabase/migrations/0001_resident_stories.sql`, then
   `supabase/migrations/0002_resident_stories_connected.sql`, or with the Supabase CLI:
   `supabase db push`. 0002 only adds: the homepage order (`featured_rank`), an audit action for
   it, and a `resident_story_notifications` table that no browser role can read or write. It creates the tables, the row level security policies, the triggers that
   stop anyone changing their own role, and a trigger that makes a profile when someone signs up
   with their name.
3. Authentication > Providers > Email: keep Email enabled. Passwords are not used; sign-in is by
   emailed link or six-digit code.
4. Authentication > URL Configuration:
   - **Site URL:** `https://davisislandsproject.com`
   - **Redirect URLs:** `https://davisislandsproject.com/auth/callback**` (add
     `http://localhost:3000/auth/callback**` for local development, and a preview URL if you use
     one). The `**` lets the link carry `?next=`, the page to return to after signing in.
5. Authentication > Email Templates. The default templates use a link that only works in the
   same browser. Replace the link so it also works when the email is opened on another device,
   and include the code:

   **Magic Link**

   ```html
   <h2>Sign in to The Davis Islands Project</h2>
   <p><a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email">Sign in</a></p>
   <p>Or type this code on the sign-in page: <strong>{{ .Token }}</strong></p>
   <p>The link works once and lasts one hour. If you did not ask for it, you can ignore this email.</p>
   ```

   **Confirm signup** (sent the first time someone creates an account)

   ```html
   <h2>Welcome to The Davis Islands Project</h2>
   <p><a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=signup">Confirm and sign in</a></p>
   <p>Or type this code on the sign-in page: <strong>{{ .Token }}</strong></p>
   ```

   `{{ .RedirectTo }}` already ends in `?next=...`, which is why the template continues with `&`.
6. Email sending. Supabase's built-in email is rate limited and meant for testing. Before
   inviting the public, set up custom SMTP (Authentication > Emails > SMTP Settings) with a
   provider you choose. That is an owner decision and may cost money; the code does not need to
   change.
7. Optional: Authentication > Rate Limits, to set how many sign-in emails one address can ask
   for per hour.

### Making someone an editor

Roles are never set from the browser. After the person has created an account on the site, run
this in the Supabase SQL editor (it runs as the database owner, which the role guard allows):

```sql
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'editor@example.com');
```

To remove the role, set it back to `'contributor'`. The moderation console is at `/admin`; it
checks the role in the database on every request.

### Deleting an account

A removal request appears in the moderation console under Removal requests. A story removal
request takes the story down at once. For an account, delete the user in Authentication > Users;
their profile, stories, revisions and links are removed with them. The moderation log keeps its
entries, which hold ids and editor notes but no names or emails. Delete their photos in R2 under
`originals/<story id>/`, `previews/<story id>/` and `stories/<story id>/`, then mark the request
done.

## 3. Cloudflare R2

1. Create two buckets:
   - a **private** bucket, for example `dip-resident-private`, for originals and the EXIF-free
     previews contributors and editors see. Leave public access **off**. Do not attach a custom
     domain or enable the r2.dev URL.
   - a **public** bucket, for example `dip-resident-public`, holding only copies of photos from
     approved stories (EXIF and GPS removed, at most 2000 px). Connect a custom domain such as
     `stories-media.davisislandsproject.com`, or enable its r2.dev URL.
2. CORS on the **private** bucket, so browsers can upload straight to it with the short-lived
   addresses the site hands out (photos never pass through Vercel's 4.5 MB request limit):

   ```json
   [
     {
       "AllowedOrigins": ["https://davisislandsproject.com", "http://localhost:3000"],
       "AllowedMethods": ["PUT", "GET"],
       "AllowedHeaders": ["content-type"],
       "MaxAgeSeconds": 600
     }
   ]
   ```

   The public bucket needs no CORS rule: its photos are shown with plain `<img>` tags.
3. R2 > Manage API tokens: create a token with **Object Read & Write**, limited to these two
   buckets. Note the Access Key ID, the Secret Access Key and your Account ID.

Upload addresses last 10 minutes and preview links 15. When a story is unpublished or withdrawn,
its public copies are deleted; the private originals stay until the story or account is deleted.

## 4. Vercel environment variables

Set these for Production (and for Preview only if you want previews to use the same services):

| Name | Value | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `https://davisislandsproject.com` | Used for sign-in links on a host. |
| `NEXT_PUBLIC_SUPABASE_URL` | the Project URL | |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | the anon public key | Safe in the browser; row level security applies. |
| `SUPABASE_SERVICE_ROLE_KEY` | the service role key | Server only. Never prefix with `NEXT_PUBLIC_`. |
| `R2_ACCOUNT_ID` | Cloudflare account ID | |
| `R2_ACCESS_KEY_ID` | from the R2 token | |
| `R2_SECRET_ACCESS_KEY` | from the R2 token | |
| `R2_PRIVATE_BUCKET` | e.g. `dip-resident-private` | |
| `R2_PUBLIC_BUCKET` | e.g. `dip-resident-public` | |
| `R2_PUBLIC_BASE_URL` | e.g. `https://stories-media.davisislandsproject.com` | No trailing slash. |

Optional, for emails to contributors (section 4a):

| Name | Value | Notes |
| --- | --- | --- |
| `RESEND_API_KEY` | an API key from Resend | Server only. With no key, no email is sent. |
| `RESIDENT_STORIES_EMAIL_FROM` | e.g. `The Davis Islands Project <stories@davisislandsproject.com>` | Must be on a domain verified in Resend. |
| `RESIDENT_STORIES_EMAIL_REPLY_TO` | e.g. `editors@davisislandsproject.com` | Optional. |

Do **not** set `RESIDENT_STORIES_FIXTURE` on Vercel. It is the test-only mode; the code refuses
it on any host and whenever Supabase is configured.

Redeploy after setting the variables. Accounts and stories switch on when all three Supabase
variables are present; photos switch on when all six R2 variables are present as well.

## 4a. Emails to contributors (optional)

Three short emails, each sent once per event: **We received your story** (when it is sent for
review), **Your story is published** (with its link) and **An editor asked for a change to your
story** (with the editor's note). Subjects never contain the story or its title, and the story
text is never emailed.

Nothing is provisioned by the code. The sender is [Resend](https://resend.com), called with one
HTTPS request and no extra package; it was picked for that, so check its current plans and limits
before signing up. To switch emails on: create a Resend account, verify a sending domain (it
asks for DNS records), create an API key, and set the two required variables above. Without them
the site works the same and sends nothing.

Each email is recorded in `resident_story_notifications` under a unique key before it is sent,
so a retry or a double click never sends twice. A row stays `pending` if the server stopped
between recording and sending (sending runs after the response, best effort); `failed` means
the provider refused it. `skipped` means the account had no email address, or the email was no
longer true when an editor sent it again.

Nothing is retried on a timer. When any email has failed, or has sat in `pending` for more than
15 minutes, the moderation page at `/admin` says how many and offers **Send them again**. That
sends up to ten at once while the editor waits, and reports how many went, failed again or were
dropped. Each email is rebuilt from the story as it is now and sent only if it still holds: a
"published" email for a story that has since been taken down, a "received" email for a story
already reviewed, or a "change" email the writer has already answered is marked `skipped`
instead. Each email is tried at most five times (the `attempts` column). Two editors pressing at
once cannot both send one: each try first moves `attempts` on from the value it read. The key
also goes to Resend as its idempotency key, so a message that did leave before its server stopped
is not delivered twice within Resend's 24-hour window.

## 4b. How pages pick up new stories

Places, storms, Island Stories, chapters, Explore, the Village, the homepage and the sitemap stay
static pages. Their story data is cached under one tag, and every change the public can see
(approve, unpublish, withdraw, feature, order, quote, cover, links, a byline change) clears that
tag at once. If that ever fails, the cache refreshes itself within ten minutes. The Resident
Stories pages themselves (`/stories/residents` and each story) are read live.

## 4c. The address check

On the review page an editor sees a warning when a story mentions a street address that is not
already a public place on the site (a directory entry, a Village building, unit or occupancy).
It is a prompt for the editor, not a filter: nothing is changed or blocked automatically.

## 5. Check it

1. Open `/stories/residents`. With no stories it shows the invitation to be one of the first.
2. Create an account with your own email. You should get the email, land back on the site, and
   see your initial in the header.
3. Make yourself an editor (section 2), then write a short test story with a photo, send it,
   approve it at `/admin`, and check the public page. Then withdraw it from My stories, and check
   that the page and its photo addresses are gone.
4. Confirm that the private bucket's files are not reachable without a signed link.
5. Link a test story to a place (start from that place's "Share your story" link), approve it,
   and check that it appears on the place page, in the Explore drawer for that landmark, in the
   site search and, once featured, on the homepage. Unpublish it and check it leaves them all.
6. If emails are on, check that the writer got "We received your story" and "Your story is
   published", once each.

## 6. Legal text

The consent wording in the editor ("Before you send") and the guidelines page at
`/stories/residents/guidelines` were approved by the site owner on 2026-12-19, and the "Draft for
owner review" note was taken off. That is the owner's approval, not a lawyer's review; have them
reviewed if you want one. The consent version is recorded with each sent story as
`rs-consent-2026-12-19`. Change `CONSENT_VERSION` in `src/resident-stories/types.ts` whenever
either text changes, so it is clear what each contributor agreed to. A writer who has the editor
open across that change is asked to reload before sending, because the server only accepts the
current version.

## 7. Local development and tests

- `npm run dev` with no variables: the feature is off, as on an unconfigured host.
- `RESIDENT_STORIES_FIXTURE=1 npm run dev`: a local fixture with a JSON store and photo folder
  under `.local/resident-stories/dev` (ignored by Git). Sign-in links are shown on screen instead
  of emailed. Add `RESIDENT_STORIES_FIXTURE_ADMINS=you@example.test` to make that address an
  editor when it signs up.
- `npm run test:e2e` runs the browser tests against a fresh fixture folder, removed afterwards.
  `tests/browser/resident-voices.spec.ts` publishes test stories, checks every page that shows
  them, and takes them down again at the end. Static pages it regenerates are written into
  `.next`, so after an interrupted run, run `npm run build` again before the next one (CI always
  builds first).
- `supabase/tests/run-local.sh postgresql://postgres:...@localhost/postgres` checks the migration
  and its row level security against a disposable local Postgres. CI runs it on every push.
