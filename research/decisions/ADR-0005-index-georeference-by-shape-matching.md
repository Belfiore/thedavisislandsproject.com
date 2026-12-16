# ADR-0005 Index-grade georeference by shape matching when only a preview is reachable

Date: 2026-12-15. Status: proposed, awaiting Seb's review in the PR.

- Original approach: Next-assignment item 1 (batch 1): download the 765 MB Young 1927 scan and georeference it with hand-picked street intersections.
- New approach: The master returned HTTP 403 (a Cloudflare JavaScript check), so the 400 x 258 px USF preview was georeferenced by registering its outer outline to the modern OSM outline (trimmed ICP, similarity transform). Output is labelled index grade, with RMS and the method. The hand-picked GCP fit on the master stays the target.
- Reason: The preview, though coarse, carries the 1927 planned outline and a usable scale check (fit 10.03 m per pixel against about 10 m implied by the sheet size and 1:4600). Waiting would leave the plan-versus-today question unanswered.
- Evidence: geography/georeferencing/young-1927/fit.json (RMS 11.5 m on 70% of pairs; affine check 10.5 m).
- Trade-offs: Shape matching assumes the outer seawall has not moved; trimming hides where it has. It cannot place lots or streets. Tie points are derived, not independent.
- Reversibility: Fully replaceable. The plan outline feature id can be kept and its geometry replaced with a better fit, with the change logged.
