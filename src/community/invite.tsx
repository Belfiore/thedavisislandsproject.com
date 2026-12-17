'use client'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import type { ComponentProps } from 'react'
import { useLocalEdition } from './client'

// A link into the memory-sharing preview. Away from the local edition it draws nothing, or with
// `plain` only its words, so no public page links to a page that is not there.
export function Invite({
  plain = false,
  className,
  title,
  children,
  ...link
}: ComponentProps<typeof Link> & { plain?: boolean }) {
  if (useLocalEdition())
    return (
      <Link className={className} title={title} {...link}>
        {children}
      </Link>
    )
  return plain ? (
    <span className={className} title={title}>
      {children}
    </span>
  ) : null
}
// These two take nothing from the page that draws them, so a built page carries no trace of them.
export const FooterInvite = () => <Invite href="/community">Share a memory</Invite>
const Section = dynamic(() => import('./invitation').then((m) => m.Invitation), { ssr: false })
export function HomeInvitation() {
  return useLocalEdition() ? <Section /> : null
}
