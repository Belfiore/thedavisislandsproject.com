# ADR-0008: Free public registries for Village use histories

Date: 2026-12-16. Status: accepted (research method; reversible).

Original approach (ADR-0007): Village occupancy from DBPR food licenses, Street View, Wayback business sites, news and posts.

New approach: add, for every Village building,
- FDIC BankFind API (institutions, locations, branch history) for bank buildings. Branch events are treated as verified_primary_fact for the bank's name and dates at that branch. Addresses in branch rows are checked against the institution record (cfl-0035).
- HCPA ParcelData (by STRAP) for permits and sales. Permit descriptions date fit-outs and changes of use. Classed interpretation when a permit is tied to a named tenant without the tenant's name on it. Owner, grantor and grantee names are not recorded.
- City of Tampa Business Tax Receipt web app for the current year, and Accela global search lists, for current tenants and code cases. Names of people are not recorded.
- OpenCorporates restatements of Sunbiz filings (Sunbiz itself is behind a bot check). Classed unverified_assertion, as batch 3 did for commerceflorida, until a browser reads Sunbiz. A registered address is evidence of an address of record, not proof of a storefront.
- Public Facebook group posts, classed community_recollection, cited by post URL as 'group member comment', with no poster or commenter names.
- A building use-gap table (archive/village-building-use-gaps.csv) with a simple decade test.

Reason: Seb asked for every use of every building, not only restaurants. These sources reach banks, offices, shops and services that DBPR does not.

Evidence: 337 bank chain 1975-2021 and 202 chain 2005-2016 from FDIC; Soobak placed by a 2011 permit; hardware and gift shops dated by filings.

Trade-offs: entity filings over-report (offices, mail drops). Permits lag openings. The decade test can call a decade covered when only one storefront is known.

Reversibility: records keep their source ids; any class can be raised or lowered when Sunbiz or directories are read.

Amendment 2026-12-16 (batch 5): Sunbiz detail pages can be read in a normal browser with no check; only automated fetches get the bot check. Sunbiz filings read that way are primary records (verified_primary_fact) of incorporation, status changes and the principal address as filed. Incorporation is recorded separately from opening: a filing date used as a timeline start is classed interpretation. A trademark first-use date is the owner's own statement and counts as corroborated only when an independent account agrees.

