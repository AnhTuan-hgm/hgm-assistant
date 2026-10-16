import { NextResponse } from 'next/server'
import { addComment, taskDetail, updateTask } from '@/lib/asana.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** `?gid=…`: one task with its notes, subtasks and comments. */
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

// Changes come only from his taps in the Asana view; JSON only, so another site cannot post a form here.
const json = async (req: Request) =>
  req.headers.get('content-type')?.startsWith('application/json') ? ((await req.json().catch(() => null)) as Record<string, unknown> | null) : null
const failed = (err: unknown) => {
  const message = (err as Error).message
  return NextResponse.json({ error: message }, { status: /^(not an Asana|nothing to change|a comment)/.test(message) ? 400 : 502 })
}

/** `{ gid, completed?, due? }`: done or not (a subtask too), and/or a due day "YYYY-MM-DD" or null for none. */
export async function PATCH(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const b = await json(req)
  if (!b) return NextResponse.json({ error: 'json only' }, { status: 415 })
  try {
    return NextResponse.json({ task: await updateTask(b.gid, { completed: b.completed as boolean | undefined, due: b.due as string | null | undefined }) })
  } catch (err) {
    return failed(err)
  }
}

/** `{ gid, comment }`: his comment on the task. */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const b = await json(req)
  if (!b) return NextResponse.json({ error: 'json only' }, { status: 415 })
  try {
    return NextResponse.json({ comment: await addComment(b.gid, b.comment) })
  } catch (err) {
    return failed(err)
  }
}
