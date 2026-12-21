import { MovedOnClient } from './moved-client'

// The project's identity used to open /branding, under these fragments. It now has its own page at
// /about/branding, under the same names. A fragment never reaches the server, so the old links are
// carried across here, in the page: a script in the HTML replaces the address before first paint
// on a full page load, and the client part does the same after a client-side navigation or a change
// of fragment. Any other fragment (#brand-system, #archive …) stays on /branding. /about/branding
// carries nothing back, so the two cannot loop.
export const movedFragments = ['logos', 'colour', 'icons', 'usage', 'downloads', 'origins'] as const
export const movedTo = '/about/branding'

const carry = `try{var h=location.hash.slice(1);if(${JSON.stringify(movedFragments)}.indexOf(h)>-1)location.replace(${JSON.stringify(movedTo)}+'#'+h)}catch(e){}`

export function MovedIdentityLinks() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: carry }} />
      <MovedOnClient fragments={[...movedFragments]} to={movedTo} />
    </>
  )
}
