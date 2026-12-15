# ADR-0003 One JSON array per record type

Date: 2026-12-15. Status: proposed, awaiting Seb's review in the PR.

- Original approach: The charter's suggested tree (section 30) spreads records across many topic folders and per-record files.
- New approach: Store each record type as one id-sorted JSON array in research/catalog/, with JSON Schemas in research/schemas/. Topic folders hold geography and reports.
- Reason: At this size (a few hundred records) single files are easier to validate, diff and export, and match the repo's records.json delivery format.
- Evidence: validate.py checks the whole set in one pass.
- Trade-offs: Large files will need splitting later (for example by decade or record type) once claims pass a few thousand.
- Reversibility: Reversible by a script that splits arrays into per-record files.
