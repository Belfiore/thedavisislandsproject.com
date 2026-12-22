# Sunset light and night trees

Branch `cursor/atlas-sunset-night-trees-33dd`, from `main` at `45e28bb`. Not merged and not deployed.

Two pictures the time-of-day work left weak, both on the 3D map:

- The computed sunset (the Sunset quick time) was flat and brown. With the sun on the horizon the rig let almost no direct light through, the water took the storm replay's mauve horizon, and the whole island went a muddy grey-brown.
- After dark, oak leaf cards showed a pale speckled outline. The cut-out edges caught the night sky and stood out against the dark heart of each crown.

This is a lighting and tree-drawing fix. Vehicle, boat and people sizes are unchanged. The cruise ship, tug and police boat are unchanged. The phone time panel and `/timeline` are untouched.

## What changed

- **Sunset keeps a warm sun, a shadow, and the atlas's own colours.** Direct light now holds through the computed sunset and is gone by four degrees down. Day colours, haze and water stay with the atlas through sunset instead of falling to the storm horizon's brown. Midday, with the sun 24 degrees up or more, is still exactly the fixed-sun light. Night is still night.
- **Night oaks use the plain crowns.** After dark the leaf cards are not drawn; the same oaks the map already uses from farther away stand in, with no cut-out edges to speckle. Daylight close-ups still draw the leaf cards. Through dusk the leaf shader tightens the cut and settles the crown, at no extra draw call.

## Pictures

Taken on this machine with Chrome and SwiftShader, production build, full level (`atlaslevel=0`), reduced motion. Wednesday, 16 December 2026: sunset at 5:37 PM Tampa time (the Sunset quick pick), night at 9:00 PM. Desktop 1440 by 900, phone 390 by 844.

| View | Before | After |
| --- | --- | --- |
| Sunset, whole island, desktop | [before](before-sunset-overview-desktop.jpg) | [after](after-sunset-overview-desktop.jpg) |
| Sunset, whole island, phone | [before](before-sunset-overview-phone.jpg) | [after](after-sunset-overview-phone.jpg) |
| Sunset, Village, desktop | [before](before-sunset-village-desktop.jpg) | [after](after-sunset-village-desktop.jpg) |
| Sunset, Village, phone | [before](before-sunset-village-phone.jpg) | [after](after-sunset-village-phone.jpg) |
| Sunset, residential street, desktop | [before](before-sunset-residential-desktop.jpg) | [after](after-sunset-residential-desktop.jpg) |
| Sunset, residential street, phone | [before](before-sunset-residential-phone.jpg) | [after](after-sunset-residential-phone.jpg) |
| Night, whole island, desktop | [before](before-night-overview-desktop.jpg) | [after](after-night-overview-desktop.jpg) |
| Night, whole island, phone | [before](before-night-overview-phone.jpg) | [after](after-night-overview-phone.jpg) |
| Night, Village, desktop | [before](before-night-village-desktop.jpg) | [after](after-night-village-desktop.jpg) |
| Night, Village, phone | [before](before-night-village-phone.jpg) | [after](after-night-village-phone.jpg) |
| Night, residential street, desktop | [before](before-night-residential-desktop.jpg) | [after](after-night-residential-desktop.jpg) |
| Night, residential street, phone | [before](before-night-residential-phone.jpg) | [after](after-night-residential-phone.jpg) |
| Night trees, close, desktop | [before](before-night-trees-close-desktop.jpg) | [after](after-night-trees-close-desktop.jpg) |
| Night trees, close, phone | [before](before-night-trees-close-phone.jpg) | [after](after-night-trees-close-phone.jpg) |

The sunset after pictures keep teal water and readable land and roofs. The night close-ups show solid crowns with no pale speckled rim.

## Cost

No new pass, mesh or texture. Sunset now casts shadows again, as a low sun should; that is the same shadow pass the map already draws by day, and night still skips it. Night close-ups draw fewer tree triangles, because the plain crowns stand in for the leaf cards.

## Checks

Run on this branch, software rendering where the browser is used.

- `npm run typecheck`: clean
- `npm test`: 508 of 508
- `npm run build`: succeeds
- `npm run test:e2e` (`CHROME_CHANNEL=chrome SOFTWARE_GL=1`): **228 of 231.** The kept-picture light test, the day clock, map life and the East Davis walk all passed. The three failures are in `village-view.spec.ts`: they look for top-level Main links named Explore and The Village, which the header now keeps inside the Explore group. This branch does not change the header or those tests.
