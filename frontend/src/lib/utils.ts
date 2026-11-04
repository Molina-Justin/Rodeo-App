import { type ClassValue, clsx } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// our type scale and shadows aren't Tailwind's, so tell tailwind-merge, or it reads
// `text-body` as a colour and drops it next to `text-ink`
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['page-title', 'section', 'stat', 'body', 'prose', 'label', 'caption', 'button', 'mono', 'timer'],
      shadow: ['pop', 'lift'],
    },
  },
})

/** shadcn's class helper: joins conditionally, and later classes win over conflicting earlier ones. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
