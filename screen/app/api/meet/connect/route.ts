import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { REDIRECT, authUrl } from '@/lib/meet.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Starts the one Meet consent on localhost (see REDIRECT): a state cookie against forged callbacks, then Google's page. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  if (new URL(req.url).host !== 'localhost:2222') return NextResponse.redirect('http://localhost:2222/api/meet/connect')
  const state = crypto.randomUUID()
  const res = NextResponse.redirect(authUrl(REDIRECT, state))
  res.cookies.set('hgm-meet-state', state, { httpOnly: true, sameSite: 'lax', path: '/api/meet', maxAge: 600 })
  return res
}
