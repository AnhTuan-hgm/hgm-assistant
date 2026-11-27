import { NextResponse } from 'next/server'
import { brainOn, getBrain } from '@/lib/brain.mjs'
import { saveChat } from '@/lib/chats.mjs'
import { rejectForeign } from '@/lib/guard.mjs'
import { findProposal } from '@/lib/proposal.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// The only way a code change starts from the screen: AnhTuan's tap on a fix card (this machine's page, or the owner
// signed in through Cloudflare Access; lib/guard.mjs). The repo and the ask always come from the proposal the brain
// stored on the turn, never from the request. The job runs with the scoped tool list in lib/brain.mjs (FIX_TOOLS):
// it can branch, change, check and open a PR, and cannot merge or push to main. Its progress streams into the chat.
// `push`: his Run & push live, or Push live when done on a job already running, a simple one that started on its own
// included (AnhTuan's Loom, 2026-11-26). The card is marked pre-approved, his Push live tap made in advance for the PR
// its job ends with: the server pushes that PR once the job ends (lib/brain.mjs pushWhenDone), never the job.

export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  let body: { session?: string; chat?: string; proposal?: string; push?: boolean } = {}
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 })
  }
  // `chat`: a card tapped on My to-do, where no page has the chat open (app/todo/page.tsx)
  const brain = body.session ? getBrain(body.session) : body.chat ? brainOn(body.chat) : null
  if (!brain) return NextResponse.json({ error: 'This screen session ended. Reload the page.' }, { status: 404 })
  const proposal = findProposal(brain.chat, body.proposal ?? null)
  if (!proposal || proposal.kind !== 'fix') return NextResponse.json({ error: 'That fix was not found.' }, { status: 404 })
  if (proposal.ran) {
    if (!body.push) return NextResponse.json({ error: 'This fix already ran.', ran: proposal.ran }, { status: 409 })
    // only a job this chat is running, or one waiting for its reply to end, can still be pushed live when done
    if (![brain.fix, brain.waiting].some((p) => p?.id === proposal.id)) {
      const why = proposal.done ? 'This job has ended: tap Push live on its card.' : 'This job is not running now, so there is nothing to push live when done.'
      return NextResponse.json({ error: why }, { status: 409 })
    }
    proposal.preapproved ??= new Date().toISOString()
    saveChat(brain.chat)
    return NextResponse.json({ ran: proposal.ran, preapproved: proposal.preapproved })
  }
  if (body.push) proposal.preapproved = new Date().toISOString()
  // Tapped while the chat still replies, it waits and starts when that reply ends (lib/brain.mjs runFix).
  let waiting = false
  try {
    waiting = brain.runFix(proposal)
  } catch (e) {
    delete proposal.preapproved // not started, so nothing is pre-approved either
    // `status` 409: another job already has this work, and its message is the one line the card shows (lib/brain.mjs sameWork)
    const err = e as Error & { status?: number }
    const busy = err.message === 'busy'
    return NextResponse.json({ error: busy ? 'Another code change already waits for this reply. Try again once it starts.' : err.message }, { status: busy ? 409 : (err.status ?? 500) })
  }
  saveChat(brain.chat) // the ran mark, so a reload does not offer Run again
  return NextResponse.json({ ran: proposal.ran, waiting, ...(proposal.preapproved && { preapproved: proposal.preapproved }) })
}
