import { NextResponse } from 'next/server'
import { accountList, pickAccount } from '@/lib/account.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** The Claude accounts the team can run on, each with whether its token is in the Keychain, and the one in use (lib/account.mjs). */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json(accountList())
}

/**
 * His pick in the menu beside Pause team (AnhTuan in Olivia's chat, 2026-11-24): `{ id }`, an account of settings.json
 * `claudeAccounts` whose token is in the Keychain; kept in his data folder's account.json, settings.json never written. JSON
 * only, like the other writes.
 */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'json only' }, { status: 415 })
  const { id } = await req.json().catch(() => ({}))
  const out = pickAccount(id)
  return NextResponse.json(out, { status: 'error' in out ? 400 : 200 })
}
