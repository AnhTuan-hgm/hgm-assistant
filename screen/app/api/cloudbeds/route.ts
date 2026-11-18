import { NextResponse } from 'next/server'
import { cloudbeds } from '@/lib/cloudbeds.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * The Cloudbeds Template tab (lib/cloudbeds.mjs): what waits on him for the template, PROGRESS.md on main, its PRs and the
 * Team channel's lines about it. GitHub's own errors come back in `progress.error` and `prs.error`.
 */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  try {
    return NextResponse.json(await cloudbeds())
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
