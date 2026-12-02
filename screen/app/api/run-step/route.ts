import { NextResponse } from 'next/server'
import { account, onOwnAccount } from '@/lib/account.mjs'
import { cardChat } from '@/lib/cards'
import { firstUrl, post } from '@/lib/channel.mjs'
import { saveChat } from '@/lib/chats.mjs'
import { rejectForeign } from '@/lib/guard.mjs'
import { findProposal, stepTitle } from '@/lib/proposal.mjs'
import { report } from '@/lib/reports.mjs'
import { inFlight } from '@/lib/restart.mjs'
import { CLAUDE_ACCOUNTS, TZ } from '@/lib/settings.mjs'
import { runStep, stepRefusal } from '@/lib/steps.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * His tap on Run on a Run step card (lib/steps.mjs): the only way a live step runs from the screen. The step comes from the
 * card the brain stored on the turn, never from the request, and runs once: `ran` is saved before it starts, so a second
 * tap, or a restart mid-way, never runs it again. What came back stays on the card; the chat's agent hears of it with its
 * next turn, and Sophia gets it as a report (AnhTuan, 2026-10-30: "everything is keep Sophia in the loop").
 * `session` is the chat page's, `chat` My to-do's.
 */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const body = (await req.json().catch(() => ({}))) as { session?: string; chat?: string; proposal?: string }
  const chat = cardChat(body.session, body.chat)
  const p = chat ? findProposal(chat, body.proposal ?? null) : null
  if (!chat || p?.kind !== 'step') return NextResponse.json({ error: 'That card was not found.' }, { status: 404 })
  if (p.ran) return NextResponse.json({ ran: p.ran, result: p.result ?? null })
  if (p.cancelled) return NextResponse.json({ error: 'This step was cancelled.' }, { status: 409 })
  const why = stepRefusal(p)
  if (why) return NextResponse.json({ error: why }, { status: 409 })
  // An env value or SQL goes through a claude.ai connector, which only his own Claude account has (lib/account.mjs); the
  // card stays unrun, so he can switch back and tap Run again.
  if (['netlify-env', 'supabase-sql'].includes(p.step) && !onOwnAccount())
    return NextResponse.json({ error: `The team runs on ${account()?.name}'s Claude account, which has no Netlify or Supabase: pick ${CLAUDE_ACCOUNTS[0]?.name} in the Claude menu at the tab row's right end, then Run again.` }, { status: 409 })
  p.ran = new Date().toISOString()
  saveChat(chat)
  let result: { ok: boolean; said: string }
  try {
    result = await inFlight(() => runStep(p)) // no self-restart cuts it short (lib/restart.mjs)
  } catch (e) {
    result = { ok: false, said: (e as Error).message }
  }
  p.result = { ...result, at: new Date().toISOString() }
  const at = new Date(p.ran).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' })
  const line = `AnhTuan tapped Run on the live step "${stepTitle(p)}" at ${at}. ${result.ok ? 'It went through' : 'It did not go through'}: ${result.said}`
  chat.notes = [...(chat.notes ?? []), line]
  saveChat(chat)
  if (chat.agent && chat.agent !== 'sophia') report({ agent: chat.agent, asked: `Run step: ${stepTitle(p)}`, said: line, chat: chat.id })
  else post({ agent: chat.agent ?? '', text: line, link: firstUrl(result.said), chat: chat.id }) // a report is on the Team channel already (lib/channel.mjs)
  return NextResponse.json({ ran: p.ran, result: p.result })
}
