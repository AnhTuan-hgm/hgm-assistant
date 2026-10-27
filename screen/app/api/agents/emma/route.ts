import { NextResponse } from 'next/server'
import { emmaInbox, watchEmma } from '@/lib/emma.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Emma's to-do (lib/emma.mjs); `?fresh=1` is Check now: she reads at once. Answers at once, `working` while she reads. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  let error = ''
  if (new URL(req.url).searchParams.has('fresh')) await watchEmma({ force: true }).catch((err: Error) => (error = err.message))
  const inbox = emmaInbox()
  return NextResponse.json(error ? { ...inbox, error } : inbox)
}
