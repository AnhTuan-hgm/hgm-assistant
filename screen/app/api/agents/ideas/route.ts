import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { decide, ideas } from '@/lib/ideas.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Olivia's portal ideas (lib/ideas.mjs); `?fresh=1` has her write new ones. Answers at once, `writing` while she works. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json(ideas({ fresh: new URL(req.url).searchParams.has('fresh') }))
}

/** `{ title, verdict }` (JSON only): his Approve (`approve`, to Leo) or Not now (`later`, hidden 30 days) on one idea. */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'json only' }, { status: 415 })
  const b = (await req.json().catch(() => null)) as { title?: unknown; verdict?: unknown } | null
  try {
    decide(b?.title, b?.verdict)
    return NextResponse.json({ ok: true })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 })
  }
}
