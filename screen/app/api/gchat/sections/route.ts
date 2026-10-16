import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { createSection, deleteSection, listSections, moveSection, placeSpace, renameSection } from '@/lib/sections.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const body = async (req: Request): Promise<Record<string, unknown> | null> => {
  try {
    const b = await req.json()
    return typeof b === 'object' && b !== null ? b : null
  } catch {
    return null
  }
}
// Every change answers with all the sections, in order, so the page just shows what it gets back.
const reply = (sections: unknown) => (sections ? NextResponse.json({ sections }) : NextResponse.json({ error: 'no such section' }, { status: 404 }))

export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return reply(listSections())
}

/** `{ name }` adds a section above Hidden. */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return reply(createSection((await body(req))?.name))
}

/** `{ id, name }` renames a section; `{ id, target, after? }` moves it next to another. */
export async function PATCH(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const b = await body(req)
  if (typeof b?.id !== 'string') return NextResponse.json({ error: 'nothing to change' }, { status: 400 })
  if (typeof b.target === 'string') return reply(moveSection(b.id, b.target, b.after === true))
  return reply(renameSection(b.id, b.name))
}

/** `{ id }` deletes a section; its spaces go back to Other. */
export async function DELETE(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const b = await body(req)
  return reply(typeof b?.id === 'string' ? deleteSection(b.id) : null)
}

/** `{ space, section, target?, after? }` puts a space in that section (next to `target`, else at the top); `section: null` is Other. */
export async function PUT(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const b = await body(req)
  const section = b?.section
  const ok = typeof b?.space === 'string' && (section === null || typeof section === 'string')
  return reply(ok ? placeSpace(b.space as string, section as string | null, typeof b.target === 'string' ? b.target : null, b.after === true) : null)
}
