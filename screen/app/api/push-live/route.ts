import { NextResponse } from 'next/server'
import { brainForChat, getBrain, pushingNow } from '@/lib/brain.mjs'
import { post } from '@/lib/channel.mjs'
import { getChat, saveChat } from '@/lib/chats.mjs'
import { rejectForeign } from '@/lib/guard.mjs'
import { findProposal } from '@/lib/proposal.mjs'
import { prInfo, pushLive, settleCard } from '@/lib/push.mjs'
import { shotsOf } from '@/lib/review.mjs'
import { TZ } from '@/lib/settings.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// The only way a merge happens from the screen: AnhTuan's tap on a Push live card (lib/push.mjs). The PR always comes
// from the card the brain stored on the turn, never from the request. `session` is the chat page's, `chat` My to-do's.
function lookup(session: string | null, chatId: string | null, id: string | null) {
  const chat = session ? getBrain(session)?.chat : chatId ? (brainForChat(chatId)?.chat ?? getChat(chatId)) : null
  if (!chat) return { error: NextResponse.json({ error: 'This screen session ended. Reload the page.' }, { status: 404 }) }
  const proposal = findProposal(chat, id)
  if (proposal?.kind !== 'push') return { error: NextResponse.json({ error: 'That card was not found.' }, { status: 404 }) }
  return { chat, proposal }
}

/**
 * The PR as GitHub has it now: title, state, its screenshots, and where it touches a booking or money flow. One merged or closed outside
 * the card is stamped on it (lib/push.mjs settleCard), on the chat as it is once GitHub has answered, so a turn saved
 * meanwhile is not written over. With it, the card's pre-approval (lib/brain.mjs pushWhenDone): whether the server is
 * pushing it now, or why it did not. A pre-approved card nobody is pushing, with neither, was cut off by a restart: an
 * ordinary Push live card again.
 */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const q = new URL(req.url).searchParams
  const find = () => lookup(q.get('session'), q.get('chat'), q.get('proposal'))
  const found = find()
  if (found.error) return found.error
  try {
    const { body, ...info } = await prInfo(found.proposal.pr)
    const now = find()
    const p = now.proposal
    if (!now.error) {
      const settled = settleCard(p, info)
      const cut = Boolean(p.preapproved && !p.pushed && !p.notPushed && !pushingNow(p.id))
      if (cut) p.notPushed = 'The screen restarted before it was pushed live.'
      if (settled || cut) saveChat(now.chat)
    }
    // its screenshots as the Review list shows them, never the body itself
    return NextResponse.json({ ...info, shots: shotsOf(body), pushed: p?.pushed ?? null, preapproved: p?.preapproved ?? null, notPushed: p?.notPushed ?? null, pushing: Boolean(p && pushingNow(p.id)) })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 424 })
  }
}

export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const body = (await req.json().catch(() => ({}))) as { session?: string; chat?: string; proposal?: string }
  const found = lookup(body.session ?? null, body.chat ?? null, body.proposal ?? null)
  if (found.error) return found.error
  if (found.proposal.pushed) return NextResponse.json({ pushed: found.proposal.pushed })
  if (pushingNow(found.proposal.id)) return NextResponse.json({ error: 'It is being pushed live now, as you pre-approved.' }, { status: 409 })
  try {
    const pushed = await pushLive(found.proposal.pr)
    found.proposal.pushed = pushed
    // the chat's agent hears of it with its next turn, like his Run and Send (lib/brain.mjs, withNotes)
    const at = new Date(pushed.mergedAt).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' })
    found.chat.notes = [...(found.chat.notes ?? []), `AnhTuan tapped Push live on ${found.proposal.pr} at ${at}. ${pushed.said}`]
    saveChat(found.chat)
    // and every other agent with theirs, on the Team channel (lib/channel.mjs)
    post({ agent: found.chat.agent ?? '', text: `AnhTuan pushed live "${found.proposal.title || found.proposal.pr}". ${pushed.said}`, link: found.proposal.pr, chat: found.chat.id })
    return NextResponse.json({ pushed })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 409 })
  }
}
