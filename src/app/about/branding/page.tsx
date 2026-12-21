import Link from 'next/link'
import { Suspense } from 'react'
import { ArrowRight } from 'lucide-react'
import { exhibit, roofSign } from '@/content/branding'
import { brandHref } from '@/content/brand-identity'
import { ExhibitProvider, Viewer } from '@/components/branding/exhibit'
import { Piece } from '@/components/branding/piece'
import {
  Configurations,
  DeviceIcons,
  Downloads,
  IdentityHero,
  Palette,
  Typography,
  Usage,
} from '@/components/branding/identity'
import { Crumbs } from '@/components/crumbs'
import '@/app/branding/branding.css'
import '@/components/branding/identity.css'

export const metadata = {
  title: 'The Project’s Visual Identity',
  description:
    'Where the Davis Islands Project’s logo comes from: lettering modelled on D. P. Davis Properties’ 1924 and 1925 advertising, a 1925 rooftop sign, and an outline of the island. Every logo, colour, typeface and icon, ready to download.',
  alternates: { canonical: '/about/branding' },
}

// The pieces the lettering is compared with, in the order the lightbox steps through them.
const sources = [exhibit.ads[1], exhibit.ads[3], roofSign.day, roofSign.dusk]

/** What kind of thing a line of the lineage is: a source, a named influence or a modern choice. */
function Kind({ children }: { children: string }) {
  return <span className="idLineageKind">{children}</span>
}

export default function ProjectIdentity() {
  return (
    <ExhibitProvider>
      <article className="brandingPage identityPage">
        <header className="idHero">
          <div className="idHeroText">
            <Crumbs trail={[['About', '/about']]} here="Visual identity" />
            <h1>The Project’s Visual Identity</h1>
            <p className="brandLede">
              The logo sets an outline of Davis Islands beside the island’s name, lettered after the way D. P. Davis
              Properties lettered it in 1924 and 1925. This page says where each part comes from and which parts are
              new, and it has every file ready to download.
            </p>
            <nav className="brandHeroLinks" aria-label="On this page">
              <a className="textlink" href="#origins">
                Where it comes from
              </a>
              <a className="textlink" href="#logos">
                Logos
              </a>
              <a className="textlink" href="#colour">
                Colour
              </a>
              <a className="textlink" href="#type">
                Type
              </a>
              <a className="textlink" href="#icons">
                Icons
              </a>
              <a className="textlink" href="#usage">
                Usage
              </a>
              <a className="textlink" href="#downloads">
                Downloads
              </a>
            </nav>
          </div>
          <IdentityHero />
        </header>

        <section className="idSection idOrigins" id="origins" aria-labelledby="originsTitle">
          <header className="chapterHead">
            <h2 id="originsTitle">Where it comes from</h2>
            <p>
              The logo is a modern design. Its lettering is modelled on the “DAVIS ISLANDS” wordmark that D. P. Davis
              Properties printed in <i>Suniland</i> from November 1924 to March 1925. The sign on the roof of the
              company’s sales office in Tampa, photographed in January 1925, was another reference. The lettering is not
              traced from either, and it is not a historical logo.
            </p>
          </header>
          <div className="idCompare">
            <div className="idThen">
              <figure className="idThenGroup">
                <figcaption>
                  <Kind>Historical source</Kind> The wordmark in <i>Suniland</i>, 1924–1925
                </figcaption>
                <div className="idThenPieces">
                  <Piece id={exhibit.ads[1]} sequence={sources} caption="Suniland" credit />
                  <Piece id={exhibit.ads[3]} sequence={sources} caption="Suniland" credit />
                </div>
              </figure>
              <figure className="idThenGroup">
                <figcaption>
                  <Kind>Historical source</Kind> The rooftop sign, 502 South Franklin Street, 1925
                </figcaption>
                <Piece
                  id={roofSign.day}
                  sequence={sources}
                  caption="D. P. Davis Properties office"
                  credit
                  className="idSign"
                />
              </figure>
            </div>
            <figure className="idNow">
              <figcaption>
                <Kind>Modern design</Kind> The project’s wordmark, 2026
              </figcaption>
              <div className="idBoard light">
                <img
                  src={brandHref('wordmark.svg')}
                  alt="The Davis Islands Project wordmark"
                  width={730}
                  height={303}
                  loading="lazy"
                />
              </div>
            </figure>
          </div>
          <dl className="idLineage">
            <div>
              <dt>
                <Kind>Historical source</Kind>
                From the advertisements
              </dt>
              <dd>
                The name “DAVIS ISLANDS” on one line in heavy, condensed, stylised capitals, the centrepiece of every
                advertisement from November 1924.
              </dd>
            </div>
            <div>
              <dt>
                <Kind>Named influence</Kind>
                From the rooftop sign
              </dt>
              <dd>
                An open-frame sign on the roof at 502 South Franklin Street spelled DAVIS above ISLANDS and was lit at
                night. In the sign and in the project’s lettering, the D of DAVIS, the I of ISLANDS and the closing S
                stand taller than the letters between them. The project’s founder names the sign as one of the logo’s
                references.
              </dd>
            </div>
            <div>
              <dt>
                <Kind>Modern interpretation</Kind>
                Changed for the project
              </dt>
              <dd>
                The 1924–1925 wordmark set “TAMPA” and “IN THE BAY” small beneath the name, and in 1925 a thin rule boxed
                it in. The project sets “THE” above and “PROJECT” between rules beneath, for its own name.
              </dd>
            </div>
            <div>
              <dt>
                <Kind>Modern design</Kind>
                Drawn new
              </dt>
              <dd>
                The island emblem is a modern drawing of the shape of Davis Islands. It has no 1920s source. In November
                1924 the wordmark sat under a round emblem of a wading bird, which is shown in{' '}
                <Link className="textlink" href="/branding#brand-system">
                  Selling the Dream
                </Link>
                .
              </dd>
            </div>
            <div>
              <dt>
                <Kind>Modern design</Kind>
                Chosen new
              </dt>
              <dd>
                Forest green, warm ivory and the website’s two typefaces, Newsreader and DM Sans. None of them comes from
                a 1920s source.
              </dd>
            </div>
            <div>
              <dt>Not claimed</dt>
              <dd>
                Neither the advertisements nor the sign has been compared with the lettering letter by letter. The
                slogans “Dream Islands Come True” and “Tampa’s Own Venice” were not found on any item examined, and the
                identity does not use them.
              </dd>
            </div>
          </dl>
        </section>

        <section className="idSection" id="logos" aria-labelledby="logosTitle">
          <header className="chapterHead">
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
            <h2 id="colourTitle">Colour</h2>
          </header>
          <Palette />
        </section>

        <section className="idSection" id="type" aria-labelledby="typeTitle">
          <header className="chapterHead">
            <h2 id="typeTitle">Type</h2>
            <p>The website uses two typefaces: a serif for reading and a sans serif for finding your way.</p>
          </header>
          <Typography />
        </section>

        <section className="idSection" id="icons" aria-labelledby="iconsTitle">
          <header className="chapterHead">
            <h2 id="iconsTitle">Favicon and device icons</h2>
            <p>The island emblem alone, for the places a logo is smaller than a fingertip.</p>
          </header>
          <DeviceIcons />
        </section>

        <section className="idSection" id="usage" aria-labelledby="usageTitle">
          <header className="chapterHead">
            <h2 id="usageTitle">Using the logo</h2>
          </header>
          <Usage />
        </section>

        <section className="idSection" id="downloads" aria-labelledby="downloadsTitle">
          <header className="chapterHead">
            <h2 id="downloadsTitle">Downloads</h2>
            <p>Every file of the identity. The SVG files are pure vector paths, with no embedded fonts or pictures.</p>
          </header>
          <Downloads />
        </section>

        <aside className="idOnward" aria-label="Historical branding">
          <p>
            The advertisements, signs and postcards that the lettering comes from are in <i>Selling the Dream</i>, the
            project’s exhibition of Davis Islands branding from 1924 to the 1940s.
          </p>
          <Link className="primary" href="/branding">
            See the historical branding <ArrowRight size={18} aria-hidden />
          </Link>
        </aside>
      </article>
      <Suspense fallback={null}>
        <Viewer />
      </Suspense>
    </ExhibitProvider>
  )
}
