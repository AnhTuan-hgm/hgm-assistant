'use client'

import type { FC, HTMLAttributes, ReactNode } from 'react'
import { Link as AriaLink } from 'react-aria-components'
import { cx, sortCx } from '@/lib/cx'

// Untitled UI NavItemBase (business_website app-navigation/base-components/nav-item.tsx), trimmed to the plain link
// type: no badge, collapsible or external-link variants. A react-aria Link with no RouterProvider is a normal <a>, so
// every item is a full page load, which the screen's session handling relies on.
const styles = sortCx({
  root: 'group relative flex max-h-9 w-full cursor-pointer items-center rounded-md bg-primary outline-focus-ring transition duration-100 ease-linear select-none hover:bg-primary_hover focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2',
  rootSelected: 'bg-secondary hover:bg-secondary_hover',
})

interface NavItemBaseProps {
  href: string
  icon?: FC<HTMLAttributes<HTMLOrSVGElement>>
  /** Shown instead of `icon`, e.g. a group's emoji. */
  leading?: ReactNode
  current?: boolean
  className?: string
  children?: ReactNode
  /** In the tab row, opens in a tab of its own, like Calendar (components/frame-bridge.tsx). */
  ownTab?: boolean
}

export const NavItemBase = ({ current, href, icon: Icon, leading, className, children, ownTab }: NavItemBaseProps) => (
  <AriaLink
    href={href}
    data-own-tab={ownTab || undefined}
    className={cx('group/item p-2', styles.root, current && styles.rootSelected, className)}
    aria-current={current ? 'page' : undefined}
  >
    {leading}
    {!leading && Icon && (
      <Icon
        aria-hidden="true"
        className={cx('mr-2 size-5 shrink-0 text-secondary transition-inherit-all group-hover/item:text-secondary_hover', current && 'text-secondary_hover')}
      />
    )}
    <span className={cx('flex-1 truncate text-sm font-semibold text-secondary transition-inherit-all group-hover/item:text-secondary_hover', current && 'text-secondary_hover')}>
      {children}
    </span>
  </AriaLink>
)
