import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { teamOrbit } from '@/lib/orbit.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** The TEAM orbit: his photo and the people he has DMs with, who is waiting on him and who wrote just now. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  try {
    return NextResponse.json(await teamOrbit())
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 424 })
  }
}
