import type { Page } from '@playwright/test'

/**
 * Taps one of the header's buttons once, as the page becomes interactive: straight after React's
 * first commit, when the buttons answer, and before the effects that follow it. React names that
 * moment only to its developer tools, so this stands in for them. If it ever stops being named,
 * nothing is tapped and the tests that use it fail.
 *
 * Library pictures are left loading, as on a slow connection. One that has already failed makes
 * React run the effects within the commit, and then no tap can come before them.
 */
export async function tapAsInteractive(page: Page, button: string) {
  await page.route(/digitalcollections\.hcplc\.org|wikimedia\.org|digitalcommons\.usf\.edu|archive\.org/, () => {})
  await page.addInitScript((button) => {
    let tapped = false
    const tap = () => document.querySelector<HTMLElement>(button)!.click()
    Object.assign(window, {
      __REACT_DEVTOOLS_GLOBAL_HOOK__: {
        supportsFiber: true,
        inject: () => 1,
        onCommitFiberUnmount() {},
        onCommitFiberRoot() {
          if (tapped) return
          tapped = true
          queueMicrotask(tap)
        },
      },
    })
  }, button)
}
