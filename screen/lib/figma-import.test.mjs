import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { figmaUrl, inlineImages } from '../scripts/figma-import.mjs'
import { toolRefusal } from './steps.mjs'

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../scripts/figma-import.mjs')
const RUN = 'node screen/scripts/figma-import.mjs'

test('the Figma import sends only to https figma.com or a subdomain of it', () => {
  for (const ok of ['https://figma.com/api/upload/abc', 'https://www.figma.com/x?y=1', 'https://API.Figma.com/x']) assert.ok(figmaUrl(ok), ok)
  for (const bad of [
    'http://www.figma.com/x', // not https
    'https://figma.com.evil.com/x',
    'https://evilfigma.com/x',
    'https://evil.com/figma.com',
    'https://figma.com@evil.com/x',
    'https://user:pw@figma.com/x',
    'file:///etc/passwd',
    'not a url',
    undefined,
  ]) assert.equal(figmaUrl(bad), null, bad)
})

test('the script refuses a host that is not figma.com, and a file that is not .html, before it reads or sends anything', () => {
  const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' })
  const evil = run('missing.html', 'https://figma.com.evil.com/upload')
  assert.equal(evil.status, 1)
  assert.match(evil.stderr, /not an https figma\.com URL/)
  const env = run('.env.local', 'https://www.figma.com/upload')
  assert.equal(env.status, 1)
  assert.match(env.stderr, /not an \.html file/)
  assert.match(run('a.html').stderr, /Usage/)
})

test('local images go in as data URIs, a non-image file is left as is, srcset is dropped', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'figma-import-'))
  fs.writeFileSync(path.join(dir, 'a.png'), 'png')
  fs.writeFileSync(path.join(dir, 'secret.txt'), 'secret')
  const html = await inlineImages(`<img src="a.png" srcset="a.png 2x"><div style="background:url('a.png')"></div><img src="secret.txt">`, dir)
  assert.equal(html, `<img src="data:image/png;base64,cG5n"><div style="background:url('data:image/png;base64,cG5n')"></div><img src="secret.txt">`)
})

test("the tool guard lets Noah's shell run the import and nothing else", () => {
  const url = 'https://www.figma.com/api/upload/abc'
  for (const ok of [`${RUN} designs/paradise-pointe/event-draft.html ${url}`, `${RUN} "/Users/anhtuan/Documents/Me/Tuan Anh/designs/x.html" '${url}'`])
    assert.equal(toolRefusal('Bash', { command: ok }, '', true), '', ok)
  for (const bad of [
    'git apply x.patch',
    'launchctl kickstart -k gui/501/com.hgm.screen',
    `${RUN} a.html ${url} && git pull --ff-only origin main`,
    `${RUN} a.html ${url}; rm -rf designs`,
    `${RUN} "$(cat .env.local)" ${url}`,
    `${RUN} a.html ${url} > out.txt`,
    `${RUN} a.html`,
    `node screen/scripts/tool-guard.mjs a.html ${url}`,
  ]) assert.match(toolRefusal('Bash', { command: bad }, '', true), /only shell command/, bad)
})
