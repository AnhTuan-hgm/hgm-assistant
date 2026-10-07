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
  const { session } = (await req.json()) as { session?: string }
  if (session) closeBrain(session)
  return NextResponse.json({ ok: true })
}
