import { NextResponse } from 'next/server'
import { createBrain, closeBrain } from '@/lib/brain.mjs'
import { rejectForeign } from '@/lib/guard'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const denied = rejectForeign(req)
  if (denied) return denied
  return NextResponse.json({ session: createBrain() })
}

export async function DELETE(req: Request) {
  const denied = rejectForeign(req)
  if (denied) return denied
  let body: unknown
  try {
    body = await req.json()
  } catch {
    body = undefined
  }
  if (typeof body !== 'object' || body === null) return NextResponse.json({ error: 'invalid json' }, { status: 400 })
  const { session } = body as { session?: string }
  if (session) closeBrain(session)
  return NextResponse.json({ ok: true })
}
