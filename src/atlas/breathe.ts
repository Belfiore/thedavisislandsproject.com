// Ends the current task, so that a press, a key or a frame that is waiting is dealt with before the
// work goes on. The atlas is made of pieces that each take a tenth of a second and more, and made in
// one run they held every click on the page for as long as all of them together.
export function breathe(): Promise<void> {
  const { scheduler } = globalThis as { scheduler?: { yield?: () => Promise<void> } }
  // `scheduler.yield` takes its turn again ahead of other waiting tasks. Without it, a timer does.
  if (scheduler?.yield) return scheduler.yield()
  return new Promise((done) => setTimeout(done))
}
