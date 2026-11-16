import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { REDIRECT, finishAuth } from '@/lib/meet.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const page = (text: string, status = 200) =>
  new NextResponse(
    `<!doctype html><meta charset="utf-8"><title>Google Meet</title><body style="font:16px system-ui;background:#18181b;color:#fafafa;padding:48px">${text}</body>`,
    {
      status,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    },
  )

/** Google returns here after the Meet consent. The state must match the cookie set by /api/meet/connect. */
export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const url = new URL(req.url)
  const state = url.searchParams.get('state')
  const cookie = req.headers.get('cookie')?.match(/(?:^|;\s*)hgm-meet-state=([^;]+)/)?.[1]
  if (!state || state !== cookie) return page('That sign-in link expired. Press the Meet button again.', 400)
  const code = url.searchParams.get('code')
  if (!code) return page(`Google did not connect Meet (${url.searchParams.get('error') ?? 'no code'}). Press the Meet button to try again.`, 400)
  try {
    await finishAuth(code, REDIRECT)
  } catch (err) {
    return page(`${(err as Error).message}. Press the Meet button to try again.`, 424)
  }
  const res = page('Google Meet is connected. Close this tab and press the Meet button again.')
  res.cookies.delete({ name: 'hgm-meet-state', path: '/api/meet' })
  return res
}
