import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { transcribe } from '@/lib/stt'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const audio = await req.blob()
  if (!audio.size || audio.size > 10_000_000) return NextResponse.json({ error: 'audio must be 1 byte to 10 MB' }, { status: 400 })
  return transcribe(audio, new URL(req.url).searchParams.get('lang') === 'vi' ? 'vi' : 'en')
}
