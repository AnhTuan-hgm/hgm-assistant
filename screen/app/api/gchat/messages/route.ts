import { NextResponse } from 'next/server'
import { listMessages } from '@/lib/gchat.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** `?space=spaces/…`: its latest messages, oldest first. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const space = new URL(req.url).searchParams.get('space') ?? ''
  try {
    return NextResponse.json({ messages: await listMessages(space) })
  } catch (err) {
    const message = (err as Error).message
    return NextResponse.json({ error: message }, { status: message.startsWith('not a Chat') ? 400 : 502 })
  }
}
