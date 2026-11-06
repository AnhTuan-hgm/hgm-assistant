import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { listDesigns, readDesign } from '@/lib/designs.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * The AI design team folder (lib/designs.mjs): the design HTML files in the hub's designs/, by client. With `?file=` one
 * file comes back as HTML, sandboxed so it shows but runs no script and submits no form (read only).
 */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const file = new URL(req.url).searchParams.get('file')
  if (file === null) return NextResponse.json({ groups: listDesigns() })
  try {
    return new Response(readDesign(file), {
      headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': 'sandbox', 'x-content-type-options': 'nosniff' },
    })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 404 })
  }
}
