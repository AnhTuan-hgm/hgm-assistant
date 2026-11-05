import { NextResponse } from 'next/server'
import { pickModel, teamModels } from '@/lib/agents.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Each agent's model as their next turn gets it (lib/agents.mjs modelFor), for the menu in their Job description. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json({ models: teamModels() })
}

/**
 * His pick in an agent's Job description (AnhTuan's Loom, 2026-11-05): `{ agent, model }`, a known agent id and one of
 * MODELS only, kept in his data folder's models.json; settings.json is never written. JSON only, like the other writes.
 */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'json only' }, { status: 415 })
  const { agent, model } = await req.json().catch(() => ({}))
  const out = pickModel(agent, model)
  return NextResponse.json(out, { status: 'error' in out ? 400 : 200 })
}
