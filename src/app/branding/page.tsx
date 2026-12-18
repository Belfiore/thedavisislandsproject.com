import Link from 'next/link'
import { Suspense } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { exhibit, item, record } from '@/content/branding'
import { Archive } from '@/components/branding/archive'
import { Artwork, ExhibitProvider, ItemLink, Viewer } from '@/components/branding/exhibit'
import { Configurations, DeviceIcons, Downloads, IdentityHero, Palette, Usage } from '@/components/branding/identity'
import { brandHref } from '@/content/brand-identity'
import './branding.css'

export const metadata = {
  title: 'Branding: the project’s identity, and Selling the Dream, 1924 to the 1940s',
  description:
    'The Davis Islands Project’s identity, its logos, colours, icons and downloads, and the exhibition it comes from: how D. P. Davis Properties sold islands pumped up from Hillsborough Bay, in Suniland advertisements, signs and postcards. Every historical item links to the library that holds it.',
  alternates: { canonical: '/branding' },
}

/** One framed piece that opens the lightbox. The caption is a short title and a date, nothing more. */
function Piece({
  id,
  sequence,
  caption,
  eager = false,
  className = '',
}: {
  id: string
  sequence?: string[]
  caption?: string
  eager?: boolean
  className?: string
}) {
  const it = item(id)
  return (
    <figure className={'piece ' + className}>
      <ItemLink id={id} sequence={sequence} className="pieceLink" label={'Open ' + it.title}>
        <span className="mat">
          <Artwork item={it} eager={eager} />
        </span>
      </ItemLink>
      <figcaption>
        <span className="pieceTitle">{caption ?? it.short_title}</span>
        <span className="pieceDate">{it.date_label}</span>
      </figcaption>
    </figure>
  )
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

/** Marks a part of the page as the project's modern identity or as historical source material. */
function Kind({ modern }: { modern?: boolean }) {
  return <span className={'idKind ' + (modern ? 'modern' : 'historical')}>{modern ? 'Modern identity' : 'Historical sources'}</span>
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
  const story = [exhibit.dredge, ...exhibit.street, exhibit.rendering, ...exhibit.linen]
  return (
    <ExhibitProvider>
      <article className="brandingPage">
        <header className="idHero">
          <div className="idHeroText">
            <p className="eyebrow">The Davis Islands Project · Identity and archive</p>
            <h1>Branding</h1>
            <p className="brandLede">
              The project’s identity sets the outline of Davis Islands beside lettering reconstructed from D. P. Davis
              Properties’ advertising of 1924 and 1925. The logos, colours and icons are below, ready to download.
              Further down, <i>Selling the Dream</i> shows the original advertisements, signs and postcards.
            </p>
            <nav className="brandHeroLinks" aria-label="On this page">
              <a className="textlink" href="#logos">Logos</a>
              <a className="textlink" href="#colour">Colour</a>
              <a className="textlink" href="#icons">Icons</a>
              <a className="textlink" href="#usage">Usage</a>
              <a className="textlink" href="#downloads">Downloads</a>
              <a className="textlink" href="#origins">Where the lettering comes from</a>
              <a className="textlink" href="#selling-the-dream">Selling the Dream</a>
            </nav>
          </div>
          <IdentityHero />
        </header>

        <section className="idSection" id="logos" aria-labelledby="logosTitle">
          <header className="chapterHead">
            <Kind modern />
            <h2 id="logosTitle">Logos</h2>
            <p>
              Five configurations of one logo, each in forest green for light grounds and in ivory for dark ones. The
              primary horizontal logo is the default; the others are for spaces it does not fit.
            </p>
          </header>
          <Configurations />
        </section>

        <section className="idSection" id="colour" aria-labelledby="colourTitle">
          <header className="chapterHead">
            <Kind modern />
            <h2 id="colourTitle">Colour</h2>
          </header>
          <Palette />
        </section>

        <section className="idSection" id="icons" aria-labelledby="iconsTitle">
          <header className="chapterHead">
            <Kind modern />
            <h2 id="iconsTitle">Favicon and device icons</h2>
            <p>The island emblem alone, for the places a logo is smaller than a fingertip.</p>
          </header>
          <DeviceIcons />
        </section>

        <section className="idSection" id="usage" aria-labelledby="usageTitle">
          <header className="chapterHead">
            <Kind modern />
            <h2 id="usageTitle">Using the logo</h2>
          </header>
          <Usage />
        </section>

        <section className="idSection" id="downloads" aria-labelledby="downloadsTitle">
          <header className="chapterHead">
            <Kind modern />
            <h2 id="downloadsTitle">Downloads</h2>
            <p>Every file of the identity. The SVG files are pure vector paths, with no embedded fonts or pictures.</p>
          </header>
          <Downloads />
        </section>

        <section className="idSection idOrigins" id="origins" aria-labelledby="originsTitle">
          <header className="chapterHead">
            <p className="idKinds">
              <Kind /> <Kind modern />
            </p>
            <h2 id="originsTitle">Where the lettering comes from</h2>
            <p>
              The project’s lettering is a modern reconstruction. It is modelled on the “DAVIS ISLANDS” wordmark that D.
              P. Davis Properties printed in <i>Suniland</i> from November 1924 to March 1925. It is not traced from
              those pages, and it is not a historical logo.
            </p>
          </header>
          <div className="idCompare">
            <figure className="idThen">
              <figcaption>
                <Kind /> The 1924–1925 wordmark, as printed
              </figcaption>
              <div className="idThenPieces">
                <Piece id={exhibit.ads[1]} sequence={exhibit.ads} caption="Suniland" />
                <Piece id={exhibit.ads[3]} sequence={exhibit.ads} caption="Suniland" />
              </div>
            </figure>
            <figure className="idNow">
              <figcaption>
                <Kind modern /> The project’s wordmark, 2026
              </figcaption>
              <div className="idBoard light">
                <img src={brandHref('wordmark.svg')} alt="The Davis Islands Project wordmark" width={730} height={303} referrerPolicy="no-referrer" loading="lazy" />
              </div>
            </figure>
          </div>
          <dl className="idLineage">
            <div>
              <dt>Kept from the advertisements</dt>
              <dd>
                The name “DAVIS ISLANDS” on one line in heavy, condensed, stylised capitals, the centrepiece of every
                advertisement from November 1924.
              </dd>
            </div>
            <div>
              <dt>Changed</dt>
              <dd>
                The 1924–1925 wordmark set “TAMPA” and “IN THE BAY” small beneath the name, and in 1925 a thin rule boxed
                it in. The reconstruction sets “THE” above and “PROJECT” between rules beneath, for the project’s own name.
              </dd>
            </div>
            <div>
              <dt>New</dt>
              <dd>
                The island emblem is a modern drawing of the shape of Davis Islands. It has no 1920s source. In November
                1924 the wordmark sat under a round emblem of a wading bird, which is described in the exhibition below.
              </dd>
            </div>
            <div>
              <dt>Not claimed</dt>
              <dd>
                No sign or other item in the archive has been compared with the reconstruction letter by letter, so only
                the advertisements are cited here. The slogans “Dream Islands Come True” and “Tampa’s Own Venice” were not
                found on any item examined, and the identity does not use them.
              </dd>
            </div>
          </dl>
        </section>

        <header className="brandHero" id="selling-the-dream">
          <div className="brandHeroText">
            <p className="idPart">
              <Kind /> Part two · The exhibition
            </p>
            <p className="eyebrow">An exhibition · 1924 to the 1940s</p>
            <h2 className="brandHeroTitle">
              Selling <i>the Dream</i>
            </h2>
            <p className="brandLede">
              In 1924 D. P. Davis Properties began pumping islands up from the floor of Hillsborough
              Bay and selling them, before the fill had settled, as a Mediterranean resort “in the
              bay”. These are the advertisements, signs and postcards that made the promise, and the
              ones that remembered it.
            </p>
            <p className="brandHeroLinks">
              <a className="textlink" href="#brand-system">
                The brand system
              </a>
              <a className="textlink" href="#dredge-to-postcard">
                From dredge to postcard
              </a>
              <a className="textlink" href="#archive">
                The complete archive
              </a>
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

          <div className="movement">
            <div className="movementText narrow">
              <h3>The brand in the street</h3>
              <p>
                A “DAVIS ISLANDS” sign on the roof of the sales office at 502 South Franklin Street,
                lit at dusk. Buses to tour prospective buyers. A fountain lit at night at the
                entrance of the Hillsborough River. Models, a dog and an open car posed outside the
                Coliseum for an advertising photograph.
              </p>
            </div>
            <div className="streetGrid">
              {exhibit.street.map((id) => (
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
