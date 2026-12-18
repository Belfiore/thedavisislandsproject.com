'use client'
import { useId, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { money, searchParcels } from '@/content/property-values'
import { useValues } from './provider'

/** Address lookup over every published parcel (WAI-ARIA 1.2 combobox with a listbox). */
export function AddressSearch() {
  const { parcels, open } = useValues()
  const [term, setTerm] = useState('')
  const [active, setActive] = useState(0)
  const [expanded, setExpanded] = useState(false)
  const id = useId()
  const results = useMemo(() => (parcels ? searchParcels(parcels, term) : []), [parcels, term])
  const show = expanded && term.trim().length > 0
  const pick = (folio: string, address?: string) => {
    open(folio, { reveal: true })
    setTerm(address ?? '')
    setExpanded(false)
  }
  return (
    <div className="valuesSearch">
      <label htmlFor={id + 'input'} className="valuesSearchLabel">
        Look up any address on the island
      </label>
      <div className="valuesSearchBox">
        <Search size={20} aria-hidden="true" />
        <input
          id={id + 'input'}
          role="combobox"
          type="search"
          autoComplete="off"
          spellCheck={false}
          aria-expanded={show && results.length > 0}
          aria-controls={id + 'list'}
          aria-autocomplete="list"
          aria-activedescendant={show && results[active] ? id + 'o' + active : undefined}
          placeholder={parcels ? 'Try 36 Columbia Dr' : 'Loading 2,101 addresses…'}
          value={term}
          onChange={(e) => {
            setTerm(e.target.value)
            setActive(0)
            setExpanded(true)
          }}
          onFocus={() => setExpanded(true)}
          onBlur={() => setTimeout(() => setExpanded(false), 120)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setExpanded(true)
              setActive((a) => Math.min(a + 1, results.length - 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((a) => Math.max(a - 1, 0))
            } else if (e.key === 'Enter' && show && results[active]) {
              e.preventDefault()
              pick(results[active].folio, results[active].address)
            } else if (e.key === 'Escape') {
              if (show) setExpanded(false)
              else setTerm('')
            }
          }}
        />
      </div>
      <ul id={id + 'list'} role="listbox" aria-label="Matching addresses" className="valuesSearchList" hidden={!show || !results.length}>
        {results.map((p, i) => (
          <li
            key={p.folio}
            id={id + 'o' + i}
            role="option"
            aria-selected={i === active}
            onMouseEnter={() => setActive(i)}
            onMouseDown={(e) => {
              e.preventDefault()
              pick(p.folio, p.address)
            }}
          >
            <span>{p.address}</span>
            <small>
              {p.use} · {money(p.value)}
            </small>
          </li>
        ))}
      </ul>
      <p className="valuesSearchEmpty" role="status">
        {show && parcels && !results.length ? `No address on the island matches “${term.trim()}”.` : ''}
      </p>
    </div>
  )
}
