import { test } from 'node:test'
import assert from 'node:assert/strict'
import { faceLoaded, retryFace } from './face.mjs'

const AT = 'http://127.0.0.1:2222'
// An img as the browser keeps it: currentSrc is the URL it last tried, its srcset's pick when it has one.
const img = (src, srcset = '') => ({
  src,
  srcset,
  dataset: {},
  get currentSrc() {
    return this.srcset.split(' ')[0] || this.src
  },
  removeAttribute(name) {
    this[name] = ''
  },
})
const fail = (face) => retryFace({ currentTarget: face })

test('a face that fails is asked for once more a second later, past the cache; failing again it is marked failed', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const face = img(`${AT}/agents/leo.webp`)
  fail(face)
  t.mock.timers.tick(999)
  assert.equal(face.src, `${AT}/agents/leo.webp`)
  t.mock.timers.tick(1)
  assert.match(face.src, /\/agents\/leo\.webp\?retry=\d+$/)
  assert.equal('failed' in face.dataset, false)
  const retried = face.src
  fail(face)
  t.mock.timers.tick(5000)
  assert.equal('failed' in face.dataset, true, 'Mark shows the letter')
  assert.equal(face.src, retried, 'nothing asks a third time')
})

test("next/image's pick is asked for again without its srcset, which would load the same URL", (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const face = img(`${AT}/_next/image?url=%2Fagents%2Fleo.webp&w=3840&q=75`, `${AT}/_next/image?url=%2Fagents%2Fleo.webp&w=256&q=75 256w`)
  fail(face)
  t.mock.timers.tick(1000)
  assert.equal(face.srcset, '')
  assert.match(face.src, /\/_next\/image\?url=%2Fagents%2Fleo\.webp&w=256&q=75&retry=\d+$/)
})

test('a face shows once it has loaded, never while it waits or when it is broken', () => {
  const face = (complete, naturalWidth) => ({ complete, naturalWidth, dataset: {} })
  const waiting = face(false, 0)
  const broken = face(true, 0)
  const loaded = face(true, 256)
  for (const img of [waiting, broken, loaded, null]) faceLoaded(img) // null: the ref as React lets go of it
  assert.equal('loaded' in waiting.dataset, false, 'its letter stays while the request waits')
  assert.equal('loaded' in broken.dataset, false)
  assert.equal('loaded' in loaded.dataset, true)
})

test('a face given another src while it waits is left alone', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const face = img(`${AT}/agents/leo.webp`)
  fail(face)
  face.src = `${AT}/agents/emma.webp`
  t.mock.timers.tick(1000)
  assert.equal(face.src, `${AT}/agents/emma.webp`)
})
