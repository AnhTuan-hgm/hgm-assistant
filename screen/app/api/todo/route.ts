import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { priorities } from '@/lib/priorities.mjs'
import { myTodo } from '@/lib/todo.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * What the AI team waits on him for (lib/todo.mjs), newest first. `?order=1` (his to-do page) adds Sophia's order for
 * it (lib/priorities.mjs), which a changed list starts in the background; the sidebar's count does not ask for it.
 */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const items = myTodo()
  if (!new URL(req.url).searchParams.has('order')) return NextResponse.json({ items })
  return NextResponse.json({ items, priorities: priorities(items) })
}
