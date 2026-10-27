import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { recentReports } from '@/lib/reports.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** The latest reports the team made to Sophia (lib/reports.mjs), newest first, for her panel on the AI page. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json({ reports: recentReports(10) })
}
