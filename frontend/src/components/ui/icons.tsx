import type { SVGProps } from 'react'

function Icon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    />
  )
}

export const ChevronDownIcon = () => (
  <Icon>
    <path d="M4 6l4 4 4-4" />
  </Icon>
)

export const CheckIcon = () => (
  <Icon>
    <path d="M3.5 8.5l3 3 6-7" />
  </Icon>
)

export const CloseIcon = () => (
  <Icon>
    <path d="M4 4l8 8M12 4l-8 8" />
  </Icon>
)

export const MenuIcon = () => (
  <Icon>
    <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />
  </Icon>
)

export const BoldIcon = () => (
  <Icon>
    <path d="M5 3.5h4a2.25 2.25 0 010 4.5H5zM5 8h4.75a2.25 2.25 0 010 4.5H5z" />
  </Icon>
)

export const ItalicIcon = () => (
  <Icon>
    <path d="M9.5 3.5L6.5 12.5M7 3.5h5M4 12.5h5" />
  </Icon>
)

export const CodeIcon = () => (
  <Icon>
    <path d="M5.5 5L2.5 8l3 3M10.5 5l3 3-3 3" />
  </Icon>
)

export const ListIcon = () => (
  <Icon>
    <path d="M6 4.5h7.5M6 8h7.5M6 11.5h7.5M2.75 4.5h.01M2.75 8h.01M2.75 11.5h.01" />
  </Icon>
)

export const ListOrderedIcon = () => (
  <Icon>
    <path d="M6.5 4.5h7M6.5 8h7M6.5 11.5h7M2.5 3.5h1v3M2.5 9.5h1.5l-1.5 2h1.5" />
  </Icon>
)

export const CodeBlockIcon = () => (
  <Icon>
    <rect x="2" y="3" width="12" height="10" rx="1.5" />
    <path d="M6 6.5L4.5 8 6 9.5M10 6.5l1.5 1.5L10 9.5" />
  </Icon>
)

export const MicIcon = () => (
  <Icon>
    <rect x="5.75" y="2" width="4.5" height="8" rx="2.25" />
    <path d="M3.5 7.5a4.5 4.5 0 009 0M8 12v2" />
  </Icon>
)

export const FilterIcon = () => (
  <Icon>
    <path d="M2.5 4.5h11M4.5 8h7M6.5 11.5h3" />
  </Icon>
)

export const SortIcon = () => (
  <Icon>
    <path d="M5 13V3M2.5 5.5L5 3l2.5 2.5M11 3v10M8.5 10.5L11 13l2.5-2.5" />
  </Icon>
)

export const ColumnsIcon = () => (
  <Icon>
    <rect x="2" y="3" width="12" height="10" rx="1.5" />
    <path d="M6 3v10M10 3v10" />
  </Icon>
)

export const ArrowUpIcon = () => (
  <Icon>
    <path d="M8 13V3M4 7l4-4 4 4" />
  </Icon>
)

export const ArrowDownIcon = () => (
  <Icon>
    <path d="M8 3v10M4 9l4 4 4-4" />
  </Icon>
)

export const SidebarIcon = () => (
  <Icon>
    <rect x="2" y="2.5" width="12" height="11" rx="2" />
    <path d="M6.5 2.5v11" />
  </Icon>
)

export const SunIcon = () => (
  <Icon>
    <circle cx="8" cy="8" r="2.75" />
    <path d="M8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.6 3.6l1.05 1.05M11.35 11.35l1.05 1.05M3.6 12.4l1.05-1.05M11.35 4.65l1.05-1.05" />
  </Icon>
)

export const MoonIcon = () => (
  <Icon>
    <path d="M13.25 9.6A5.5 5.5 0 016.4 2.75a5.5 5.5 0 106.85 6.85z" />
  </Icon>
)

export const DashboardIcon = () => (
  <Icon>
    <rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1" />
    <rect x="9" y="2.5" width="4.5" height="4.5" rx="1" />
    <rect x="2.5" y="9" width="4.5" height="4.5" rx="1" />
    <rect x="9" y="9" width="4.5" height="4.5" rx="1" />
  </Icon>
)

export const ExportIcon = () => (
  <Icon>
    <path d="M8 10V2.5M5 5.5l3-3 3 3M2.5 9.5V12A1.5 1.5 0 004 13.5h8a1.5 1.5 0 001.5-1.5V9.5" />
  </Icon>
)
