'use client'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Photo } from '@/components/archive'

// The home page's invitation to share a memory. Loaded only by the local edition (see invite.tsx).
export function Invitation() {
  return (
    <section className="memoryInvitation">
      <Photo id={7768} compact />
      <div>
        <p className="eyebrow">From the community</p>
        <h2>What do you remember?</h2>
        <p>
          A swim on Columbia Drive. A familiar storefront on East Davis. Help tell the history of a
          place you know.
        </p>
        <div className="actions">
          <Link className="primary" href="/community">
            Share a memory <ArrowRight size={18} />
          </Link>
          <Link className="secondary" href="/archive">
            Photo archive <ArrowRight size={17} />
          </Link>
        </div>
      </div>
    </section>
  )
}
