import fs from 'node:fs'
import { Readable } from 'node:stream'
import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { LIMIT, newUpload, storeBody, typeOf, uploadPath } from '@/lib/media.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** The file itself as the body, its type as Content-Type (an image or a video). Answers `{ id, kind }`. */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const upload = newUpload(req.headers.get('content-type'))
  if (!upload) return NextResponse.json({ error: 'only images (PNG, JPEG, GIF, WebP) and videos (MP4, MOV, WebM)' }, { status: 415 })
  const length = Number(req.headers.get('content-length') ?? 0)
  const tooLarge = NextResponse.json({ error: `over ${LIMIT[upload.kind as 'image' | 'video'] / 2 ** 20} MB` }, { status: 413 })
  if (length > upload.limit) return tooLarge
  if (!req.body) return NextResponse.json({ error: 'empty' }, { status: 400 })
  try {
    await storeBody(req.body, upload)
  } catch (err) {
    const message = (err as Error).message
    return message === 'too large' ? tooLarge : NextResponse.json({ error: message }, { status: 400 })
  }
  return NextResponse.json({ id: upload.id, kind: upload.kind })
}

/** `?id=` streams an upload back, for the thumbnails in a chat. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const id = new URL(req.url).searchParams.get('id') ?? ''
  const file = uploadPath(id)
  if (!file || !fs.existsSync(file)) return NextResponse.json({ error: 'not found' }, { status: 404 })
  const body = Readable.toWeb(fs.createReadStream(file)) as ReadableStream
  return new Response(body, { headers: { 'content-type': typeOf(id), 'cache-control': 'private, max-age=31536000, immutable' } })
}
