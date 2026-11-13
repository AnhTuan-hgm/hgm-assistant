/**
 * The onError of every agent face (public/agents/<id>.webp). An img that errors is never asked for again, so a face that
 * fails is asked for once more about a second later, with a query that gets past anything cached (AnhTuan's screenshot,
 * 2026-11-13: three faces in the AI page's top strip stayed bare circles though their files were fine). Failing again,
 * the img gets data-failed, and Mark (components/agent-orbit.tsx) shows the agent's first letter on their colour.
 * @param {{ currentTarget: HTMLImageElement }} e
 */
export function retryFace(e) {
  const img = e.currentTarget
  const url = new URL(img.currentSrc || img.src) // the URL it tried: next/image picks one from its srcset
  if (url.searchParams.has('retry')) {
    img.dataset.failed = ''
    return
  }
  url.searchParams.set('retry', String(Date.now()))
  const was = img.src
  setTimeout(() => {
    if (img.src !== was) return // React gave it another face meanwhile
    img.removeAttribute('srcset') // else next/image asks for its srcset's URL again
    img.src = url.href
  }, 1000)
}
