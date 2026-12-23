import './intro-splash.css'
import { IntroSplashPlayer } from './intro-splash-player'

// Decides before first paint, from the server HTML, whether the intro should be skipped. It marks
// <html> so a returning visitor never sees the overlay, and the CSS keeps the first-time visitor's
// overlay over the page from the very first paint. Every read fails open: if sessionStorage or
// matchMedia throw, the intro simply plays. Browser automation skips it, so the site's own tests
// and screenshot tools are not held behind an animation (the intro tests switch that off).
// Keep this in step with shouldSkip() in intro-splash-player.tsx.
const decide = `try{var s=0;try{s=sessionStorage.getItem('di_intro_seen')==='1'}catch(e){}
var r=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var p=window.matchMedia&&matchMedia('(max-width: 740px)').matches;
if(s||r||p||navigator.webdriver)document.documentElement.setAttribute('data-intro-skip','')}catch(e){}`

export function IntroSplash() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: decide }} />
      <noscript>
        <style>{'.introSplash{display:none!important}'}</style>
      </noscript>
      <IntroSplashPlayer />
    </>
  )
}
