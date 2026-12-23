'use client'

export type PhoneSheet = 'places' | 'time' | 'layers'

const sheets: { id: PhoneSheet; label: string }[] = [
  { id: 'places', label: 'Places' },
  { id: 'time', label: 'Time' },
  { id: 'layers', label: 'Layers' },
]

/** The closed-map bar on a phone: Places, Time and Layers, each opening a sheet of at most half the screen. */
export function PhoneBar({
  sheet,
  onSheet,
  yearLabel,
}: {
  sheet: PhoneSheet | null
  onSheet: (sheet: PhoneSheet | null) => void
  yearLabel: string
}) {
  return (
    <nav className="phoneBar" aria-label="Map sheets">
      {sheets.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-pressed={sheet === id}
          aria-expanded={sheet === id}
          onClick={() => onSheet(sheet === id ? null : id)}
        >
          {label}
          {id === 'time' && <small>{yearLabel}</small>}
        </button>
      ))}
    </nav>
  )
}
