import { NextResponse } from 'next/server'
import { dailyUpdate, sendDaily } from '@/lib/daily.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * His daily update on Sophia's Daily update tab, or a phone's Summary: her 10 AM Daily report card's draft (lib/daily.mjs).
 * Reading writes nothing; `?fresh=1` (his Refresh) has Sophia write it again.
 */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json(dailyUpdate({ force: new URL(req.url).searchParams.has('fresh') }))
}

/** His tap on Send: `{ text }` as the box shows it, to Client Websites only (the space is fixed on the server), through the card, so it goes once. */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const body = (await req.json().catch(() => ({}))) as { text?: unknown }
  try {
    return NextResponse.json({ sent: await sendDaily(typeof body.text === 'string' ? body.text : '') })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 409 })
  }
}
