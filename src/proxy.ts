import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'

// Keeps a signed-in person's Supabase session fresh on the pages that need it. Server components
// cannot write cookies, so the refreshed token is written here, before the page renders. When
// Supabase is not configured this does nothing. It never decides who may see a page: each page
// and route checks the user again on the server.
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.next()
  let response = NextResponse.next({ request })
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of list) response.cookies.set(name, value, options)
      },
    },
  })
  await supabase.auth.getUser()
  return response
}

export const config = {
  matcher: ['/account/:path*', '/stories/write/:path*', '/stories/write', '/admin/:path*', '/admin', '/auth/sign-in'],
}
