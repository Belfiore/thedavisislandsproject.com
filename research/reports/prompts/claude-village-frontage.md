# Prompt for Claude Code: rebuild the East Davis "today" model from the streetscape research

Paste everything below the line into Claude Code in Seb's local checkout.

---

You are working in Seb's local checkout of thedavisislandsproject.com on the branch claude/platform-pass. That branch is being merged with codex/east-davis. Codex's detailed building models (arches, balconies, door and window detail, the 238 sign, the lamp post) are the base. Do not replace them with simpler boxes. Do not push to main and do not force-push. Commit locally and stop for Seb's review.

First, if the research PR "Research: East Davis streetscape as built today (walls, signs, trees, lights, colours)" is not yet merged, fetch its branch research/village-frontage-signage and read the files from there. Read these before writing code:

- research/reports/handoff-village-frontage.md (the rules and how to place each layer)
- research/datasets/streetscape/README.md and every CSV in that folder
- research/reports/handoff-architecture.md and research/decisions/ADR-3202 (periods)

Then do this:

1. Walls. Load the City footprints, then apply village-adjacency.csv. For every pair with status "touching", close the gap so the two side walls meet on the shared lot line. Keep "real gap" pairs as they are. Keep the one "unclear" pair as is and tag it unverified. Write the snapped geometry as a build artefact; do not edit the research GeoJSON.
2. Frontage. Use village-units-frontage-survey-2026.csv for storefront widths, doors, bays, awnings and storeys. Fit them onto the Codex models where those already have detail; add detail only where the Codex model has none.
3. Signs. Add one panel per row of village-signage-2026.csv at its position, size and colours. Draw only the legible text as plain type. Where text is partial, draw only what was read or a blank panel. Never copy or trace a logo; use a neutral shape if needed.
4. Trees. Place every row of village-trees-2026.csv at its coordinates with its height and crown width. Palm rows get a palm model; broadleaf rows a live oak.
5. Lights. Place confirmed poles with their fixture style. Put the estimate-only poles behind a "show unverified" toggle.
6. Colours and materials from village-colours-materials-2026.csv, a little desaturated.
7. Street dressing from village-street-furniture-2026.csv: angled parking runs, seating and umbrellas, fences, the bike rack, bollards, posts and string lights. Skip temporary items like A-frames and golf carts unless they are toggled.
8. Confidence. Use the evidence_class on every object: full opacity for verified and corroborated, lighter or badged for interpretation, listed in a "how we know" panel for estimates, hidden for unknown. Each object opens a small card with its source ids, panorama id and image date.
9. Periods. All of this is the present-day state only. Do not show any of it in earlier periods. Street View is reference only; do not fetch it into textures.
10. Run typecheck, tests and the build. Render before and after views of both sides of the 200 block and the 300 block. Commit with a clear message and report what you changed, what you could not place and why. Do not push until Seb says so.
