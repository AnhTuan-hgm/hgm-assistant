import { NextResponse } from 'next/server'
import { cardChat } from '@/lib/cards'
import { commandRefusal, runCommand } from '@/lib/command.mjs'
import { firstUrl, post } from '@/lib/channel.mjs'
import { saveChat } from '@/lib/chats.mjs'
import { rejectForeign } from '@/lib/guard.mjs'
import { commandTitle, findProposal } from '@/lib/proposal.mjs'
import { report } from '@/lib/reports.mjs'
import { inFlight } from '@/lib/restart.mjs'
import { TZ } from '@/lib/settings.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * His Agree on a run-command card (lib/command.mjs): one shell command, run once on the server in its folder, with the
 * tail of its output kept on the card. The command comes from the card the brain stored on the turn, never from the
 * request; `ran` is saved before it starts, so a second tap or a restart never runs it again. The chat's agent hears what
 * came back with its next turn, and the run is logged on the Team channel (a report, or the channel itself for Sophia).
 */
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const body = (await req.json().catch(() => ({}))) as { session?: string; chat?: string; proposal?: string }
  const chat = cardChat(body.session, body.chat)
  const p = chat ? findProposal(chat, body.proposal ?? null) : null
  if (!chat || p?.kind !== 'command') return NextResponse.json({ error: 'That card was not found.' }, { status: 404 })
  if (p.ran) return NextResponse.json({ ran: p.ran, result: p.result ?? null })
  if (p.cancelled) return NextResponse.json({ error: 'This command was cancelled.' }, { status: 409 })
  const why = commandRefusal(p)
  if (why) return NextResponse.json({ error: why }, { status: 409 })
  p.ran = new Date().toISOString()
  saveChat(chat)
  let result: { ok: boolean; code?: number; said: string; tail?: string }
  try {
    result = await inFlight(() => runCommand(p)) // no self-restart cuts it short (lib/restart.mjs)
  } catch (e) {
    result = { ok: false, said: (e as Error).message }
  }
  p.result = { ...result, at: new Date().toISOString() }
  const at = new Date(p.ran).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' })
  const line = `AnhTuan agreed to run "${p.command}" in ${p.folder} at ${at}. ${result.ok ? 'It went through' : 'It did not go through'}: ${result.said}`
  const tail = result.tail ? `\nOutput, last lines:\n${result.tail}` : ''
  chat.notes = [...(chat.notes ?? []), `${line}${tail}`]
  saveChat(chat)
  if (chat.agent && chat.agent !== 'sophia') report({ agent: chat.agent, asked: commandTitle(p), said: line, chat: chat.id })
  else post({ agent: chat.agent ?? '', text: line, link: firstUrl(p.command), chat: chat.id }) // a report is on the Team channel already (lib/channel.mjs)
  return NextResponse.json({ ran: p.ran, result: p.result })
}
