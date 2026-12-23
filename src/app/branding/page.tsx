import Link from 'next/link'
import { Suspense } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { exhibit, garageSign, item, record, roofSign } from '@/content/branding'
import { Archive } from '@/components/branding/archive'
import { ExhibitProvider, ItemLink, Viewer } from '@/components/branding/exhibit'
import { Piece } from '@/components/branding/piece'
import { MovedIdentityLinks } from '@/components/branding/moved'
import { BrochurePages } from '@/components/archive-more'
import './branding.css'

export const metadata = {
  title: 'Historical branding: Selling the Dream, 1924 to the 1940s',
  description:
    'How D. P. Davis Properties sold Davis Islands in Suniland advertisements, signs and sales photographs, and how postcards pictured the islands into the 1940s. Every item links to the library or archive that holds it.',
  alternates: { canonical: '/branding' },
}

/** A line of copy, quoted exactly, that opens the advertisement it was printed on. */
function Quote({ id, text }: { id: string; text: string }) {
  const it = item(id)
  return (
    <blockquote className="copyLine">
      <p className="copyText">“{text}”</p>
      <p className="copyCite">
        <ItemLink id={id} sequence={exhibit.ads} className="textlink">
          {it.date_label}
        </ItemLink>
      </p>
    </blockquote>
  )
}

/** The wordmark's structure, set in the site's own type. A diagram, not a facsimile. */
function Wordmark({ boxed }: { boxed?: boolean }) {
  return (
    <span className={'wordmark' + (boxed ? ' boxed' : '')} aria-hidden>
      <span className="wordmarkName">Davis Islands</span>
      <span className="wordmarkLine">
        <span>Tampa</span>
        <span>in the Bay</span>
      </span>
    </span>
  )
}

const adNotes: Record<string, string> = {
  'ast-9746': 'All type. No wordmark yet.',
  'ast-9747': 'Wordmark appears, under a wading-bird emblem.',
  'ast-9748': 'Wordmark in an ornamental cartouche.',
  'ast-9749': 'Boxed wordmark; round seal at lower right.',
  'ast-9750': 'Boxed wordmark; one huge display word.',
}

export default function BrandingPage() {
  const [ad, card] = exhibit.hero.map(item)
  const dredge = item(exhibit.dredge)
  const sign = [roofSign.day, roofSign.dusk]
  const street = [...exhibit.street.filter((id) => !sign.includes(id as (typeof sign)[number])), garageSign]
  const story = [exhibit.dredge, ...sign, ...street, exhibit.rendering, ...exhibit.linen]
  return (
    <ExhibitProvider>
      <MovedIdentityLinks />
      <article className="brandingPage">
        <header className="brandHero" id="selling-the-dream">
          <div className="brandHeroText">
            <h1>
              <span className="eyebrow brandKicker">
                Historical branding, 1924 to the 1940s<span className="brandKickerSep">: </span>
              </span>
              Selling <i>the Dream</i>
            </h1>
            <p className="brandLede">
              In 1924 D. P. Davis Properties began pumping islands up from the floor of Hillsborough Bay and selling
              them, before the fill had settled, as a Mediterranean resort “in the bay”. Here are the advertisements,
              signs, sales photographs and postcards that sold the islands and pictured them into the 1940s, each linked
              to the library or archive that holds it.
            </p>
            <nav className="brandHeroLinks" aria-label="On this page">
              <a className="textlink" href="#brand-system">
                The 1924–1925 brand system
              </a>
              <a className="textlink" href="#dredge-to-postcard">
                From dredge to postcard
              </a>
              <a className="textlink" href="#archive">
                All {record.counts.total} pieces
              </a>
            </nav>
            <p className="brandAcross">
              The Davis Islands Project’s own logo, colours and downloads are on{' '}
              <Link href="/about/branding">The Project’s Visual Identity</Link>.
            </p>
          </div>
          <div className="diptych">
            <Piece id={ad.id} caption="Suniland magazine" eager className="diptychAd" />
            <Piece id={card.id} caption="Tichnor linen postcard" eager className="diptychCard" />
          </div>
        </header>

        <section className="chapter" id="brand-system" aria-labelledby="systemTitle">
          <header className="chapterHead">
            <p className="chapterNumber">Chapter one</p>
            <h2 id="systemTitle">The 1924–1925 brand system</h2>
            <p>
              Five full pages in <i>Suniland</i>, the Florida magazine, from October 1924 to March
              1925. Read in order, they show a developer finding a house style: the first is all
              words; by November the name has become a wordmark; by February it sits in a box with a
              seal.
            </p>
          </header>

          <ol
            className="adRun"
            aria-label="Five Suniland advertisements, October 1924 to March 1925"
          >
            {exhibit.ads.map((id) => (
              <li key={id}>
                <Piece id={id} sequence={exhibit.ads} caption={item(id).date_label} />
                <p className="adNote">{adNotes[id]}</p>
              </li>
            ))}
          </ol>

          <div className="anatomy">
            <div className="anatomyItem">
              <p className="anatomyLabel">The wordmark</p>
              <div className="wordmarks">
                <figure>
                  <Wordmark />
                  <figcaption>November and December 1924</figcaption>
                </figure>
                <figure>
                  <Wordmark boxed />
                  <figcaption>February and March 1925</figcaption>
                </figure>
              </div>
              <p>
                “DAVIS ISLANDS” in heavy stylised capitals, with “TAMPA” and “IN THE BAY” set small
                beneath. In 1925 a thin rule boxes it in. Drawn here in the site’s type to show its
                structure; open the ads for the real lettering.
              </p>
            </div>
            <div className="anatomyItem">
              <p className="anatomyLabel">The emblem</p>
              <p>
                November 1924 crowns the wordmark with a round emblem: a wading bird, perhaps an
                egret or a heron, standing in reeds.{' '}
                <ItemLink id={exhibit.emblem} sequence={exhibit.ads} className="textlink">
                  See it on the page
                </ItemLink>
                .
              </p>
              <p className="interpretation">
                The bird is identified by eye from the scan: an interpretation.
              </p>
            </div>
            <div className="anatomyItem">
              <p className="anatomyLabel">The seal</p>
              <p>
                February 1925 adds a small round seal at lower right, its letters intertwined. They
                appear to read DPD, for D. P. Davis.{' '}
                <ItemLink id={exhibit.seal} sequence={exhibit.ads} className="textlink">
                  See it on the page
                </ItemLink>
                .
              </p>
              <p className="interpretation">
                The reading of the monogram is an interpretation from the scan.
              </p>
            </div>
          </div>

          <div className="copyWall" aria-label="The copy, quoted exactly">
            {exhibit.quotes.map((q) => (
              <Quote key={q.text} id={q.id} text={q.text} />
            ))}
          </div>
        </section>

        <section className="chapter" id="dredge-to-postcard" aria-labelledby="dredgeTitle">
          <header className="chapterHead">
            <p className="chapterNumber">Chapter two</p>
            <h2 id="dredgeTitle">From dredge to postcard</h2>
            <p>
              The sale began before the land existed, so the brand had to live in the street as well
              as on the page. Then the islands were built, and the promise became a picture you
              could mail home.
            </p>
          </header>

          <div className="movement dredgeMovement">
            <Piece
              id={dredge.id}
              sequence={story}
              caption="Davis Islands Development, Curteich"
              className="wide"
            />
            <div className="movementText">
              <h3>Pumped up from the bottom of the bay</h3>
              <p>
                A Curteich card, catalogued in 1924, tells the whole sales story in four panels, and
                in its own capitals:
              </p>
              <ol className="panels">
                {exhibit.panels.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ol>
              <p className="printedCaption">“{exhibit.dredge_caption} …”</p>
            </div>
          </div>

          <div className="movement signMovement">
            <div className="movementText narrow">
              <h3>The name on the roof</h3>
              <p>
                The sales office of D. P. Davis Properties, at 502 South Franklin Street on the corner of Madison
                Street, carried the name on its roof in open-frame letters: DAVIS above ISLANDS. The Burgert Brothers
                photographed it by day on January 14, 1925, and from above at dusk the next day, with the sign lit.
              </p>
            </div>
            <div className="signPair">
              <Piece id={roofSign.day} sequence={story} className="signDay" />
              <Piece id={roofSign.dusk} sequence={story} className="signDusk" />
            </div>
          </div>

          <div className="movement">
            <div className="movementText narrow">
              <h3>The brand in the street</h3>
              <p>
                Buses to tour prospective buyers. A fountain lit at night at the entrance of the Hillsborough River.
                Models, a dog and an open car posed outside the Coliseum for an advertising photograph. And on the
                islands, by March 1927, a corner sign on the Davis Islands Garage at 6 Columbia Drive.
              </p>
            </div>
            <div className="streetGrid">
              {street.map((id) => (
                <Piece key={id} id={id} sequence={story} />
              ))}
            </div>
          </div>

          <div className="movement linenMovement">
            <div className="movementText narrow">
              <h3>The promise, then the postcard</h3>
              <p>
                First a drawing of what might be built: a “magnificent bathing pool and casino”,
                arcades and a tower on a long axis of water. It shows a design, not proof that it
                was built as drawn. Later the Tichnor linen cards of the 1930s and 1940s sold a
                settled resort in saturated colour: Davis Boulevard under blue sky, the Tampa
                skyline across the water.
              </p>
            </div>
            <div className="linenGrid">
              <Piece
                id={exhibit.rendering}
                sequence={story}
                caption="Bathing pool and casino, a rendering"
              />
              {exhibit.linen.map((id) => (
                <Piece key={id} id={id} sequence={story} />
              ))}
            </div>
          </div>
        </section>

        <section className="chapter archive" id="archive" aria-labelledby="archiveTitle">
          <header className="chapterHead">
            <p className="chapterNumber">The complete archive</p>
            <h2 id="archiveTitle">Every piece, {record.counts.total} in all</h2>
            <p>
              Advertisements, postcards, street photographs, maps and a brochure. Open any one for
              its printed words, design notes, credit and the library record.
            </p>
          </header>
          <Archive />
          <BrochurePages />
        </section>

        <div className="colophon">
          <p>
            Nothing here is copied. Each picture loads from the library or archive that holds it,
            with its credit: the University of South Florida, the Tampa-Hillsborough County Public
            Library, the Boston Public Library and the Internet Archive. {record.counts.link_only}{' '}
            items whose rights are undetermined, unstated or reserved are shown by link only.
            Printed words are quoted only where research read them on the item. The slogans “Dream
            Islands Come True” and “Tampa’s Own Venice” were not found on any item examined, so they
            are not quoted here.
          </p>
          <Link className="textlink" href="/sources">
            The project’s source register <ArrowUpRight size={15} aria-hidden />
          </Link>
        </div>
      </article>
      <Suspense fallback={null}>
        <Viewer />
      </Suspense>
    </ExhibitProvider>
  )
}
