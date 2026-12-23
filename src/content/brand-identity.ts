// The project's own identity (the "island" family supplied in December 2026), as /about/branding
// presents it. The files in public/brand are the supplied artwork, unchanged. Sizes are read from the files.

export const colours = [
  {
    name: 'Forest green',
    hex: '#114933',
    rgb: '17 73 51',
    use: 'The logo, headings, text and primary buttons. The ground of the footer and of dark versions.',
  },
  {
    name: 'Warm ivory',
    hex: '#F7F3E8',
    rgb: '247 243 232',
    use: 'The page. The logo’s colour on forest green.',
  },
] as const
/** Forest green on warm ivory, by the WCAG 2 formula. */
export const contrast = 9.35

/** Colours the website uses round the identity. They are interface colours, never logo colours. */
export const interfaceColours = [
  { name: 'Terracotta', hex: '#A65032', use: 'Links, the current page, lost places' },
  { name: 'Muted green-grey', hex: '#475B55', use: 'Secondary text' },
] as const

/**
 * The website's typefaces and their roles (DESIGN.md). The axes and the licence are as published in
 * the @fontsource-variable packages the site is built with. Neither typeface has a historical source.
 */
export const typefaces = [
  {
    key: 'serif',
    name: 'Newsreader',
    specimen: 'The Davis Islands Coliseum, from opening to fire',
    use: 'Headings, story text, introductions and quotations.',
    facts: 'Serif · variable weight 200 to 800 · optical sizes 6 to 72 · italic',
  },
  {
    key: 'sans',
    name: 'DM Sans',
    specimen: 'Explore · The Village · Storms · Places',
    use: 'Navigation, buttons, dates, captions, labels and the map’s controls.',
    facts: 'Sans serif · variable weight 100 to 1000 · optical sizes 9 to 40 · italic',
  },
] as const

export type Asset = {
  file: string
  name: string
  /** The light (green on ivory) or dark (ivory on green) version. */
  ground: 'light' | 'dark'
  /** Width and height of the artwork or the bitmap, in pixels. */
  size: [number, number]
  png?: string
  pngSize?: [number, number]
}

export const configurations: {
  key: string
  name: string
  use: string
  light: Asset
  dark: Asset
  /** How tall it is shown on the page, in CSS pixels. */
  height: number
}[] = [
  {
    key: 'primary',
    name: 'Primary horizontal logo',
    use: 'The default. The site header at every width, the footer, documents and print.',
    light: { file: 'logo-header.svg', name: 'Primary logo', ground: 'light', size: [892, 325], png: 'logo-header.png', pngSize: [1800, 656] },
    dark: { file: 'logo-header-inverse.svg', name: 'Primary logo, ivory', ground: 'dark', size: [892, 325], png: 'logo-header-inverse.png', pngSize: [1800, 656] },
    height: 120,
  },
  {
    key: 'compact',
    name: 'Single-line logo',
    use: 'Where only a short strip of height is free: a one-line credit, an email signature, a slide footer. Not below 24 px tall.',
    light: { file: 'logo-header-compact.svg', name: 'Single-line logo', ground: 'light', size: [452, 64], png: 'logo-header-compact.png', pngSize: [1800, 255] },
    dark: { file: 'logo-header-compact-inverse.svg', name: 'Single-line logo, ivory', ground: 'dark', size: [452, 64], png: 'logo-header-compact-inverse.png', pngSize: [1800, 255] },
    height: 44,
  },
  {
    key: 'stacked',
    name: 'Stacked logo',
    use: 'Narrow, tall spaces: title pages, posters, the end of a film or a talk.',
    light: { file: 'logo-stacked.svg', name: 'Stacked logo', ground: 'light', size: [800, 585], png: 'logo-stacked.png', pngSize: [1400, 1024] },
    dark: { file: 'logo-stacked-inverse.svg', name: 'Stacked logo, ivory', ground: 'dark', size: [800, 585], png: 'logo-stacked-inverse.png', pngSize: [1400, 1024] },
    height: 170,
  },
  {
    key: 'wordmark',
    name: 'Wordmark',
    use: 'The lettering alone, where the island emblem is already close by or would be too small to read.',
    light: { file: 'wordmark.svg', name: 'Wordmark', ground: 'light', size: [730, 303] },
    dark: { file: 'wordmark-inverse.svg', name: 'Wordmark, ivory', ground: 'dark', size: [730, 303] },
    height: 96,
  },
  {
    key: 'emblem',
    name: 'Island emblem',
    use: 'The island on its own: icons, avatars and a small sign-off mark. Use it instead of shrinking the whole logo.',
    light: { file: 'symbol.svg', name: 'Island emblem', ground: 'light', size: [169, 317], png: 'symbol.png', pngSize: [512, 960] },
    dark: { file: 'symbol-inverse.svg', name: 'Island emblem, ivory', ground: 'dark', size: [169, 317], png: 'symbol-inverse.png', pngSize: [512, 960] },
    height: 150,
  },
]

export const deviceIcons: { file: string; name: string; size: [number, number]; use: string; shown: number; round?: boolean }[] = [
  { file: 'favicon.svg', name: 'Favicon', size: [512, 512], use: 'Browser tabs (SVG, with favicon.ico for older browsers)', shown: 64 },
  { file: 'apple-touch-icon.png', name: 'Apple touch icon', size: [180, 180], use: 'iPhone and iPad home screens', shown: 90, round: true },
  { file: 'android-chrome-192x192.png', name: 'Android icon', size: [192, 192], use: 'Android home screens', shown: 96 },
  { file: 'android-chrome-512x512.png', name: 'App icon', size: [512, 512], use: 'Install prompts and the app manifest', shown: 128 },
  { file: 'maskable-icon-512x512.png', name: 'Maskable icon', size: [512, 512], use: 'Android adaptive icons: the emblem sits inside the safe zone', shown: 128 },
]

export const socialImages: { file: string; name: string; size: [number, number]; use: string }[] = [
  { file: 'og-image.png', name: 'Link preview', size: [1200, 630], use: 'Shared links on social networks and in messages (the site’s default)' },
  { file: 'og-image-dark.png', name: 'Link preview, dark', size: [1200, 630], use: 'An alternative for dark feeds' },
  { file: 'social-avatar.png', name: 'Profile picture', size: [512, 512], use: 'Social profile picture' },
  { file: 'social-avatar-light.png', name: 'Profile picture, light', size: [512, 512], use: 'Profile picture on a light ground' },
]

export const brandHref = (file: string) => '/brand/' + file
