import { NextResponse } from 'next/server'
import { agentStatus } from '@/lib/agent-status.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Each AI team agent's dot on the AI page (lib/agent-status.mjs). */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json({ status: agentStatus() })
}
