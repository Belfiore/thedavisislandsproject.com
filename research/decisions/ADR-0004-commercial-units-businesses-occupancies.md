# ADR-0004 Separate commercial units, businesses and occupancies, with dated observations

Date: 2026-12-15. Status: proposed, awaiting Seb's review in the PR.

- Original approach: The charter (sections 18, 20, 25) asks for distinct unit, business and occupancy records but gives no schema. Batch 1 had none.
- New approach: Three catalogs (commercial-units, businesses, occupancies) with JSON Schemas. An occupancy holds a list of dated observations (sign, caption, directory line), plus first and last observed dates and hard outer limits. A unit record may hold a documented count with boundaries_known false until the layout is known.
- Reason: A sign or directory line proves presence on one date only. Storing observations, not invented open and close dates, keeps gaps honest and lets the site answer "what was here in 1952" with definite and possible answers.
- Evidence: Bay Isle Building: NRHP gives six units but no layout; a 1952 photograph gives one business by name but not its unit.
- Trade-offs: Queries must handle partial knowledge. Units will need splitting later, with new ids and the aggregate record kept and marked superseded.
- Reversibility: Reversible; the records can be flattened into a single table.
