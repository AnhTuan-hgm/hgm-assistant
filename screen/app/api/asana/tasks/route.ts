import { NextResponse } from 'next/server'
import { groupTasks, myTasks, torontoDay } from '@/lib/asana.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** His open Asana tasks, grouped by due day in Toronto, for the Asana view (app/asana). Read only. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  try {
    const today = torontoDay(new Date().toISOString())
    return NextResponse.json({ today, groups: groupTasks(await myTasks(), today) })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 })
  }
}
