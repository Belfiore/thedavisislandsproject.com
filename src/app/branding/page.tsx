import Link from 'next/link'
import { Suspense } from 'react'
import { exhibit, garageSign, item, record, roofSign } from '@/content/branding'
import { Archive } from '@/components/branding/archive'
import { ExhibitProvider, ItemLink, Viewer } from '@/components/branding/exhibit'
import { Piece } from '@/components/branding/piece'
import { ViewSources } from '@/components/reveal'
import { MovedIdentityLinks } from '@/components/branding/moved'
import { BrochurePages } from '@/components/archive-more'
import './branding.css'

export const metadata = {
  title: 'Historical branding: Selling the Dream, 1924 to the 1940s',
  description:
    'Ads, signs, photographs and postcards of Davis Islands, from 1924 to the 1940s.',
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
  'ast-9746': 'All words. No logo yet.',
  'ast-9747': 'The logo appears, under a picture of a wading bird.',
  'ast-9748': 'The logo in a decorated frame.',
  'ast-9749': 'The logo in a box, with a round seal at lower right.',
  'ast-9750': 'The logo in a box, and one huge word.',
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
              In 1924, D. P. Davis Properties started selling lots on islands that were still being pumped up out of
              Hillsborough Bay. These are the ads, signs, photographs and postcards, from 1924 to the 1940s.
            </p>
            <nav className="brandHeroLinks" aria-label="On this page">
              <a className="textlink" href="#brand-system">
                The ads
              </a>
              <a className="textlink" href="#dredge-to-postcard">
                Signs, photographs and postcards
              </a>
              <a className="textlink" href="#archive">
                All {record.counts.total} pieces
              </a>
            </nav>
            <p className="brandAcross">
              For this project’s own logo, colors and downloads, see{' '}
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
            <h2 id="systemTitle">The ads, 1924 and 1925</h2>
            <p>
              Five full-page ads ran in <i>Suniland</i>, a Florida magazine, from October 1924 to
              March 1925. The first is all words. By November the island has a logo, and by February
              the logo sits in a box beside a seal.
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
              <p className="anatomyLabel">The logo</p>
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
                “DAVIS ISLANDS” in heavy capitals, with “TAMPA” and “IN THE BAY” small underneath. In
                1925 a thin box goes around it. This is our own sketch of the layout. Open the ads to
                see the real lettering.
              </p>
            </div>
            <div className="anatomyItem">
              <p className="anatomyLabel">The bird</p>
              <p>
                In November 1924 the logo sits under a round picture of a wading bird in reeds. It
                looks like an egret or a heron.{' '}
                <ItemLink id={exhibit.emblem} sequence={exhibit.ads} className="textlink">
                  See it on the page
                </ItemLink>
                .
              </p>
            </div>
            <div className="anatomyItem">
              <p className="anatomyLabel">The seal</p>
              <p>
                In February 1925 a small round seal appears at lower right. The letters look like DPD,
                for D. P. Davis.{' '}
                <ItemLink id={exhibit.seal} sequence={exhibit.ads} className="textlink">
                  See it on the page
                </ItemLink>
                .
              </p>
            </div>
          </div>

          <div className="copyWall" aria-label="Lines from the ads">
            {exhibit.quotes.map((q) => (
              <Quote key={q.text} id={q.id} text={q.text} />
            ))}
          </div>
        </section>

        <section className="chapter" id="dredge-to-postcard" aria-labelledby="dredgeTitle">
          <header className="chapterHead">
            <h2 id="dredgeTitle">Signs, photographs and postcards</h2>
            <p>
              The company also advertised on rooftops, on buses and in staged photographs. Later, the
              finished island turned up on postcards.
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
                This postcard, cataloged in 1924, tells the sales story in four pictures with these
                captions:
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
                The D. P. Davis Properties sales office stood at 502 South Franklin Street, on the corner of Madison
                Street, with DAVIS ISLANDS in big letters on the roof. The Burgert Brothers photographed it on January
                14, 1925, and again at dusk the next day with the sign lit.
              </p>
            </div>
            <div className="signPair">
              <Piece id={roofSign.day} sequence={story} className="signDay" />
              <Piece id={roofSign.dusk} sequence={story} className="signDusk" />
            </div>
          </div>

          <div className="movement">
            <div className="movementText narrow">
              <h3>Around Tampa</h3>
              <p>
                Company buses took buyers on tours. A fountain at the mouth of the Hillsborough River was lit up at
                night. Models, a dog and an open car posed outside the Coliseum for an ad. By March 1927 the Davis
                Islands Garage at 6 Columbia Drive had a neon sign on its corner.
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
              <h3>The plan and the postcards</h3>
              <p>
                The drawing is a plan for a “magnificent bathing pool and casino”, with arcades and a
                tower beside a long pool. The color postcards came later, in the 1930s and 1940s, and
                show Davis Boulevard under a blue sky and the Tampa skyline across the water.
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
            <h2 id="archiveTitle">See all {record.counts.total} pieces</h2>
            <p>
              Ads, postcards, photographs, maps and a brochure. Open any one for a closer look and to
              see where it comes from.
            </p>
          </header>
          <Archive />
          <BrochurePages plain />
        </section>

        <div className="colophon">
          <ViewSources
            items={[{ id: 'sources', title: 'All the sources used on this website', href: '/sources' }]}
          >
            <p>
              The pictures load straight from the libraries and archives that hold them: the University
              of South Florida, the Tampa-Hillsborough County Public Library, the Boston Public Library
              and the Internet Archive. {record.counts.link_only} pieces are links only, because their
              copyright is unclear or reserved.
            </p>
            <p>
              The bathing pool and casino drawing shows a design. It does not prove the pool was built
              that way. The bird and the letters on the seal are our reading of the scans. The slogans
              “Dream Islands Come True” and “Tampa’s Own Venice” are not on any piece we looked at, so
              we left them out.
            </p>
          </ViewSources>
        </div>
      </article>
      <Suspense fallback={null}>
        <Viewer />
      </Suspense>
    </ExhibitProvider>
  )
}
