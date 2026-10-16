import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { newMeetLink } from '@/lib/meet.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** POST: a fresh Meet link for the reply box, or 409 `{ connect }` before the one Meet sign-in. Sends nothing. */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  try {
    return NextResponse.json({ link: await newMeetLink() })
  } catch (err) {
    const message = (err as Error).message
    if (message === 'not connected') return NextResponse.json({ connect: 'http://localhost:2222/api/meet/connect' }, { status: 409 })
    return NextResponse.json({ error: message }, { status: 424 })
  }
}
