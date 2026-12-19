'use client'
// "When did this happen?" Nobody is made to give an exact day. Each choice becomes an interval
// with its precision stored separately (dates.ts).
import { useId } from 'react'
import type { DateInput } from '@/resident-stories/dates'
import type { DatePrecision } from '@/resident-stories/types'

const CHOICES: [DatePrecision, string][] = [
  ['unknown', 'Not sure'],
  ['decade', 'A decade'],
  ['approximate', 'About a year'],
  ['year', 'A year'],
  ['range', 'Over some years'],
  ['exact', 'A day'],
]
const DECADES = Array.from({ length: 12 }, (_, i) => 1910 + i * 10)

type Props = { value: DateInput; label: string; error?: string; readOnly: boolean; onChange: (v: DateInput) => void }

export function DateField({ value, label, error, readOnly, onChange }: Props) {
  const id = useId()
  const set = (p: Partial<DateInput>) => onChange({ ...value, ...p })
  const yearInput = (key: 'year' | 'from' | 'to', text: string) => (
    <label className="rsField" style={{ flex: '1 1 110px' }}>
      {text}
      <input
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={4}
        value={value[key] ?? ''}
        readOnly={readOnly}
        aria-invalid={error ? true : undefined}
        onChange={(e) => set({ [key]: e.target.value.replace(/\D/g, '') })}
        placeholder="1965"
      />
    </label>
  )
  return (
    <fieldset className="rsChoices rsDateField" aria-describedby={id + '-label'} disabled={readOnly}>
      <legend>When did this happen?</legend>
      <div className="rsChoiceRow">
        {CHOICES.map(([p, text]) => (
          <label key={p}>
            <input type="radio" name={id} checked={value.precision === p} onChange={() => onChange({ precision: p })} />
            {text}
          </label>
        ))}
      </div>
      {value.precision === 'decade' && (
        <label className="rsField">
          Which decade?
          <select value={value.decade ?? ''} onChange={(e) => set({ decade: e.target.value })}>
            <option value="">Choose a decade</option>
            {DECADES.map((d) => (
              <option key={d} value={d}>The {d}s</option>
            ))}
          </select>
        </label>
      )}
      {(value.precision === 'year' || value.precision === 'approximate') && <div className="rsRow">{yearInput('year', 'Which year?')}</div>}
      {value.precision === 'range' && (
        <div className="rsRow">
          {yearInput('from', 'From the year')}
          {yearInput('to', 'To the year')}
        </div>
      )}
      {value.precision === 'exact' && (
        <label className="rsField">
          Which day?
          <input type="date" value={value.exact ?? ''} min="1850-01-01" max={new Date().toISOString().slice(0, 10)} onChange={(e) => set({ exact: e.target.value })} aria-invalid={error ? true : undefined} />
        </label>
      )}
      <small className="rsHint" id={id + '-label'} aria-live="polite">
        {error ? <span className="rsFieldError">{error}</span> : <>Readers will see: <strong>{label}</strong></>}
      </small>
    </fieldset>
  )
}
