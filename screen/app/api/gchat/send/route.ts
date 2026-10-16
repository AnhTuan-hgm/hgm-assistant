import fs from 'node:fs'
import { NextResponse } from 'next/server'
import { postMessage, uploadAttachment } from '@/lib/gchat.mjs'
import { rejectForeign } from '@/lib/guard.mjs'
import { typeOf, uploadPath } from '@/lib/media.mjs'
import { MAX_TEXT } from '@/lib/proposal.mjs'

export const runtime = 'nodejs'

const SPACE = /^spaces\/[A-Za-z0-9_-]+$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const MAX_FILES = 10
const CHAT_MAX = 200 * 2 ** 20 // Google's attachment limit

/**
 * `{ space, text, requestId, uploads? }`: post what AnhTuan typed in the Chat view's reply box (app/gchat), as him, with
 * the files he attached there (screen upload ids, `{ id, name }`). The second way a message leaves the hub, beside his
 * tap on a brain's draft card (app/api/chat-send); the brain can use neither. JSON only, so another site cannot send a
 * form here; requestId makes a double tap post once.
 */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'json only' }, { status: 415 })
  const b = (await req.json().catch(() => null)) as { space?: unknown; text?: unknown; requestId?: unknown; uploads?: unknown } | null
  const space = typeof b?.space === 'string' ? b.space : ''
  const text = typeof b?.text === 'string' ? b.text.trim() : ''
  const requestId = typeof b?.requestId === 'string' ? b.requestId : ''
  const uploads = Array.isArray(b?.uploads) ? (b.uploads as { id?: unknown; name?: unknown }[]) : []
  if (!SPACE.test(space) || !UUID.test(requestId) || uploads.length > MAX_FILES) return NextResponse.json({ error: 'bad request' }, { status: 400 })
  if (text.length > MAX_TEXT || (!text && !uploads.length)) return NextResponse.json({ error: `1 to ${MAX_TEXT} characters` }, { status: 400 })
  const files = uploads.map((u) => {
    const id = typeof u?.id === 'string' ? u.id : ''
    const file = uploadPath(id) // null unless it is exactly an upload id, so never a path out of the uploads folder
    const name = typeof u?.name === 'string' && u.name.trim() ? u.name.trim().slice(0, 200) : id
    return file && fs.existsSync(file) ? { id, file, name, size: fs.statSync(file).size } : null
  })
  if (files.some((f) => !f)) return NextResponse.json({ error: 'an attachment is missing; attach it again' }, { status: 400 })
  const big = files.find((f) => f!.size > CHAT_MAX)
  if (big) return NextResponse.json({ error: `${big.name} is over 200 MB, the most Google Chat takes` }, { status: 413 })
  try {
    const attachment = []
    for (const f of files) attachment.push(await uploadAttachment(space, f!.file, f!.name, typeOf(f!.id) ?? 'application/octet-stream'))
    return NextResponse.json({ sent: await postMessage(space, text, requestId, attachment) })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 424 })
  }
}
