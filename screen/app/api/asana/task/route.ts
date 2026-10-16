import { NextResponse } from 'next/server'
import { taskDetail } from '@/lib/asana.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** `?gid=…`: one task with its notes and comments. Read only. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  try {
    return NextResponse.json({ task: await taskDetail(new URL(req.url).searchParams.get('gid') ?? '') })
  } catch (err) {
    const message = (err as Error).message
    return NextResponse.json({ error: message }, { status: message.startsWith('not an Asana') ? 400 : 502 })
  }
}
