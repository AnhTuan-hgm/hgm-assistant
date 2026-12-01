import { NextResponse } from 'next/server'
import { account, onOwnAccount } from '@/lib/account.mjs'
import { agentOf } from '@/lib/agents.mjs'
import { BRAIN_TOOLS, agentAllowed } from '@/lib/brain.mjs'
import { rejectForeign } from '@/lib/guard.mjs'
import { toolGroups } from '@/lib/tools.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * What an agent can use in their own chat, grouped for the Tools tab of their screen (lib/tools.mjs), and the Claude
 * account the team runs on now: `own` false means the claude.ai groups are off (lib/account.mjs accountTools).
 */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const a = agentOf(new URL(req.url).searchParams.get('agent') ?? '')
  if (!a) return NextResponse.json({ error: 'unknown agent' }, { status: 400 })
  return NextResponse.json({ groups: toolGroups([...BRAIN_TOOLS.split(','), ...agentAllowed(a.id).split(',')]), own: onOwnAccount(), account: account()?.name ?? '' })
}
