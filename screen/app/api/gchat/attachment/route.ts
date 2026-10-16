import { NextResponse } from 'next/server'
import { attachment } from '@/lib/gchat.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const IMAGES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']

/** `?message=spaces/…/messages/…&index=0`: an image shown in the page, any other file as a download. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const q = new URL(req.url).searchParams
  try {
    const file = await attachment(q.get('message') ?? '', Number(q.get('index') ?? 0))
    if (!file) return NextResponse.json({ error: 'nothing to download: open it in Google Chat' }, { status: 404 })
    const image = IMAGES.includes(file.type)
    return new Response(file.body, {
      headers: {
        'content-type': image ? file.type : 'application/octet-stream',
        'x-content-type-options': 'nosniff',
        'cache-control': 'private, max-age=3600',
        ...(image ? {} : { 'content-disposition': `attachment; filename="${encodeURIComponent(file.name)}"` }),
      },
    })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 })
  }
}
