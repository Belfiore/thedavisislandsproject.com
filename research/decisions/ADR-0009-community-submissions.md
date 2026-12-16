# ADR-0009: Community submissions (stories, photos, oral histories, corrections) kept apart from verified research

Date: 2026-12-16. Status: proposed. Needs Seb's decisions listed under "Open questions for Seb" before anything is built or collected.

## Original approach
Research records come only from sources the research bot or Seb examine. Community recollections found in public groups are recorded as sources (kind recollection) and claims classed community_recollection. The charter (3.4) anticipates that the website may let residents contribute memories, photographs, documents and corrections, but the repo has no structure for submissions sent directly by the public, no consent record, and no moderation states. The photo coverage list (research/archive/village-photo-coverage.csv) marks 78 businesses as "NO PHOTO FOUND: ask community", with no intake path behind it.

## New approach

### 1. Separate store
- Submissions live in research/community/, never in research/catalog/. Nothing in research/community/ is treated as verified.
- Proposed layout:
  - research/community/README.md: rules for handling submissions.
  - research/community/submissions/sub-NNNN.json: one record per submission, valid against research/schemas/community-submission.schema.json. Not committed to the public repo if it could hold anything private (see privacy below). Until a private store exists, only fake examples are committed (research/community/examples/).
  - research/community/queue.csv: the moderation queue view (id, type, received_on, status, linked_ids, reviewer).
  - research/community/examples/: clearly fake examples, labelled EXAMPLE.
- Files (photos, scans, audio, transcripts) never go into Git. They go to object storage under a separate prefix, proposed as community/originals/sub-NNNN/ in the private R2 bucket from ADR-0006, with display copies under community/display/sub-NNNN/ made only after approval. Using R2 for this is a proposal; see open questions.
- Contact details are held only in private storage and referenced by submitter.contact_ref. They are never in the submission record and never published.

### 2. Schema
research/schemas/community-submission.schema.json (JSON Schema draft 2020-12). Main fields:
- id: sub-NNNN, a new stable prefix, never renumbered.
- type: story, photo, oral_history, correction.
- story_text.
- photos[]: file_ref (storage key), caption, date_taken and precision, photographer if known, back-of-photo notes, rights_grant (cc_by_4_0, permission_only_display, permission_only_research, unknown), people_visible.
- oral_history: narrator display, interviewer, interview date, audio_ref, transcript_ref, transcript_status, release_signed_on, access_limits, template_version.
- submitter: anonymous flag, display_name, contact_ref (private pointer), relationship.
- linked_ids: evt-, biz-, bld-, plc- or per- ids. linked_ids_added_by_reviewer for links a reviewer adds.
- received_on; about_date (start, end, precision, as_stated).
- consent: publish, credit_name, license (cc_by_4_0, permission_only, none), rights_confirmed, consent_text_version, given_on, withdrawn_on, guardian_consent.
- moderation: status (received, in_review, needs_info, approved_for_display, promoted_to_source, rejected, withdrawn), reviewer, reviewed_on, reviewer_notes (internal), rejection_reason, history.
- evidence_class: community_recollection by default. The schema allows only community_recollection, unverified_assertion, interpretation or unknown, so a submission can never be marked verified.
- privacy: mentions_living_people, living_people_consent, redactions, contains_private_address_or_contact.
- promotion: source_id, claim_ids, asset_ids, promoted_on, set only when a reviewer promotes the submission.
- photo_wanted_for: the biz- id whose "photo wanted" prompt the submission answers.
Schema rules: anonymous submitters cannot be credited by name; approved or promoted items must have publish consent and confirmed rights; photo submissions need at least one photo; story submissions need text.

### 3. Promotion into research
- A submission never edits catalog claims directly.
- A reviewer (the research director or Seb) may promote an approved submission by creating a src- record (kind recollection, or primary for a photograph) whose notes cite the sub- id, and clm- records classed community_recollection unless independent evidence supports more. A promoted photo gets an ast- record with rights_status taken from the consent grant.
- Promotion does not change the submission's own evidence class. If later evidence corroborates it, the claim is upgraded in the catalog with the reasons written down.
- If a submission contradicts a catalog claim, a conflict (cfl-) is opened. Both sides are kept.

### 4. "Photo wanted" prompts
- research/archive/village-photo-coverage.csv drives the prompts. Every business whose status is "NO PHOTO FOUND: ask community" (78 rows on 2026-12-16) gets a "Photo wanted" badge on its business page and an entry on a "Photo wanted" list page.
- A submission made from a badge carries photo_wanted_for with that biz- id.
- When an approved photo is promoted, the coverage list is rebuilt and the badge is removed. Link-only article images do not count as covering a business unless Seb decides otherwise.

### 5. Moderation queue
| State | Who acts | What happens |
| --- | --- | --- |
| received | system | Record created, files stored in community/originals/, submitter gets an acknowledgement. Nothing public. |
| in_review | reviewer (Seb, or a moderator Seb names) | Check spam, rights, privacy, links to research ids, dates. |
| needs_info | reviewer | Ask the submitter for missing consent, rights or context through the private contact. |
| approved_for_display | reviewer | Shown on the site, labelled as a community contribution, only if publish consent and rights are confirmed. |
| promoted_to_source | research director or Seb | src-/clm-/ast- records created with a link back to the sub- id. |
| rejected | reviewer | Not shown. Reason recorded. Files deleted after a set period unless needed for a rights dispute. |
| withdrawn | submitter, via reviewer | Consent withdrawn. Removed from the site; promoted records are marked withdrawn and not used further. |

Rules:
- Spam: reject automated or off-topic posts; rate-limit the form; no links in display text unless checked.
- Privacy: do not display names of living private people, private addresses or contact details. If a story names living private people, the reviewer redacts or asks for consent (privacy.living_people_consent). Historic business operators named in a business context may stay.
- Rights: if rights_confirmed is false or the licence is unknown, do not display the photo. Family photos may belong to the photographer, not the submitter.
- Takedowns: anyone can ask for removal. Remove first, review after. Record the request and the outcome.
- Withdrawal of consent: the submitter contacts the project; set consent.withdrawn_on and status withdrawn; remove display copies; keep a minimal record that it was withdrawn.
- Display: approved items appear in a separate "Community contributions" block on the linked event, business, building or place page, labelled "Community contribution: personal recollection, not independently verified", with credit only if consent.credit_name is true. They are never merged into the verified timeline without promotion.

### 6. Oral history intake path (requested by Seb)
- Structured interview template (draft, research/community/oral-history-template.md): narrator background on the island (years, streets), buildings and businesses remembered with addresses if known, changes over time, events, people in a business or public context, photos or objects the narrator can share, and follow-up leads.
- Consent and release: signed release before recording or before any use, covering recording, transcription, quoting, display of audio or transcript, credit or anonymity, access limits, and withdrawal. Wording needs legal review (open question).
- Audio and transcripts: originals in community/originals/sub-NNNN/. Machine transcripts are marked machine_draft until checked, and narrator_approved if the narrator reviews them. Audio is published only if the release allows it.
- Linking: each interview is linked to bld-, biz-, evt- or plc- ids named in it. Passages used in research become claims classed community_recollection, citing the src- record created on promotion, with timecodes.
- Oral histories are community recollections. They can preserve details found nowhere else (charter section 9), but they do not become verified facts without independent evidence.

## Reason
Seb asked for a platform feature where visitors add stories to events and submit photos for items missing images, and liked the oral history idea. Charter 3.4 and 22 require community submissions to be kept apart from verified facts, with consent, attribution and provenance.

## Evidence
- Charter sections 3.4 and 22.
- research/archive/village-photo-coverage.csv: 78 businesses with no photo on 2026-12-16.
- Facebook group recollections gathered in batches 4 and 5 showed how useful community memory is, and how often it needs checking against records.

## Trade-offs
- Moderation takes time. Without a named moderator, the queue will stall.
- Keeping submissions out of the public repo protects privacy but means the public site needs its own store and access rules.
- Permission-only grants limit reuse; CC BY 4.0 is simpler for reuse but may put off some donors.
- Displaying recollections next to verified history risks readers treating them as fact. Clear labels reduce this but do not remove it.

## Reversibility
High. The store is separate, so it can be removed or moved without touching the research catalogs. Promoted records carry their sub- id and can be traced.

## Open questions for Seb
1. Hosting: where submissions and files live before review. Proposal: the existing private R2 bucket under community/, with the site writing through a server endpoint. R2 has a free tier; beyond it there are costs. Nothing paid is started without Seb's yes.
2. Public repo: should submission records ever be committed? Proposal: no, keep them in private storage; commit only fake examples and the schema.
3. Legal release wording for photos and oral histories, including withdrawal. Needs review by someone qualified; the drafts here are not legal advice.
4. Minors: proposal that under-18 submitters need guardian consent, and that photos of identifiable minors are not displayed without it.
5. Moderation workload: who reviews, how often, and target response time.
6. Credit: default to anonymous display unless the submitter chooses credit?
7. Licence default: CC BY 4.0 or permission-only display.
