import { cx } from '@/lib/cx'
import { splitIcon } from '@/lib/emoji.mjs'

/** Figma's folder colours, keyed like lib/groups.mjs FOLDER_COLORS and measured from its picker (2026-10-14). */
export const FOLDER_HEX: Record<string, string> = {
  slate: '#b2bcce',
  lavender: '#c3b3da',
  violet: '#b4b2d9',
  sage: '#a6c0ac',
  pink: '#d3accc',
  yellow: '#e3cf86',
  peach: '#e2b7a0',
  sky: '#aac1cb',
}

/** A filled folder with Figma's darker line across it. */
export function FolderGlyph({ color = 'slate', className }: { color?: string; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className={cx('size-5 shrink-0', className)}>
      <path
        d="M2 5.5A1.5 1.5 0 0 1 3.5 4h4.38a1.5 1.5 0 0 1 1.06.44L10.5 6h6A1.5 1.5 0 0 1 18 7.5v7a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 2 14.5v-9Z"
        fill={FOLDER_HEX[color] ?? FOLDER_HEX.slate}
      />
      <rect x="6.5" y="11.25" width="7" height="1.5" rx="0.75" fill="#000" fillOpacity="0.22" />
    </svg>
  )
}

/** A group's icon: the emoji its name starts with, or a folder in the group's colour. */
export function GroupIcon({ name, color, className }: { name: string; color?: string; className?: string }) {
  const { icon } = splitIcon(name)
  if (icon) {
    return (
      <span aria-hidden="true" className={cx('flex size-5 shrink-0 items-center justify-center text-base leading-none', className)}>
        {icon}
      </span>
    )
  }
  return <FolderGlyph color={color} className={className} />
}

/** A group's name without its icon emoji. */
export const groupLabel = (name: string) => splitIcon(name).label || 'Untitled'

/** The AI group shows the AI team instead of its chats (components/agent-orbit.tsx, AnhTuan's Loom, 2026-10-24). */
export const isAgents = (label: string) => /\bai\b/i.test(label.replace(/_/g, ' '))

/** The TEAM group shows the people orbit instead of its chats (components/team-orbit.tsx, AnhTuan's Loom, 2026-10-23). */
export const isTeam = (label: string) => !isAgents(label) && /\bteam\b/i.test(label.replace(/_/g, ' '))
