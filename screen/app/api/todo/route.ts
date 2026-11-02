import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { priorities } from '@/lib/priorities.mjs'
import { myAuto, myDone, myTodo } from '@/lib/todo.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * What the AI team waits on him for (lib/todo.mjs), newest first. `?order=1` (his to-do page, and My to-do on the AI
 * page) adds Sophia's order for it (lib/priorities.mjs), which a changed list starts in the background, the lines he
 * ticked done lately, and the code changes that ran on their own (`auto`); the sidebar's count does not ask for them.
 */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const items = myTodo()
  if (!new URL(req.url).searchParams.has('order')) return NextResponse.json({ items })
  return NextResponse.json({ items, priorities: priorities(items), done: myDone(), auto: myAuto() })
}
