'use client'
import { useEffect, useState } from 'react'

/** The site's phone layout: the same 740 px breakpoint the atlas CSS already uses. */
export const phoneQuery = '(max-width: 740px)'

export function usePhone() {
  const [phone, setPhone] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia(phoneQuery)
    const sync = () => setPhone(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])
  return phone
}
