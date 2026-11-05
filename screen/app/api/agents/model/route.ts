import { NextResponse } from 'next/server'
import { pickEffort, pickModel, teamEfforts, teamModels } from '@/lib/agents.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Each agent's model and Thinking effort as their next turn gets them (lib/agents.mjs modelFor, effortFor), for the menus in
 * their Job description; an effort of '' is Default.
 */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json({ models: teamModels(), efforts: teamEfforts() })
}

/**
 * His pick in an agent's Job description (AnhTuan's Looms, 2026-11-05): `{ agent, model }`, a known agent id and one of
 * MODELS only, or `{ agent, effort }`, one of EFFORTS or '' for Default; kept in his data folder's models.json, and
 * settings.json is never written. JSON only, like the other writes.
 */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'json only' }, { status: 415 })
  const { agent, model, effort } = await req.json().catch(() => ({}))
  const out = effort === undefined ? pickModel(agent, model) : pickEffort(agent, effort)
  return NextResponse.json(out, { status: 'error' in out ? 400 : 200 })
}
