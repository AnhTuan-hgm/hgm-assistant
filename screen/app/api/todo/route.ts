import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { myTodo } from '@/lib/todo.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** What the AI team waits on him for (lib/todo.mjs), newest first. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json({ items: myTodo() })
}
