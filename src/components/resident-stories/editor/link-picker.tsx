'use client'
// Searchable multi-select over real records: places from the directory, documented events.
// Only ids the site already has can be chosen. A place that is not listed becomes a suggestion
// for the editors, never a new place by itself.
import { useId, useMemo, useState } from 'react'
import { Plus, X } from 'lucide-react'
import type { LinkOption } from '@/resident-stories/entities'
import type { LinkRef } from '@/resident-stories/types'
import { api } from '../api'

export type PickerOption = Pick<LinkOption, 'entity_type' | 'entity_id' | 'label' | 'hint' | 'aliases'>

const norm = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const same = (a: LinkRef, b: LinkRef) => a.entity_type === b.entity_type && a.entity_id === b.entity_id

type Props = {
  label: string
  hint: string
  options: PickerOption[]
  value: LinkRef[]
  readOnly: boolean
  onChange: (next: LinkRef[]) => void
  /** Places only: lets a contributor suggest one that is missing. */
  suggest?: { storyId: string }
}

export function LinkPicker({ label, hint, options, value, readOnly, onChange, suggest }: Props) {
  const id = useId()
  const [q, setQ] = useState('')
  const [suggesting, setSuggesting] = useState(false)
  const [name, setName] = useState('')
  const [about, setAbout] = useState('')
  const [sent, setSent] = useState<string[]>([])
  const [error, setError] = useState('')
  const mine = value.filter((v) => options.some((o) => same(o, v)))
  const results = useMemo(() => {
    const words = norm(q).split(/\s+/).filter(Boolean)
    if (!words.length) return []
    return options
      .filter((o) => !mine.some((v) => same(o, v)))
      .filter((o) => {
        const hay = norm([o.label, o.hint, ...o.aliases].join(' '))
        return words.every((w) => hay.includes(w))
      })
      .slice(0, 12)
  }, [q, options, mine])

  const add = (o: PickerOption) => {
    onChange([...value, { entity_type: o.entity_type, entity_id: o.entity_id }])
    setQ('')
  }
  const remove = (r: LinkRef) => onChange(value.filter((v) => !same(v, r)))

  async function sendSuggestion(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    const r = await api<{ name: string }>('/suggested-places', 'POST', { story_id: suggest?.storyId, name, description: about })
    if (!r.ok) return setError(r.error)
    setSent((s) => [...s, r.data.name])
    setName('')
    setAbout('')
    setSuggesting(false)
  }

  return (
    <div className="rsPicker">
      <label htmlFor={id + '-q'} className="rsPickerLabel">{label}</label>
      <small className="rsHint">{hint}</small>
      {mine.length > 0 && (
        <ul className="rsChips" aria-label={label + ', chosen'}>
          {mine.map((v) => {
            const o = options.find((x) => same(x, v))!
            return (
              <li key={v.entity_type + v.entity_id}>
                {o.label}
                {!readOnly && (
                  <button type="button" aria-label={'Remove ' + o.label} onClick={() => remove(v)}>
                    <X size={15} />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {!readOnly && (
        <>
          <input
            id={id + '-q'}
            className="rsInput"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Start typing a name"
            autoComplete="off"
            aria-controls={id + '-list'}
          />
          {q.trim() && (
            <ul className="rsPickerList" id={id + '-list'} aria-label="Matches">
              {results.map((o) => (
                <li key={o.entity_type + o.entity_id}>
                  <button type="button" onClick={() => add(o)}>
                    {o.label}
                    {o.hint && <small>{o.hint}</small>}
                  </button>
                </li>
              ))}
              {!results.length && <li className="rsHint" style={{ padding: '10px 12px' }}>Nothing on the list matches.</li>}
            </ul>
          )}
        </>
      )}
      {suggest && !readOnly && (
        <>
          {sent.map((s) => (
            <p key={s} className="rsSuccess rsSmallText">Thank you. An editor will look at “{s}”.</p>
          ))}
          {!suggesting ? (
            <button type="button" className="rsLinkButton" style={{ justifySelf: 'start' }} onClick={() => (setSuggesting(true), setName(q))}>
              <Plus size={15} aria-hidden /> Suggest a place not listed
            </button>
          ) : (
            <form className="rsSuggest" onSubmit={sendSuggestion}>
              <label className="rsField">
                Name of the place
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required />
              </label>
              <label className="rsField">
                Where was it, and when? <span className="rsHint">(optional)</span>
                <textarea value={about} onChange={(e) => setAbout(e.target.value)} maxLength={1000} rows={3} placeholder="The corner store on Columbia Drive, in the 1960s" />
              </label>
              {error && <p className="rsFieldError" role="alert">{error}</p>}
              <div className="rsActions">
                <button type="submit" className="rsButton rsSmall">Send suggestion</button>
                <button type="button" className="rsQuiet rsSmall" onClick={() => setSuggesting(false)}>Cancel</button>
              </div>
              <small className="rsHint">Editors check suggestions against the record before any place is added.</small>
            </form>
          )}
        </>
      )}
    </div>
  )
}
