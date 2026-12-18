'use client'
// Shared state for /values: the compiled parcel records and outlines (fetched once from
// /data/property/), the open dossier and the street picked in the leaderboard. Server-rendered
// sections sit inside it as children, so the hero search, the map, the dossier and the
// leaderboard all work on one selection. The address keeps the open parcel (?parcel=<folio>).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { Parcel, SaleRow, Shapes } from '@/content/property-values'

type Store = {
  parcels: Parcel[] | null
  byFolio: Map<string, Parcel>
  shapes: Shapes | null
  failed: boolean
  sales: Record<string, SaleRow[]> | null
  loadSales: () => void
  selected: Parcel | null
  open: (folio: string, options?: { reveal?: boolean }) => void
  close: () => void
  street: string | null
  showStreet: (street: string | null) => void
  /** Bumped each time something asks the map to come into view. */
  reveal: number
}
const Context = createContext<Store | null>(null)
export const useValues = () => {
  const store = useContext(Context)
  if (!store) throw new Error('useValues outside ValuesProvider')
  return store
}

const base = '/data/property/'
async function get<T>(name: string): Promise<T> {
  const response = await fetch(base + name)
  if (!response.ok) throw new Error(name + ' ' + response.status)
  return response.json() as Promise<T>
}

export function ValuesProvider({ children }: { children: React.ReactNode }) {
  const [parcels, setParcels] = useState<Parcel[] | null>(null)
  const [shapes, setShapes] = useState<Shapes | null>(null)
  const [sales, setSales] = useState<Record<string, SaleRow[]> | null>(null)
  const [failed, setFailed] = useState(false)
  const [folio, setFolio] = useState<string | null>(null)
  const [street, setStreet] = useState<string | null>(null)
  const [reveal, setReveal] = useState(0)
  const salesRequested = useRef(false)

  useEffect(() => {
    get<{ parcels: Parcel[] }>('parcels.json')
      .then((d) => setParcels(d.parcels))
      .catch(() => setFailed(true))
    get<Shapes>('shapes.json')
      .then(setShapes)
      .catch(() => setFailed(true))
    const fromUrl = new URLSearchParams(window.location.search).get('parcel')
    if (fromUrl && /^\d{10}$/.test(fromUrl)) setFolio(fromUrl)
  }, [])

  const loadSales = useCallback(() => {
    if (salesRequested.current) return
    salesRequested.current = true
    get<{ sales: Record<string, SaleRow[]> }>('sales-by-folio.json')
      .then((d) => setSales(d.sales))
      .catch(() => {
        salesRequested.current = false
        setSales({})
      })
  }, [])

  const byFolio = useMemo(() => new Map((parcels ?? []).map((p) => [p.folio, p])), [parcels])
  const selected = (folio && byFolio.get(folio)) || null
  useEffect(() => {
    if (selected) loadSales()
  }, [selected, loadSales])

  const writeUrl = (value: string | null) => {
    const url = new URL(window.location.href)
    if (value) url.searchParams.set('parcel', value)
    else url.searchParams.delete('parcel')
    window.history.replaceState(window.history.state, '', url)
  }
  const open = useCallback((next: string, options: { reveal?: boolean } = {}) => {
    setFolio(next)
    writeUrl(next)
    if (options.reveal) setReveal((n) => n + 1)
  }, [])
  const close = useCallback(() => {
    setFolio(null)
    writeUrl(null)
  }, [])
  const showStreet = useCallback((next: string | null) => {
    setStreet(next)
    if (next) setReveal((n) => n + 1)
  }, [])

  const store: Store = {
    parcels,
    byFolio,
    shapes,
    failed,
    sales,
    loadSales,
    selected,
    open,
    close,
    street,
    showStreet,
    reveal,
  }
  return <Context.Provider value={store}>{children}</Context.Provider>
}
