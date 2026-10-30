import { rejectForeign } from '@/lib/guard.mjs'
import { shotBytes, shotFile } from '@/lib/review.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** A screenshot from a PR body in a team repo (lib/review.mjs shotFile), which the page cannot load from GitHub itself. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const shot = shotFile(new URL(req.url).searchParams.get('u') ?? '')
  if (!shot) return new Response('not a screenshot in a team repo', { status: 400 })
  try {
    const bytes: Buffer = await shotBytes(shot)
    // at a commit sha it never changes; only his browser keeps it
    return new Response(new Uint8Array(bytes), {
      headers: { 'content-type': shot.type, 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' },
    })
  } catch (e) {
    return new Response((e as Error).message, { status: 502 })
  }
}
