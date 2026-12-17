// The memory-sharing preview and its editorial review belong to one trusted computer
// (ARCHITECTURE.md). They are on in the development server, and in a build started on this computer
// with DIP_LOCAL_REVIEW=1, which is how the browser tests run them. Wherever a host runs the site
// they are off, whatever else is set: /community, /admin and the endpoint answer 404, the review
// store is never opened and no page draws a link to them.
type Env = Record<string, string | undefined>
// Names a host sets on its builders and servers. Any one of them closes the preview.
const hosts = [
  'VERCEL',
  'VERCEL_ENV',
  'VERCEL_URL',
  'AWS_LAMBDA_FUNCTION_NAME',
  'NETLIFY',
  'CF_PAGES',
]
export const hosted = (env: Env = process.env) => hosts.some((name) => !!env[name])
export const localEdition = (env: Env = process.env) =>
  !hosted(env) && (env.NODE_ENV === 'development' || env.DIP_LOCAL_REVIEW === '1')
