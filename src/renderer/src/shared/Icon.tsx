interface Props {
  name: keyof typeof PATHS
  size?: number
}

/** 16px stroke icons, drawn on a 16-unit grid so they align with the type. */
const PATHS = {
  check: 'M3 8.5 6.5 12 13 4.5',
  pencil: 'M3 13h3l7-7-3-3-7 7v3z',
  trash: 'M3.5 4.5h9M6.5 4.5V3h3v1.5M5 4.5 5.6 13h4.8l.6-8.5',
  repeat: 'M3 7a4.5 4.5 0 0 1 8-2.8M13 9a4.5 4.5 0 0 1-8 2.8M11.2 1.6v2.8H8.4M4.8 14.4v-2.8h2.8',
  plus: 'M8 3.5v9M3.5 8h9',
  undo: 'M4 6.5h6a3 3 0 0 1 0 6H7M4 6.5l2.5-2.5M4 6.5 6.5 9',
  close: 'M4 4l8 8M12 4l-8 8'
} as const

export function Icon({ name, size = 16 }: Props): React.JSX.Element {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
