import { NextResponse } from 'next/server'
import { listChats } from '@/lib/chats.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json({ chats: listChats() })
}
