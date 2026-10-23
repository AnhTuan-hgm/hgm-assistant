import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { markSeen, teamOrbit } from '@/lib/orbit.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** The TEAM orbit: his photo and the people he has DMs with, who is waiting on him and who wrote just now. `?fresh=1` reads Chat again; without it the last read answers at once. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  try {
    return NextResponse.json(await teamOrbit({ fresh: new URL(req.url).searchParams.has('fresh') }))
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 424 })
  }
}

/** `{ space, time }`: he opened that person; what they sent up to `time` stops counting as waiting. */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'json only' }, { status: 415 })
  const b = (await req.json().catch(() => null)) as { space?: unknown; time?: unknown } | null
  return markSeen(b?.space, b?.time) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'bad request' }, { status: 400 })
}
