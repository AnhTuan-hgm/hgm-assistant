import { NextResponse } from 'next/server'
import { answered, channelLines } from '@/lib/channel.mjs'
import { rejectForeign } from '@/lib/guard.mjs'
import { recentReports } from '@/lib/reports.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * The latest reports the team made to Sophia (lib/reports.mjs), newest first, for her panel on the AI page. A report a
 * later Send of his answered (lib/channel.mjs answered) comes without its reply buttons.
 */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const lines = channelLines()
  return NextResponse.json({ reports: recentReports(10).map((r) => (r.replies?.length && answered(r, lines) ? { ...r, replies: [] } : r)) })
}
