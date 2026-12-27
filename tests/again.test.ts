import assert from 'node:assert/strict'
import test from 'node:test'
import { again } from '../src/atlas/again'

const quiet = async <T>(run: () => Promise<T>) => {
  const warn = console.warn
  let said = 0
  console.warn = () => void said++
  try {
    return { got: await run(), said }
  } finally {
    console.warn = warn
  }
}

test('a part that did not come is asked for again, and is there when it comes', async () => {
  let asked = 0
  const get = async () => {
    if (++asked < 3) throw new Error('reset')
    return 'the airfield'
  }
  const { got } = await quiet(() => again(get, () => true, [1, 1, 1]))
  assert.equal(got, 'the airfield')
  assert.equal(asked, 3)
})

test('a part that never comes is given up without a fault, and one no longer wanted is not asked for again', async () => {
  let asked = 0
  const never = async () => {
    asked++
    throw new Error('reset')
  }
  const { got, said } = await quiet(() => again(never, () => true, [1, 1]))
  assert.equal(got, undefined)
  assert.equal(asked, 3)
  assert.equal(said, 1)
  asked = 0
  let wanted = true
  const left = again(never, () => wanted, [5, 5])
  wanted = false
  assert.equal(await left, undefined)
  assert.equal(asked, 1)
})
