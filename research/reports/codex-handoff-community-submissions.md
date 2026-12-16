# Codex handoff: community stories, photos and oral histories

Recommendation from Hattie the Historian (research), 2026-12-16. Seb can paste this to Codex. Hattie builds none of this. It is a proposal; nothing here is approved for spending.

## Goal
Let visitors add stories to events and businesses, submit photos for items that have no photo, suggest corrections, and offer oral histories. Keep every submission apart from verified research, with consent and credit (charter sections 3.4 and 22; research/decisions/ADR-0009-community-submissions.md).

## What to build
1. Submit form, reachable from event, business, building and place pages. Fields: type (story, photo, oral_history, correction), story text, photo upload(s) with caption, approximate date taken, photographer if known, rights grant; submitter display name or anonymous; contact (private); linked item (prefilled from the page); date the memory is about; consent checkboxes.
2. "Add a story" button on every event and business page, opening the form with the linked id prefilled.
3. "Photo wanted" badges on business pages whose row in research/archive/village-photo-coverage.csv has status "NO PHOTO FOUND: ask community" (78 businesses on 2026-12-16), plus a "Photo wanted" list page. A submission from a badge sets photo_wanted_for.
4. Correction option on research-backed pages ("Suggest a correction"), stored as type correction with the target id.
5. Oral history offer: a page explaining the interview process and a contact form. Interviews follow research/community/oral-history-template.md. No public upload of audio in the first version unless Seb decides otherwise.
6. Moderation view (private, for Seb or a named moderator): queue by status, submission detail with files, linked ids, consent and privacy flags; actions to move between states, add reviewer links and notes, redact, approve, reject, mark withdrawn, and mark promoted.

## Data contract
- Schema: research/schemas/community-submission.schema.json (JSON Schema draft 2020-12). Every stored submission must validate.
- Examples (fake, labelled EXAMPLE ONLY): research/community/examples/.
- Ids: sub-NNNN, assigned on receipt, never reused or renumbered.
- Evidence class defaults to community_recollection and can never be a verified class.
- Linked ids allowed: evt-, biz-, bld-, plc-, per-.

## Storage and API expectations
- Submissions and files are stored separately from research/catalog/ and not committed to the public repo.
- Proposed: private object storage under a community/ prefix (the R2 bucket in ADR-0006 is a candidate), with originals private and display copies made only after approval. Hosting and any cost need Seb's decision first.
- Server endpoints: create submission (validate against the schema, strip contact into private storage, store files, set status received); moderator actions (authenticated); public read of approved items only, returning display fields only (no contact_ref, no reviewer_notes).
- Contact details are never returned by public endpoints and never published.
- Research promotion is done by the research side, not the site. The site may record promotion ids when told.

## Consent UI text requirements
- Separate, unticked checkboxes for: permission to publish; permission to credit my name; licence choice (CC BY 4.0 or permission-only); "I own the rights to this material or have permission from the rights holder."
- Say that contact details stay private.
- Say how to withdraw consent and ask for removal.
- Show the consent text version and store it with the submission.
- If the submitter is under 18, ask for guardian consent (pending Seb's decision on minors).
- Final wording needs Seb's approval and, for releases, review by someone qualified.

## Display rules
- Approved submissions appear in a separate "Community contributions" block on the linked page.
- Label: "Community contribution: personal recollection, not independently verified."
- Credit shown only if consent.credit_name is true and the submitter is not anonymous.
- Withdrawn or rejected items disappear from public pages.

## Acceptance criteria
1. A valid submission of each type can be sent and is stored with status received and evidence_class community_recollection.
2. Submissions that fail the schema are rejected with a clear message.
3. Nothing is public until status is approved_for_display or promoted_to_source, with publish consent and confirmed rights.
4. Anonymous submissions never show a name.
5. Public pages and public API responses never include contact details or reviewer notes.
6. "Photo wanted" badges match the coverage CSV and link to the form with photo_wanted_for set.
7. The moderation view can move items through all seven states and records each change in moderation.history.
8. Withdrawal removes the item from public pages.
9. Approved items are labelled as community contributions and shown apart from verified facts.
10. No submission writes to research/catalog/.
