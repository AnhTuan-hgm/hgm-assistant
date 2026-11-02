import { NextResponse } from 'next/server'
import { channelLines } from '@/lib/channel.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** The Team channel's last 48 hours, newest first (lib/channel.mjs), for its tile on the AI page. Read only: nobody posts. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json({ lines: channelLines() })
}
