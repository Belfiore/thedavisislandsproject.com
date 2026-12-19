# ADR-11001: Old Tampa Photos index as link-only place and event records

Date: 2026-12-19. Batch 110xx. Status: accepted for this branch.

## Decision

The 31 Davis Islands entries on the Old Tampa Photos index are catalogued as link-only
assets and associated with existing landmarks, gazetteer places, Village buildings and a
new Events category. Photographs from oldtampaphotos.com are never copied.

Events published on the map and `/places` are discrete incidents: the 1966 F-4C crash,
the 1971 police helicopter crash, the 2012 C-17 landing at Peter O. Knight, and the 1967
Coliseum fire already recorded as `evt-9515`.

## Reason

The owner asked for every index photograph to appear under its location, and for
historical incidents to sit in an Events category. The site's publication rule is to
link rights-restricted material and to show already catalogued open-archive photographs.

## Trade-offs

Old Tampa Photos pages are secondary compilations, so association claims are
`unverified_assertion`. The Mirasol basin caption conflict is kept rather than resolved.
