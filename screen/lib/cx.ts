// Untitled UI class merge helpers, copied from business_website src/utils/cx.ts.
import { extendTailwindMerge } from 'tailwind-merge'

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['display-xs', 'display-sm', 'display-md', 'display-lg', 'display-xl', 'display-2xl'],
    },
  },
})

/** tailwind-merge that knows Untitled UI's display text sizes. */
export const cx = twMerge

/** Does nothing; lets Tailwind IntelliSense sort the classes inside style objects. */
export function sortCx<T extends Record<string, string | number | Record<string, string | number | Record<string, string | number>>>>(classes: T): T {
  return classes
}
