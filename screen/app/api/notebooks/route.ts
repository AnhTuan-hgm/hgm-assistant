import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { change, pageHtml, savePage, tree } from '@/lib/notebooks.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * His notebooks (lib/notebooks.mjs), on each agent's Documents tab (components/notebooks.tsx). GET answers `{ tree }`, or
 * with `?page=` that page's body as `{ html }`, which the page cleans before showing (lib/page-html.mjs); POST
 * `{ op, ... }` makes one change (add-notebook, add-section, add-page, rename, remove, move, level) and answers
 * `{ tree, id }`, `id` an add's; PUT `{ page, html }` keeps a page's body as he types.
 */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const page = new URL(req.url).searchParams.get('page')
  if (page === null) return NextResponse.json({ tree: tree() })
  const html = pageHtml(page)
  return html === null ? NextResponse.json({ error: 'no such page' }, { status: 404 }) : NextResponse.json({ html })
}

export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const done = change((await req.json().catch(() => null)) ?? {})
  if (done === null) return NextResponse.json({ error: 'Not saved: it may have just been deleted. Try again.' }, { status: 400 })
  return NextResponse.json({ tree: tree(), id: done === true ? null : done })
}

export async function PUT(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const { page, html } = (await req.json().catch(() => null)) ?? {}
  if (!savePage(page, html)) return NextResponse.json({ error: 'not saved' }, { status: 400 })
  return NextResponse.json({ ok: true })
}
