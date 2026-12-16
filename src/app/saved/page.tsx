import { Shelf } from './shelf'
export const metadata = { title: 'Saved items', robots: { index: false, follow: false } }
export default function Saved() {
  return (
    <section className="wrap collection saved">
      <p className="eyebrow">On this browser</p>
      <h1>Saved items</h1>
      <Shelf />
    </section>
  )
}
