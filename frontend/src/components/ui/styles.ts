// Shared by Input, Textarea and Select so every control reads as one family.
export const control =
  'w-full rounded-md border border-hairline bg-surface-1 text-body text-ink transition-colors duration-120 ease-out placeholder:text-ink-tertiary hover:border-hairline-strong aria-invalid:border-hard disabled:pointer-events-none disabled:opacity-50'

// Shared by Select and MenuButton popovers.
export const menu = 'z-50 rounded-lg border border-hairline-strong bg-surface-3 p-1 shadow-pop data-[state=open]:animate-fade-in'
export const menuItem =
  'flex h-7 cursor-default items-center justify-between gap-4 rounded-sm px-2 text-body text-ink-muted outline-none select-none data-highlighted:bg-surface-4 data-highlighted:text-ink data-[state=checked]:text-ink max-md:h-10'

// Shared by ToggleGroup and Tabs: a track of segments where selection is a surface lift, not blue.
export const segments = 'flex h-8 gap-0.5 rounded-md border border-hairline bg-surface-1 p-0.5 max-md:h-10'
export const segment =
  'flex-1 rounded-sm px-3 text-button whitespace-nowrap text-ink-subtle transition-colors duration-120 ease-out hover:text-ink focus-visible:outline-offset-0'
