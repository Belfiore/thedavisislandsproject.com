# Design review

A second pass over the finished pages, on a production build, at 320, 390, 768, 1024, 1440 and 1920 pixels wide: the homepage, the Stories overview, Island Stories, Resident Stories, both branding pages, the header's Stories group (desktop and phone), the footer and the 404 page. Photographs from archive.org, Digital Commonwealth and USF's Digital Commons cannot be fetched from the test machine, so some cards show the site's own "Preview unavailable" panel in the screenshots. That is the test network, not the layout.

## Found and fixed

| Where | What was wrong | Fix |
| --- | --- | --- |
| `/about/branding`, phones up to about 360 px | The device icon list was two columns of `1fr`, whose minimum is the width of the download buttons, so the page was 46 px wider than a 320 px screen. | Columns are `minmax(0, 1fr)`, and below 420 px the icons and sharing images go one to a row. A test now checks the page width at 320, 768, 1024 and 1920. |
| Homepage section headings, phones up to 420 px | "See all 24" broke onto three lines and "All Island Stories" onto two, squeezed beside the heading. | Below 420 px the link sits under the heading on one line, and the rule between them is dropped. A test checks the Island Stories link stays on one line at every width. |
| Tests | Two locators written before the footer existed matched the new footer links as well. | Scoped to the page body. |
| Homepage, Iconic Places cards (from `main`) | Photo credits at 10.5 px were #6c7a74 on ivory, 4.05:1, under the 4.5:1 small text needs. | `var(--muted)`, 6.54:1. |
| Homepage, "See all 24" (from `main`) | Its accessible name, "All 24 landmarks on the 3D map", did not contain the words on screen (WCAG 2.5.3, label in name). | "See all 24 landmarks on the 3D map". |
| `/branding`, archive filter counts (from `main`) | The count in each filter pill was ink at 62% opacity, 3.6:1. | 78%: 5.5:1 on the pale pill, 7:1 on the pressed one. |

## Automated scan

axe-core 4 (WCAG 2.0, 2.1 and 2.2 A and AA rules), run from outside the project so nothing was added to it, on a production build at 1440 and 390: `/`, `/stories`, `/stories/island`, `/stories/residents`, `/branding`, `/about/branding`, `/about` and the 404 page, plus the open Stories menu at 1440 and the open phone menu at 390.

- **No violations** on `/stories`, `/stories/island`, `/stories/residents`, the 404 page, the open Stories menu or the phone menu.
- **Fixed** (above): the three contrast and naming problems on the homepage and `/branding`, all from `main`.
- **Left, from `main`:** the hero's Coliseum pin has an accessible name that does not include its visible label. The brief keeps the hero as it is, so it is listed here for a later change.
- **Left, from `main`, and only when a picture fails to load:** on `/branding`, `/about/branding` and `/about`, a link whose photograph could not be fetched shows the fallback plate's words ("Preview unavailable…") inside a link named "Open …", which axe reports as a label mismatch. Here that happens because this machine cannot reach the image hosts; on the live site the pictures load and the link holds only the image. It would still happen to a visitor whose network blocks those hosts.

## Checked and left as they are

- **Contrast.** Every colour pair this branch adds passes WCAG AA for text: footer text on green 8.15:1, footer headings 6.86:1, muted text on ivory 6.54:1, the collection switch 9.12:1, the current row in the Stories menu 8.56:1. The orange focus ring is 3.54:1 on ivory; on the green footer the site already switches it to ivory (9.35:1).
- **Focus.** Each homepage card shows one outline around the whole card when its link has focus. The Stories button, its three links, the collection switch and the footer links all show the site's focus ring.
- **Layout shift.** Under 0.02 on the homepage, both branding pages and Resident Stories, and under 0.07 on every page measured. The Stories button is the same width before and after scripts load (69.1 px), so it does not move the header. The small header shift on some pages comes from the account area on `main`, which takes space until the site learns that accounts are switched off, then disappears. It was there before this branch and is outside this brief. The 0.06 on Island Stories comes from the series card's photograph, also unchanged.
- **Console.** No hydration warnings or script errors on any of the pages above. Each page logs one 404 for `/api/community?scope=status`. That is the hosted site's check for the local edition, as on `main`.
- **The collection switch on a 320 px phone** stacks its two choices under "Stories ›". It stays readable and each choice is a full-width target, so it was left.
- **Header labels between 1181 and 1320 px** drop to 14 px so all eleven items fit. At 1180 and below the phone menu takes over.
