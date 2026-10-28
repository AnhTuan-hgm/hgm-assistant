import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { readOrder, setOrder } from '@/lib/order.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** The order he dragged each agent's lines into (lib/order.mjs), for the AI page. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json({ order: readOrder() })
}

/** `{ agent, keys }` (JSON only): his drop on an agent's Handed to or To-do, their lines top first. */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'json only' }, { status: 415 })
  const b = (await req.json().catch(() => null)) as { agent?: unknown; keys?: unknown } | null
  try {
    setOrder(b?.agent, b?.keys)
    return NextResponse.json({ ok: true })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 })
  }
}
