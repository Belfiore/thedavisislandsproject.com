// A fixture for tests/timeline.test.ts, never imported or rendered: UI copy in every shape the copy
// rules must reach. Each banned phrase below sits where a regular expression over the source would
// miss it: beside an interpolation, wrapped across lines, in an attribute, in a template literal, in
// a string continued on the next line, or behind an HTML entity or a unicode escape.
export function Sample({ count, holder }: { count: number; holder: string }) {
  return (
    <section aria-label="A tapestry of years">
      <p>A pivotal year with {count} rows</p>
      <p>
        This marked a turning
        point for the island.
      </p>
      <p>Photographs are held by {holder}, a hidden gem of an archive.</p>
      <p title={`Showing ${count} iconic events`}>{'It\u2019s worth noting'}</p>
      <p>Rows&nbsp;and dates &mdash; together</p>
    </section>
  )
}

export const wrapped = `Rich
  history`

export const continued = 'one more \
delve'
