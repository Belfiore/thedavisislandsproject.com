'use client'
import { useState } from 'react'
import { findPlaces, mapUrl } from '@/content/records'
import { MapPin, Search, Compass, ArrowUpRight } from 'lucide-react'
import Link from 'next/link'
export function Directory() {
  const [value, set] = useState('')
  const list = findPlaces(value)
  return (
    <div className="directory">
      <label>
        <Search size={22} />
        <input
          type="search"
          aria-label="Find a place or address"
          placeholder="Find a place or address"
          value={value}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <div aria-live="polite">
        {list.map((p) => (
          <div className="entry" key={p.id}>
            <Link href={'/places/' + p.slug}>
              <MapPin />
              <span>
                {p.name}
                <ArrowUpRight size={20} />
                <small>{p.address}</small>
              </span>
            </Link>
            <Link className="secondary" href={mapUrl(p)}>
              <Compass size={19} />
              Map
            </Link>
          </div>
        ))}
        {!list.length && (
          <p>This address isn’t in the collection yet. Try “pool” or “East Davis”.</p>
        )}
      </div>
    </div>
  )
}
