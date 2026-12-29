'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'

/**
 * A box that scrolls when what is in it does not fit, such as a wide table on a narrow phone. While it scrolls, and
 * only then, the Tab key stops on it, the arrow keys scroll it, and it says what it is. Chrome lets a keyboard into
 * any box that scrolls; Safari does not, so there a table that ran off the side could be read only with a finger.
 * Where everything fits there is nothing to scroll and no stop is added.
 *
 * Name it with `labelledBy`, the id of a caption on the page, or with `label`.
 */
export function ScrollRegion({
  className,
  labelledBy,
  label,
  children,
}: {
  className?: string
  labelledBy?: string
  label?: string
  children: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const [scrolls, setScrolls] = useState(false)
  useEffect(() => {
    const el = box.current
    if (!el) return
    // A pixel of slack: a table a fraction of a pixel wider than its box is rounded up, and scrolls nowhere.
    const measure = () =>
      setScrolls(el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
    // The box changes with the window, and what is in it with its fonts and its data.
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    for (const child of el.children) watch.observe(child)
    measure()
    return () => watch.disconnect()
  }, [])
  return (
    <div
      ref={box}
      className={className}
      data-scrolls={scrolls || undefined}
      {...(scrolls
        ? { tabIndex: 0, role: 'group', 'aria-labelledby': labelledBy, 'aria-label': label }
        : {})}
    >
      {children}
    </div>
  )
}
