import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { ideas } from '@/lib/ideas.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Olivia's portal ideas (lib/ideas.mjs); `?fresh=1` has her write new ones. Answers at once, `writing` while she works. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json(ideas({ fresh: new URL(req.url).searchParams.has('fresh') }))
}
