const HOSTS = new Set(['localhost:3100', '127.0.0.1:3100'])
const ORIGINS = new Set(['http://localhost:3100', 'http://127.0.0.1:3100'])

/** Null when the request comes from this machine's own page; otherwise a 403 Response. */
export function rejectForeign(req: Request): Response | null {
  const host = req.headers.get('host') ?? ''
  const origin = req.headers.get('origin')
  if (!HOSTS.has(host)) return new Response('forbidden', { status: 403 })
  if (origin !== null && !ORIGINS.has(origin)) return new Response('forbidden', { status: 403 })
  return null
}
