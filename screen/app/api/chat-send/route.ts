import { NextResponse } from 'next/server'
import { getBrain } from '@/lib/brain.mjs'
import { saveChat } from '@/lib/chats.mjs'
import { describeSpace, sendDraft } from '@/lib/gchat.mjs'
import { rejectForeign } from '@/lib/guard.mjs'
import { findProposal } from '@/lib/proposal.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// The only way a Google Chat message leaves the hub: AnhTuan's tap on a draft card. The space always comes from the
// draft the brain stored on the turn, never from the request; the text is whatever the card shows when he taps.

function lookup(session: string | null, id: string | null) {
  const brain = session ? getBrain(session) : null
  if (!brain) return { error: NextResponse.json({ error: 'This screen session ended. Reload the page.' }, { status: 404 }) }
  const proposal = findProposal(brain.chat, id)
  if (!proposal) return { error: NextResponse.json({ error: 'That draft was not found.' }, { status: 404 }) }
  return { brain, proposal }
}

/** Who the draft goes to, checked with Google, and whether it was already sent. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const q = new URL(req.url).searchParams
  const found = lookup(q.get('session'), q.get('proposal'))
  if (found.error) return found.error
  try {
    return NextResponse.json({ ...(await describeSpace(found.proposal.space)), sent: found.proposal.sent ?? null })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 })
  }
}

export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  let body: { session?: string; proposal?: string; text?: string } = {}
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 })
  }
  const found = lookup(body.session ?? null, body.proposal ?? null)
  if (found.error) return found.error
  try {
    if (!found.proposal.sent && !(await describeSpace(found.proposal.space)).sendable) {
      return NextResponse.json({ error: 'Could not confirm who this goes to, so it was not sent.' }, { status: 409 })
    }
    const sent = await sendDraft(found.proposal, body.text)
    saveChat(found.brain.chat) // the live chat, so the brain's next save keeps the sent mark
    return NextResponse.json({ sent })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 })
  }
}
