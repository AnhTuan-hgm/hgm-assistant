import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { pauseTeam, pausedUntil } from '@/lib/pause.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Pause team (lib/pause.mjs): `until`, when the pause ends, '' when the team is at work. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json({ until: pausedUntil() })
}

/** His Pause team 1 hr (JSON only, like the other writes); its button left the tab row on 2026-12-02 (AnhTuan's Loom). */
export async function POST(req: Request) {
  return set(req, true)
}

/** His Resume. */
export async function DELETE(req: Request) {
  return set(req, false)
}

async function set(req: Request, on: boolean) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'json only' }, { status: 415 })
  return NextResponse.json({ until: pauseTeam(on ? undefined : 0) })
}
