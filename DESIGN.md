# Design and interaction

Use the clear hierarchy of a printed atlas with controls that stay readable over a changing view. The palm mark and painted cover introduce the islands. The mapped model and photographs carry the evidence.

- Use Newsreader for headlines and long narrative text, DM Sans for navigation, controls, dates and captions. Both ship locally. Use italics sparingly. Keep prose near 680 px wide.
- Use CSS variables in `src/app/globals.css`. Warm ivory grounds the page, deep teal is the primary ink, and terracotta calls out dates and focus. Map controls use the same paper and ink. Keep the archival originals unchanged and the credit next to every instance.
- Keep a single primary action for each place. Use direct links from stories into the correct time and place. Keep an accessible list alongside the map and label approximations. Avoid clutter when zoomed out.
- On phones, let the Explore map fill the screen under a slim header. Open Places, Time and Layers from a bottom bar into a sheet that starts closed and covers at most about half the screen. Keep one year slider, in the Time sheet, with the time of day. Show a visible back or close action. Ensure labels, controls and timeline are reachable by keyboard. Respect reduced motion in CSS and in camera interpolation.
- Review desktop, tablet and phone screenshots after layout changes. Test search, long titles, rotation, selection, back navigation, empty results, data failure and the non-WebGL path. Physical touch, screen reader and contrast audits are still needed before launch.
