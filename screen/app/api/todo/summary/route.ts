import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { daySummary } from '@/lib/summary.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** His work summary for yesterday and today (lib/summary.mjs); `?fresh=1` (his Refresh) has Sophia make it again. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json(daySummary({ force: new URL(req.url).searchParams.has('fresh') }))
}
