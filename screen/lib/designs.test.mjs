import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { listDesigns, readDesign } from './designs.mjs'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-designs-'))

test('an absent folder lists nothing', () => {
  assert.deepEqual(listDesigns(path.join(dir, 'missing')), [])
})

test('HTML files group by client, newest first, Other last; other files and dot folders are skipped', () => {
  fs.mkdirSync(path.join(dir, 'paradise-pointe'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'aranya'), { recursive: true })
  fs.mkdirSync(path.join(dir, '.hidden'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'paradise-pointe', 'old.html'), '<p>old</p>')
  fs.writeFileSync(path.join(dir, 'paradise-pointe', 'new.html'), '<p>new</p>')
  fs.writeFileSync(path.join(dir, 'aranya', 'home.html'), '<p>home</p>')
  fs.writeFileSync(path.join(dir, 'top.html'), '<p>top</p>')
  fs.writeFileSync(path.join(dir, 'paradise-pointe', 'notes.md'), 'skip')
  fs.writeFileSync(path.join(dir, '.hidden', 'x.html'), 'skip')
  const past = new Date('2026-10-01T00:00:00Z')
  fs.utimesSync(path.join(dir, 'paradise-pointe', 'old.html'), past, past)

  const groups = listDesigns(dir)
  assert.deepEqual(
    groups.map((g) => g.client),
    ['aranya', 'paradise-pointe', 'Other'],
  )
  assert.deepEqual(
    groups[1].files.map((f) => f.path),
    ['paradise-pointe/new.html', 'paradise-pointe/old.html'],
  )
  assert.equal(groups[2].files[0].path, 'top.html')
})

test('readDesign returns a file inside the folder and refuses anything else', () => {
  assert.equal(readDesign('aranya/home.html', dir), '<p>home</p>')
  assert.throws(() => readDesign('../outside.html', dir), /Not a design file/)
  assert.throws(() => readDesign('aranya/notes.md', dir), /Not a design file/)
  assert.throws(() => readDesign('aranya/missing.html', dir), /No such design file/)
  assert.throws(() => readDesign(undefined, dir), /Not a design file/)
})
