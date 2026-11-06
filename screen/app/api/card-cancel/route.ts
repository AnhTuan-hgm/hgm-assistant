import { NextResponse } from 'next/server'
import { cardChat } from '@/lib/cards'
import { saveChat } from '@/lib/chats.mjs'
import { rejectForeign } from '@/lib/guard.mjs'
import { findProposal, stepTitle } from '@/lib/proposal.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * His Cancel on a card stays (AnhTuan's Loom, 2026-10-28: "I want to cancel this, but when I go back to it, it is still
 * showing"): the card is marked cancelled on its turn, so the chat, My to-do and the dots drop it, and its agent hears of
 * it with its next turn, so it does not offer it again.
 */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const body = (await req.json().catch(() => ({}))) as { session?: string; chat?: string; proposal?: string }
  const chat = cardChat(body.session, body.chat)
  const p = chat ? findProposal(chat, body.proposal ?? null) : null
  if (!p) return NextResponse.json({ error: 'That card was not found.' }, { status: 404 })
  if (p.ran || p.sent || p.pushed) return NextResponse.json({ error: 'It already went, so it cannot be cancelled.' }, { status: 409 })
  if (!p.cancelled) {
    p.cancelled = new Date().toISOString()
    const what =
      p.kind === 'fix' ? `code change for ${p.repo}`
      : p.kind === 'push' ? `Push live card for ${p.pr}`
      : p.kind === 'step' ? `live step "${stepTitle(p)}"`
      : p.kind === 'command' ? `command "${p.command}" in ${p.folder}`
      : 'Chat draft'
    chat.notes = [...(chat.notes ?? []), `AnhTuan cancelled your ${what}; do not offer it again unless he asks.`]
    saveChat(chat)
  }
  return NextResponse.json({ cancelled: p.cancelled })
}
