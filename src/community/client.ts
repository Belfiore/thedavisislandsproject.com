import { useCallback, useEffect, useState } from 'react'

export class CommunityError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}
export async function community<T>(scope: string, body?: object): Promise<T> {
  const res = await fetch(
    '/api/community' + (body ? '' : '?scope=' + scope),
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...body, action: scope }),
        }
      : { cache: 'no-store' },
  )
  const result = await res.json()
  if (!res.ok) throw new CommunityError(result.error, res.status)
  return result
}
export function useCollection<T>(scope: string) {
  const [data, setData] = useState<T>()
  const [problem, setProblem] = useState<CommunityError>()
  const [tick, setTick] = useState(0)
  const refresh = useCallback(() => setTick((n) => n + 1), [])
  useEffect(() => {
    let live = true
    community<T>(scope)
      .then((result) => {
        if (live) {
          setData(result)
          setProblem(undefined)
        }
      })
      .catch((err) => {
        if (live) {
          setData(undefined)
          setProblem(err)
        }
      })
    return () => {
      live = false
    }
  }, [scope, tick])
  useEffect(() => {
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [refresh])
  return { data, problem, refresh }
}
export const message = (err: unknown) =>
  err instanceof CommunityError
    ? err.message
    : 'The archive couldn’t save that change. Please try again.'
