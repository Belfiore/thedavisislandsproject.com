import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { NextRequest } from 'next/server'
import { hosted, localEdition } from '../src/community/edition'

const names = [
  'NODE_ENV',
  'DIP_LOCAL_REVIEW',
  'DIP_TEST_FOLDER',
  'DIP_TEST_KEY',
  'VERCEL',
  'VERCEL_ENV',
]
const markers = [
  'VERCEL',
  'VERCEL_ENV',
  'VERCEL_URL',
  'AWS_LAMBDA_FUNCTION_NAME',
  'NETLIFY',
  'CF_PAGES',
]
const folder = 'test-' + 'a'.repeat(32)
const key = 'k'.repeat(40)
/** Runs with exactly these settings, then puts the real ones back. */
async function under(settings: Record<string, string>, run: () => unknown) {
  const env = process.env as Record<string, string | undefined>
  const before = names.map((n) => env[n])
  names.forEach((n) => delete env[n])
  Object.assign(env, settings)
  try {
    await run()
  } finally {
    names.forEach((n, i) => (before[i] === undefined ? delete env[n] : (env[n] = before[i])))
  }
}

test('local edition: on in the development server or by the local switch, and nowhere else', () => {
  assert.equal(localEdition({ NODE_ENV: 'development' }), true)
  assert.equal(localEdition({ NODE_ENV: 'production', DIP_LOCAL_REVIEW: '1' }), true)
  assert.equal(
    localEdition({ NODE_ENV: 'production' }),
    false,
    'a plain production build is closed',
  )
  assert.equal(localEdition({}), false)
  for (const value of ['0', 'true', 'yes', ''])
    assert.equal(localEdition({ NODE_ENV: 'production', DIP_LOCAL_REVIEW: value }), false, value)
})

test('local edition: a host closes it whatever else is set', () => {
  for (const name of markers) {
    assert.equal(hosted({ [name]: '1' }), true, name)
    assert.equal(
      localEdition({ NODE_ENV: 'production', DIP_LOCAL_REVIEW: '1', [name]: '1' }),
      false,
      name,
    )
    assert.equal(localEdition({ NODE_ENV: 'development', [name]: 'preview' }), false, name)
  }
  assert.equal(
    hosted({ NODE_ENV: 'production', CI: 'true' }),
    false,
    'the test machine is not a host',
  )
})

// The store's folder is fixed when the module loads, so load it from an empty folder of its own.
const home = mkdtempSync(join(tmpdir(), 'edition-test-'))
process.chdir(home)
test.after(() => {
  process.chdir(tmpdir())
  rmSync(home, { recursive: true, force: true })
})
const disk = () => existsSync(join(home, '.local'))
const ask = (
  path: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string },
) =>
  new NextRequest('http://localhost:3000' + path, {
    ...init,
    headers: { host: 'localhost:3000', ...init?.headers },
  })
const submit = {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
  body: JSON.stringify({
    action: 'submit',
    placeId: 'P001',
    kind: 'memory',
    body: 'A test memory.',
    byline: '',
    when: '',
    source: '',
    consent: true,
  }),
}
const closed = [
  ['a plain production build', { NODE_ENV: 'production' }],
  [
    'a host with the local switch left on',
    { NODE_ENV: 'production', DIP_LOCAL_REVIEW: '1', VERCEL: '1' },
  ],
  [
    'a host preview',
    { NODE_ENV: 'production', VERCEL_ENV: 'preview', DIP_TEST_FOLDER: folder, DIP_TEST_KEY: key },
  ],
] as const

test('review store: never opened, keyed or written outside the local edition', async () => {
  const { storagePath, validKey, localRequest } = await import('../src/community/access')
  for (const [where, settings] of closed)
    await under(settings, () => {
      assert.throws(storagePath, /local edition/, where)
      assert.equal(validKey(key), false, where)
      assert.equal(localRequest(ask('/api/community?scope=public')), false, where)
      assert.equal(disk(), false, where + ' wrote to disk')
    })
})

test('endpoint: every request is answered 404 outside the local edition, and nothing is stored', async () => {
  const { GET, POST } = await import('../src/app/api/community/route')
  for (const [where, settings] of closed)
    await under(settings, async () => {
      for (const scope of ['status', 'public', 'mine', 'review'])
        assert.equal(
          (await GET(ask('/api/community?scope=' + scope))).status,
          404,
          where + ' ' + scope,
        )
      assert.equal((await POST(ask('/api/community', submit))).status, 404, where + ' submit')
      const login = { ...submit, body: JSON.stringify({ action: 'login', key }) }
      const answer = await POST(ask('/api/community', login))
      assert.equal(answer.status, 404, where + ' sign-in')
      assert.equal(answer.headers.get('set-cookie'), null, where + ' set a cookie')
      assert.equal(disk(), false, where + ' wrote to disk')
    })
})

test('endpoint: the local edition still answers this computer, and only this computer', async () => {
  const { GET, POST } = await import('../src/app/api/community/route')
  await under(
    { NODE_ENV: 'production', DIP_LOCAL_REVIEW: '1', DIP_TEST_FOLDER: folder, DIP_TEST_KEY: key },
    async () => {
      const status = await GET(ask('/api/community?scope=status'))
      assert.equal(status.status, 200)
      assert.deepEqual(await status.json(), { on: true })
      assert.equal(disk(), false, 'asking whether it is on opened the store')
      const elsewhere = { headers: { host: 'davisislandsproject.com' } }
      assert.equal((await GET(ask('/api/community?scope=status', elsewhere))).status, 403)
      assert.equal(
        (
          await POST(
            ask('/api/community', {
              ...submit,
              headers: { ...submit.headers, origin: 'https://example.org' },
            }),
          )
        ).status,
        403,
      )
      const published = await GET(ask('/api/community?scope=public&place=P001'))
      assert.equal(published.status, 200)
      assert.deepEqual(await published.json(), { items: [] })
      assert.equal(existsSync(join(home, '.local', 'community', folder, 'review.db')), true)
    },
  )
})
