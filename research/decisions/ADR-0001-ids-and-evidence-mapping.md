# ADR-0001 Text research ids beside archive UUIDs, and a fixed evidence-class mapping

Date: 2026-12-15. Status: proposed, awaiting Seb's review in the PR.

- Original approach: The charter asks for prefixed stable ids (src-, clm-, ...). The repo archive (db/migrations/001_archive.sql) keys records by UUID, and RESEARCH.md has its own seven confidence words.
- New approach: Research records use charter text ids as provisional cross-source keys. A UUID is minted only when a record is promoted to the archive and is stored beside the text id. Every claim stores both the charter evidence class and the repo confidence word, using the table in DATA_DICTIONARY.md.
- Reason: Readable ids in citations and reports; no change to the database; claims pass scripts/stage.py today.
- Evidence: All 97 claims exported to 18 deliveries and staged with scripts/stage.py without error (see the PR validation section).
- Trade-offs: Two id systems to map at promotion. Speculation and unverified assertion share the repo word 'unverified', so the evidence_class field must travel with the claim.
- Reversibility: Fully reversible: a mapping table can be generated from the catalogs.
