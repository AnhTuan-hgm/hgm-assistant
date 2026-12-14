import { NextResponse } from 'next/server'
import { brainForChat, getBrain } from '@/lib/brain.mjs'
import { post } from '@/lib/channel.mjs'
import { getChat, saveChat } from '@/lib/chats.mjs'
import { alreadyDone } from '@/lib/dismissed.mjs'
import { closeSpace } from '@/lib/emma.mjs'
import { describeSpace, membersOf, sendDraft, uploadAttachment } from '@/lib/gchat.mjs'
import { rejectForeign } from '@/lib/guard.mjs'
import { findMentions } from '@/lib/mentions.mjs'
import { findProposal, shotFile } from '@/lib/proposal.mjs'
import { shotBytes } from '@/lib/review.mjs'
import { TZ } from '@/lib/settings.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// The only way a Google Chat message leaves the hub: AnhTuan's tap on a draft card. The space always comes from the
// draft the brain stored on the turn, never from the request; the text is whatever the card shows when he taps.

// `chat`: a card on My to-do (app/todo/page.tsx). Sending needs no brain: the live chat when a page has it open, so the
// brain's next save keeps the sent mark, else the saved one.
function lookup(session: string | null, chatId: string | null, id: string | null) {
  const chat = session ? getBrain(session)?.chat : chatId ? (brainForChat(chatId)?.chat ?? getChat(chatId)) : null
  if (!chat) return { error: NextResponse.json({ error: 'This screen session ended. Reload the page.' }, { status: 404 }) }
  const proposal = findProposal(chat, id)
  if (!proposal) return { error: NextResponse.json({ error: 'That draft was not found.' }, { status: 404 }) }
  return { chat, proposal }
}

/**
 * His Send on the Team channel, so no other agent asks him to send it again (lib/channel.mjs): the space by name, and who
 * it was for, the people it tags. Both lookups were made for the send itself and are cached.
 */
async function toChannel(agent: string, chat: string, space: string, text: string) {
  const where = await describeSpace(space).then((s) => s.label).catch(() => '')
  const tagged = text.includes('@') ? findMentions(text, await membersOf(space).catch(() => [])).map((m) => m.name) : []
  post({ agent, text: `AnhTuan sent this draft to ${where ? `${where} (${space})` : space}${tagged.length ? `, for ${tagged.join(', ')}` : ''}: "${text}"`, chat })
}

/**
 * The draft's screenshot (its `image:` line, lib/proposal.mjs), read from its team repo with gh and uploaded to the space,
 * as the message's attachment list takes it; none without one. One that cannot be read stops the send: never the text
 * alone, as the card shows the image with it.
 */
async function screenshot(space: string, image?: string) {
  if (!image) return []
  const shot = shotFile(image)
  if (!shot) throw new Error('The screenshot is not one from a team PR, so nothing was sent.')
  const bytes: Buffer = await shotBytes(shot).catch((e: Error) => {
    throw new Error(`The screenshot could not be read (${e.message}), so nothing was sent.`)
  })
  return [await uploadAttachment(space, bytes, shot.path.split('/').pop(), shot.type)]
}

/** Who the draft goes to, checked with Google, who in that space it can tag, and whether it was already sent. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const q = new URL(req.url).searchParams
  const found = lookup(q.get('session'), q.get('chat'), q.get('proposal'))
  if (found.error) return found.error
  const { space } = found.proposal
  const sent = (found.proposal.sent ?? null) as { label?: string } | null
  // A sent draft answers with its sent mark whatever Google says: a failed lookup only drops the live label, and the
  // label the send kept (POST) stands in. Google's per-minute quota (429) used to hide the mark behind a 424.
  const info: { label?: string; sendable?: boolean; error?: string } = await describeSpace(space).catch((e: Error) => ({ error: e.message }))
  if (!sent && info.error) return NextResponse.json({ error: info.error }, { status: 424 })
  // no members only means the preview marks no tags; Send stays on
  const members = await membersOf(space).catch(() => [])
  return NextResponse.json({
    label: info.label ?? sent?.label,
    sendable: info.sendable,
    members,
    sent: found.proposal.sent ?? null,
    ...(info.error ? { lookupError: info.error } : {}),
  })
}

export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  let body: { session?: string; chat?: string; proposal?: string; text?: string } = {}
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 })
  }
  const found = lookup(body.session ?? null, body.chat ?? null, body.proposal ?? null)
  if (found.error) return found.error
  try {
    const who = found.proposal.sent ? null : await describeSpace(found.proposal.space)
    if (who && !who.sendable) {
      return NextResponse.json({ error: 'Could not confirm who this goes to, so it was not sent.' }, { status: 409 })
    }
    const first = !found.proposal.sent
    const sent = await sendDraft(found.proposal, body.text, undefined, () => screenshot(found.proposal.space, found.proposal.image))
    // the label rides on the sent mark, so a card refresh can still say who it went to when Google refuses the lookup
    if (who) (found.proposal.sent as { label?: string }).label = who.label
    // The brain never sees his tap: it hears with its next turn, so it does not draft the same message again (AnhTuan's
    // Loom, 2026-10-28: "the message sent to Nicole already sent but you still draft a message to send Nicole").
    if (first) {
      const at = new Date(sent.createTime).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' })
      found.chat.notes = [...(found.chat.notes ?? []), `AnhTuan tapped Send on your draft at ${at}; it went to ${found.proposal.space}: "${sent.text}"`]
    }
    saveChat(found.chat)
    if (first) {
      // what Emma listed in that space is answered: off his to-do now, into Done (lib/emma.mjs closeSpace); not by his
      // daily update (`daily`, lib/daily.mjs place), which answers nobody there
      try {
        if (!found.proposal.daily) closeSpace(found.proposal.space, alreadyDone(sent.createTime, 'AnhTuan sent his reply there'))
      } catch (e) {
        console.error('[chat-send] closing Emma items:', (e as Error).message) // it went: no reason to say it failed
      }
      await toChannel(found.chat.agent ?? '', found.chat.id, found.proposal.space, sent.text).catch(() => {}) // nor a channel line
    }
    return NextResponse.json({ sent })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 424 })
  }
}
