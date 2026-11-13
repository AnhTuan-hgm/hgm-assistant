import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { botStatus, startBot, stopBot } from '@/lib/meet-bot.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * An agent in a Google Meet, listening only (lib/meet-bot.mjs). GET: the bot's status and newest lines. POST
 * `{ agent, url }`: that agent joins the meet.google.com link as a guest; 400 for anything else, 409 while another call is
 * live. DELETE: it leaves. Each answers `{ bot }`.
 */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json(botStatus())
}

export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const { agent, url } = await req.json().catch(() => ({}))
  const started = startBot(agent, url)
  if ('error' in started) return NextResponse.json({ error: started.error }, { status: 'busy' in started ? 409 : 400 })
  return NextResponse.json(started)
}

export async function DELETE(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json(stopBot())
}
