// Gandy Collection crash photographs, shown from USF Digital Commons. Nothing is copied into Git.
const photos = [
  {
    href: 'https://digitalcommons.usf.edu/gandy_commercial/251/',
    src: 'https://digitalcommons.usf.edu/gandy_commercial/1250/preview.jpg',
    alt: 'Wreckage of an F-4C Phantom II in the front yard of a Davis Islands house',
    title: 'F-4C Phantom II wreckage in front of a Davis Islands home',
  },
  {
    href: 'https://digitalcommons.usf.edu/gandy_commercial/250/',
    src: 'https://digitalcommons.usf.edu/gandy_commercial/1249/preview.jpg',
    alt: 'Tail section of an F-4C Phantom II resting against a house on Davis Islands',
    title: 'F-4C Phantom II tail section wreckage on Davis Islands',
  },
  {
    href: 'https://digitalcommons.usf.edu/gandy_commercial/246/',
    src: 'https://digitalcommons.usf.edu/gandy_commercial/1245/preview.jpg',
    alt: 'Wreckage of an F-4C Phantom II beside a Davis Islands residence',
    title: 'F-4C Phantom II wreckage at a Davis Islands residence',
  },
]

export function CrashPhotos() {
  return (
    <section className="crashPhotos" aria-labelledby="crash-photos">
      <h2 id="crash-photos">Photographs from the Gandy Collection</h2>
      <p>
        These pictures are shown from the University of South Florida Digital Commons. They are not copied here.
        Credit: George Skip Gandy IV, Gandy Collection, Courtesy of the University of South Florida.{' '}
        <a href="https://creativecommons.org/licenses/by-nc/3.0/" target="_blank" rel="noreferrer">
          CC BY-NC 3.0
        </a>
        .
      </p>
      <div className="crashPhotoGrid">
        {photos.map((p) => (
          <figure key={p.href}>
            <a href={p.href} target="_blank" rel="noreferrer">
              <img src={p.src} alt={p.alt} />
            </a>
            <figcaption>
              <a href={p.href} target="_blank" rel="noreferrer">
                {p.title}
              </a>
              <small>George Skip Gandy IV · 26 May 1966 · USF Digital Commons</small>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}
