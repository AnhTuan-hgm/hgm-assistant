import fs from 'node:fs'
import path from 'node:path'
import { ImageResponse } from 'next/og'

export const size = { width: 64, height: 64 }
export const contentType = 'image/png'

/**
 * The tab icon: AnhTuan's photo, round like the avatar (2026-10-16 Loom). The photo stays out of git (public/avatar.jpg
 * is ignored), so it is read from disk when the icon is made; without it the icon is his initials on the gem's yellow.
 */
export default function Icon() {
  let photo = ''
  try {
    photo = `data:image/jpeg;base64,${fs.readFileSync(path.join(process.cwd(), 'public', 'avatar.jpg')).toString('base64')}`
  } catch {}
  return new ImageResponse(
    photo ? (
      // eslint-disable-next-line @next/next/no-img-element -- drawn into a PNG by ImageResponse, not shown on a page
      <img src={photo} alt="" width={64} height={64} style={{ borderRadius: '50%', objectFit: 'cover' }} />
    ) : (
      <div style={{ width: '100%', height: '100%', borderRadius: '50%', background: '#FFD602', color: '#000', fontSize: 28, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        AT
      </div>
    ),
    size,
  )
}
