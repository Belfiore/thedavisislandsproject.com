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
    'Where the Davis Islands Project’s logo comes from, with every logo, color, typeface and icon ready to download.',
  alternates: { canonical: '/about/branding' },
}

// The pieces the lettering is compared with, in the order the lightbox steps through them.
const sources = [exhibit.ads[1], exhibit.ads[3], roofSign.day, roofSign.dusk]

export default function ProjectIdentity() {
  return (
    <ExhibitProvider>
      <article className="brandingPage identityPage">
        <header className="idHero">
          <div className="idHeroText">
            <Crumbs trail={[['About', '/about']]} here="Visual identity" />
            <h1>The Project’s Visual Identity</h1>
            <p className="brandLede">
              Our logo is an outline of Davis Islands next to its name, in lettering based on the 1924 and 1925 ads. You
              can download every version here.
            </p>
            <nav className="brandHeroLinks" aria-label="On this page">
              <a className="textlink" href="#origins">
                Where it comes from
              </a>
              <a className="textlink" href="#logos">
                Logos
              </a>
              <a className="textlink" href="#colour">
                Colors
              </a>
              <a className="textlink" href="#type">
                Type
              </a>
              <a className="textlink" href="#icons">
                Icons
              </a>
              <a className="textlink" href="#usage">
                How to use it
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
              The logo is new, drawn in 2026. Its lettering is based on two things from the 1920s: the “DAVIS ISLANDS”
              name in D. P. Davis Properties’ <i>Suniland</i> magazine ads, and the big sign on the roof of the company’s
              sales office in Tampa. It is not traced from either one.
            </p>
          </header>
          <div className="idCompare">
            <div className="idThen">
              <figure className="idThenGroup">
                <figcaption>
                  <span>
                    The ads in <i>Suniland</i>, 1924 and 1925
                  </span>
                </figcaption>
                <div className="idThenPieces">
                  <Piece id={exhibit.ads[1]} sequence={sources} caption="Suniland" credit />
                  <Piece id={exhibit.ads[3]} sequence={sources} caption="Suniland" credit />
                </div>
              </figure>
              <figure className="idThenGroup">
                <figcaption>
                  The rooftop sign, 502 South Franklin Street, 1925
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
                Our logo, 2026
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
              <dt>From the ads</dt>
              <dd>The name on one line in heavy, narrow capitals.</dd>
            </div>
            <div>
              <dt>From the rooftop sign</dt>
              <dd>
                The D of DAVIS, the I of ISLANDS and the last S stand taller than the letters between them.
              </dd>
            </div>
            <div>
              <dt>What we changed</dt>
              <dd>
                The old ads put “TAMPA” and “IN THE BAY” under the name. We put “THE” above it and “PROJECT” below.
              </dd>
            </div>
            <div>
              <dt>What is new</dt>
              <dd>
                The island outline, the green and ivory colors, and the two typefaces on this website. The old ads had a{' '}
                <Link className="textlink" href="/branding#brand-system">
                  wading bird
                </Link>{' '}
                instead of the island.
              </dd>
            </div>
          </dl>
        </section>

        <section className="idSection" id="logos" aria-labelledby="logosTitle">
          <header className="chapterHead">
            <h2 id="logosTitle">Logos</h2>
            <p>
              Five versions of the logo, each in green for light backgrounds and ivory for dark ones. Use the first one
              unless it doesn’t fit.
            </p>
          </header>
          <Configurations />
        </section>

        <section className="idSection" id="colour" aria-labelledby="colourTitle">
          <header className="chapterHead">
            <h2 id="colourTitle">Colors</h2>
          </header>
          <Palette />
        </section>

        <section className="idSection" id="type" aria-labelledby="typeTitle">
          <header className="chapterHead">
            <h2 id="typeTitle">Type</h2>
            <p>The website uses two typefaces: one for headings and reading, one for menus and labels.</p>
          </header>
          <Typography />
        </section>

        <section className="idSection" id="icons" aria-labelledby="iconsTitle">
          <header className="chapterHead">
            <h2 id="iconsTitle">Icons</h2>
            <p>The island on its own, for browser tabs and home screens.</p>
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
            <p>Every logo and icon file.</p>
          </header>
          <Downloads />
        </section>

        <aside className="idOnward" aria-label="Historical branding">
          <p>
            See the ads, signs and postcards the lettering comes from.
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
