import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { pushListed, review } from '@/lib/review.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** The Review list on the AI page (lib/review.mjs): every open PR in the team's repos, oldest first; `?fresh=1` reads again. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  try {
    return NextResponse.json(await review({ fresh: new URL(req.url).searchParams.has('fresh') }))
  } catch (e) {
    return NextResponse.json({ error: `GitHub: ${(e as Error).message}` }, { status: 424 })
  }
}

/** His Push live on one listed PR: the same check and merge as a Push live card (lib/push.mjs). */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const body = (await req.json().catch(() => ({}))) as { pr?: string }
  try {
    return NextResponse.json({ pushed: await pushListed(String(body.pr ?? '')) })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 409 })
  }
}
