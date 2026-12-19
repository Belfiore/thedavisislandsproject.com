// Where to send someone after signing in. Only a path on this site, never another site, never the API.
export function safeNext(value: unknown, fallback = '/account/stories'): string {
  if (typeof value !== 'string' || value.length > 500) return fallback
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback
  if (/^\/(api|auth\/callback)(\/|$|\?)/.test(value) || /[\u0000-\u001F]/.test(value)) return fallback
  try {
    const url = new URL(value, 'https://example.invalid')
    if (url.origin !== 'https://example.invalid') return fallback
    return url.pathname + url.search + url.hash
  } catch {
    return fallback
  }
}
