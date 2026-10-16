import fs from 'node:fs'
import path from 'node:path'
import { ImageResponse } from 'next/og'

export const contentType = 'image/png'

// 64 px for the tab, 192 and 512 for the installed app (app/app.webmanifest). Served at /icon/<id>.
export function generateImageMetadata() {
  return [64, 192, 512].map((px) => ({ id: String(px), size: { width: px, height: px }, contentType }))
}

/**
 * AnhTuan's photo, round like the avatar (2026-10-16 Looms: the tab icon, then the desktop app's). The photo stays out
 * of git (public/avatar.jpg is ignored), so it is read from disk when the icon is made; without it the icon is his
 * initials on the gem's yellow.
 */
export default async function Icon({ id }: { id: Promise<string | number> }) {
  const px = Number(await id) || 64
  let photo = ''
  try {
    photo = `data:image/jpeg;base64,${fs.readFileSync(path.join(process.cwd(), 'public', 'avatar.jpg')).toString('base64')}`
  } catch {}
  return new ImageResponse(
    photo ? (
      <img src={photo} alt="" width={px} height={px} style={{ borderRadius: '50%', objectFit: 'cover' }} />
    ) : (
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: '50%',
          background: '#FFD602',
          color: '#000',
          fontSize: px * 0.44,
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        AT
      </div>
    ),
    { width: px, height: px },
  )
}
