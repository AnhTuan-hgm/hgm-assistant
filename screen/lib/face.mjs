/**
 * The onError of every agent face (public/agents/<id>.webp). An img that errors is never asked for again, so a face that
 * fails is asked for once more about a second later, with a query that gets past anything cached (AnhTuan's screenshot,
 * 2026-11-13: three faces in the AI page's top strip stayed bare circles though their files were fine). Failing again,
 * the img gets data-failed; Mark (components/agent-orbit.tsx) keeps the agent's first letter on their colour, as it shows
 * no face that has not loaded (faceLoaded).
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

/**
 * Mark's face shows only once it has loaded: until then the agent's first letter stays on their colour (AnhTuan's
 * screenshot, 2026-12-01: 8 of 11 faces in the AI page's left menu were bare colour circles, their requests still
 * waiting). The img's onLoad, and its ref for a face that loaded before React was there to hear it.
 * @param {HTMLImageElement | null} img
 */
export function faceLoaded(img) {
  if (img?.complete && img.naturalWidth) img.dataset.loaded = ''
}
