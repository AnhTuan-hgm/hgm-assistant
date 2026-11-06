// Puts one of Noah's mockups into AnhTuan's Figma as layers (lib/agents.mjs FIGMA_IMPORT, AnhTuan 2026-11-02): the
// figma tool html_to_figma hands back a one-time upload URL, and this sends the mockup there as text/html with its images
// inlined as base64 data URIs, since Figma fetches no outside resource. Noah's and Lucy's one shell command (lib/brain.mjs
// FIGMA_EDIT, lib/steps.mjs FIGMA_IMPORT). It sends only to https figma.com (figmaUrl), and reads only a .html file and
// the images it names. Run from the hub root: node screen/scripts/figma-import.mjs <html file> <upload URL>
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const USAGE = 'Usage: node screen/scripts/figma-import.mjs <html file> <upload URL>'
const IMAGE_TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml' }
const MAX_BYTES = 50 * 1024 * 1024 // html_to_figma's limit, images included
// an image the page names: src="…" or CSS url(…)
const IMAGE_REF = /\bsrc\s*=\s*["']([^"']+)["']|url\(\s*["']?([^"')]+?)["']?\s*\)/gi

/** The upload URL when it is https on figma.com or one of its subdomains, else null. */
export function figmaUrl(url) {
  let u
  try {
    u = new URL(url)
  } catch {
    return null
  }
  const host = u.hostname.toLowerCase()
  return u.protocol === 'https:' && !u.username && !u.password && (host === 'figma.com' || host.endsWith('.figma.com')) ? u : null
}

/** One image as a data URI: a web image by the type it is served as, a local file only when its extension is an image's. */
async function dataUri(ref, dir) {
  const web = ref.startsWith('//') ? `https:${ref}` : ref
  if (/^https?:\/\//i.test(web)) {
    const res = await fetch(web)
    const type = res.headers.get('content-type')?.split(';')[0].trim() ?? ''
    if (!res.ok || !type.startsWith('image/')) throw new Error(`${ref}: ${res.status} ${type || 'no type'}`)
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`
  }
  const file = path.resolve(dir, decodeURI(ref.split(/[?#]/)[0]))
  const type = IMAGE_TYPES[path.extname(file).toLowerCase()]
  if (!type) throw new Error(`${ref}: not an image file`)
  return `data:${type};base64,${fs.readFileSync(file).toString('base64')}`
}

/** The page with every image it names inlined, and srcset dropped so the capture uses src. One that fails stays as is. */
export async function inlineImages(html, dir) {
  const refs = [...new Set([...html.matchAll(IMAGE_REF)].map((m) => (m[1] ?? m[2]).trim()))].filter((r) => !/^(data:|#)/i.test(r))
  const uris = new Map()
  await Promise.all(
    refs.map((ref) =>
      dataUri(ref, dir).then(
        (uri) => uris.set(ref, uri),
        (err) => console.error(`Left as is: ${err.message}`),
      ),
    ),
  )
  return html
    .replace(/\s(srcset|sizes)\s*=\s*("[^"]*"|'[^']*')/gi, '')
    .replace(IMAGE_REF, (whole, a, b) => {
      const ref = (a ?? b).trim()
      return uris.has(ref) ? whole.replace(ref, () => uris.get(ref)) : whole
    })
}

async function main([file, url, ...rest]) {
  if (!file || !url || rest.length) throw new Error(USAGE)
  const target = figmaUrl(url)
  if (!target) throw new Error(`Refused: ${url} is not an https figma.com URL.`)
  if (!/\.html?$/i.test(file)) throw new Error(`Refused: ${file} is not an .html file.`)
  const html = await inlineImages(fs.readFileSync(file, 'utf8'), path.dirname(path.resolve(file)))
  if (Buffer.byteLength(html) > MAX_BYTES) throw new Error(`Refused: ${Math.round(Buffer.byteLength(html) / 1e6)} MB with its images, over Figma's 50 MB.`)
  // no redirect: the page goes to the figma.com URL checked above or nowhere
  const res = await fetch(target, { method: 'POST', headers: { 'content-type': 'text/html' }, body: html, redirect: 'error' })
  const text = await res.text()
  if (!res.ok) throw new Error(`Figma answered ${res.status}: ${text.slice(0, 500)}`)
  console.log(text) // the file URL and the new node ids
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((err) => {
    console.error(err.message)
    process.exit(1)
  })
}
