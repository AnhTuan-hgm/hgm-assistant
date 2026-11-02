import { NextResponse } from 'next/server'
import { refreshTodo } from '@/lib/already.mjs'
import { rejectForeign } from '@/lib/guard.mjs'
import { priorities } from '@/lib/priorities.mjs'
import { myAuto, myDone, myTodo } from '@/lib/todo.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * What the AI team waits on him for (lib/todo.mjs), newest first. `?order=1` (his to-do page, and My to-do on the AI
 * page) adds Sophia's order for it (lib/priorities.mjs), which a changed list starts in the background, the lines he
 * ticked done lately, the code changes that ran on their own (`auto`) and where Refresh stands (lib/already.mjs), which
 * `&refresh=1`, his tap on it, starts; the sidebar's count does not ask for them. Answers at once (a long request would
 * hit the tunnel's 100 s limit): the page asks again while `refresh.working`.
 */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const q = new URL(req.url).searchParams
  const refresh = q.has('order') ? refreshTodo({ fresh: q.has('refresh') }) : null
  const items = myTodo()
  if (!refresh) return NextResponse.json({ items })
  return NextResponse.json({ items, priorities: priorities(items), done: myDone(), auto: myAuto(), refresh })
}
