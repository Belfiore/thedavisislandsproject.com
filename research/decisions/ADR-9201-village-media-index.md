# ADR-9201: Village media index and credited-link photos

Date: 2026-12-17. Batch 92xx. Status: accepted (Seb's instruction t112u, 17 Dec 2026).

## Original approach
The Village pages showed only photographs that are public domain or CC BY and served by HCPLC or
USF Gandy (scripts/compile-village.mjs). Everything else was a text link. 12 of 18 buildings showed a
bare street number.

## New approach
1. A research-side index (datasets/village-media/village-media-index.json) gives every building a
   chronological gallery, a business media map, a display title and a main photo.
2. Every relevant photo is included, whatever its rights, with exact credit and rights status.
   Seb, 17 Dec 2026: "Generally don't be too strict on reuse rights, we will accredit people and we
   aren't monetizing their content." Items are classed open, credited_link, streetview_live,
   aerial_crop_pending or restricted_reference.
3. Hard limit kept: only open material may ever be copied into Git or R2. Credited-link items stay
   links. Street View is shown live through Google's Embed API, never stored.
4. New batch records live in a topic package, research/media/catalog/ (ADR-0010 pattern).

## Reason
Seb wants real photos on every building and inside each business card. Dropping credited material
hid most of the post-1990 record. Street View gives every building a real present-day view at no
storage or licence risk.

## Trade-offs
Showing credited_link thumbnails on the site relies on fair use and credit, not on a licence. That
is Seb's call; the index marks every such item so the site can switch them to plain links at once.
Street View headings are geometric and not checked by eye.

## Reversibility
Fully reversible: the site can filter on display_class. No binaries were added.
