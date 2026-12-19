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
2. Run the migration. In the SQL editor, paste and run
   `supabase/migrations/0001_resident_stories.sql`, or with the Supabase CLI:
   `supabase db push`. It creates the tables, the row level security policies, the triggers that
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

Do **not** set `RESIDENT_STORIES_FIXTURE` on Vercel. It is the test-only mode; the code refuses
it on any host and whenever Supabase is configured.

Redeploy after setting the variables. Accounts and stories switch on when all three Supabase
variables are present; photos switch on when all six R2 variables are present as well.

## 5. Check it

1. Open `/stories/residents`. With no stories it shows the invitation to be one of the first.
2. Create an account with your own email. You should get the email, land back on the site, and
   see your initial in the header.
3. Make yourself an editor (section 2), then write a short test story with a photo, send it,
   approve it at `/admin`, and check the public page. Then withdraw it from My stories, and check
   that the page and its photo addresses are gone.
4. Confirm that the private bucket's files are not reachable without a signed link.

## 6. Legal text

The consent wording in the editor and the guidelines page at `/stories/residents/guidelines` are
drafts, marked "Draft for owner review". Please review them (and have them reviewed if you wish)
before inviting the public. The consent version is recorded with each sent story as
`rs-consent-2026-12-draft`; change `CONSENT_VERSION` in `src/resident-stories/types.ts` when the
wording changes, so it is clear what each contributor agreed to.

## 7. Local development and tests

- `npm run dev` with no variables: the feature is off, as on an unconfigured host.
- `RESIDENT_STORIES_FIXTURE=1 npm run dev`: a local fixture with a JSON store and photo folder
  under `.local/resident-stories/dev` (ignored by Git). Sign-in links are shown on screen instead
  of emailed. Add `RESIDENT_STORIES_FIXTURE_ADMINS=you@example.test` to make that address an
  editor when it signs up.
- `npm run test:e2e` runs the browser tests against a fresh fixture folder, removed afterwards.
- `supabase/tests/run-local.sh postgresql://postgres:...@localhost/postgres` checks the migration
  and its row level security against a disposable local Postgres. CI runs it on every push.
