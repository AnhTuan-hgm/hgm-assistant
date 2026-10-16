import { NextResponse } from 'next/server'
import { createTask, groupTasks, myTasks, torontoDay } from '@/lib/asana.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** His open Asana tasks, grouped by due day in Toronto, for the Asana view (app/asana). */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  try {
    const today = torontoDay(new Date().toISOString())
    return NextResponse.json({ today, groups: groupTasks(await myTasks(), today) })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 424 })
  }
}

/** `{ name, due? }` (JSON only): a new task for him, from the view's Add a task box. */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'json only' }, { status: 415 })
  const b = (await req.json().catch(() => null)) as { name?: unknown; due?: unknown } | null
  try {
    return NextResponse.json({ gid: await createTask(b?.name, typeof b?.due === 'string' ? b.due : null) })
  } catch (err) {
    const message = (err as Error).message
    return NextResponse.json({ error: message }, { status: message.startsWith('a task name') ? 400 : 424 })
  }
}
