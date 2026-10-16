import fs from 'node:fs'
import { Readable } from 'node:stream'
import { NextResponse } from 'next/server'
import { toText } from '@/lib/convert.mjs'
import { rejectForeign } from '@/lib/guard.mjs'
import { LIMIT, inline, kindOf, newUpload, storeBody, typeOf, uploadPath } from '@/lib/media.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const FORMATS = 'images (PNG, JPEG, GIF, WebP), videos (MP4, MOV, WebM) and documents (PDF, TXT, MD, CSV, TSV, JSON, Word, RTF, ODT, Excel, PowerPoint)'

/**
 * The file itself as the body, its type as Content-Type and its name, URI-encoded, as X-File-Name. Office files get
 * their text twin here (lib/convert.mjs), before the answer, so it is there when the message goes. Answers `{ id, kind }`.
 */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  let name = ''
  try {
    name = decodeURIComponent(req.headers.get('x-file-name') ?? '')
  } catch {}
  const upload = newUpload(req.headers.get('content-type'), name)
  if (!upload) return NextResponse.json({ error: `the screen takes ${FORMATS}` }, { status: 415 })
  const length = Number(req.headers.get('content-length') ?? 0)
  const tooLarge = NextResponse.json({ error: `over ${LIMIT[upload.kind as keyof typeof LIMIT] / 2 ** 20} MB` }, { status: 413 })
  if (length > upload.limit) return tooLarge
  if (!req.body) return NextResponse.json({ error: 'empty' }, { status: 400 })
  try {
    await storeBody(req.body, upload)
  } catch (err) {
    const message = (err as Error).message
    return message === 'too large' ? tooLarge : NextResponse.json({ error: message }, { status: 400 })
  }
  if (upload.kind === 'doc') await toText(upload.file)
  return NextResponse.json({ id: upload.id, kind: upload.kind })
}

/**
 * `?id=` streams an upload back: images and video for the thumbnails, a PDF or text file to read in the browser (text
 * always as text/plain), any other document as a download. nosniff keeps the browser to the type given.
 */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const id = new URL(req.url).searchParams.get('id') ?? ''
  const file = uploadPath(id)
  if (!file || !fs.existsSync(file)) return NextResponse.json({ error: 'not found' }, { status: 404 })
  const type = typeOf(id) ?? 'application/octet-stream'
  const text = kindOf(id) === 'doc' && type !== 'application/pdf' && inline(id)
  const body = Readable.toWeb(fs.createReadStream(file)) as ReadableStream
  return new Response(body, {
    headers: {
      'content-type': text ? 'text/plain; charset=utf-8' : type,
      'x-content-type-options': 'nosniff',
      'cache-control': 'private, max-age=31536000, immutable',
      ...(inline(id) ? {} : { 'content-disposition': `attachment; filename="${id}"` }),
    },
  })
}
