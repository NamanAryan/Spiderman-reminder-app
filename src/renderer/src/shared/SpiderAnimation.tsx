import { useEffect, useRef } from 'react'
import rawMarkup from '@assets/animation_spider.svg?raw'

/**
 * `animation_spider.svg` is a SMIL-animated SVG (a Lottie export), not Lottie
 * JSON, so it is inlined and driven through the SVG timeline API rather than a
 * player library. Three things about the export have to be corrected:
 *
 * 1. It opens with an opaque white 32x32 rect — Lottie's backing "solid" layer.
 *    On a dark card that paints a white square over everything, so it is stripped.
 * 2. The artwork sits in x 10.9–21.0, y 0–20.9 of a 32x32 viewBox, leaving huge
 *    empty margins. The viewBox is retargeted to the artwork's own bounds.
 * 3. The timeline drops the figure in over ~0.8s and then yanks it back off the
 *    top of the frame, looping forever. We play the drop once and freeze on the
 *    settled frame, so the spider stays put holding the card.
 */

/** Lottie's white backing layer, removed once at module load. */
const MARKUP = rawMarkup.replace(
  /<g id="i4"><rect y="0" x="0" fill="#ffffff" height="32" width="32" \/><\/g>/,
  ''
)

/** Artwork bounds (web line + figure) plus a hair of padding. */
const ART_VIEWBOX = '10.4 -0.6 11.2 22'
export const SPIDER_ASPECT = 22 / 11.2

/**
 * The source timeline is 2078ms long. The figure finishes dropping in at
 * ~800ms and starts retracting off the top of the frame at ~1055ms, so 800 is
 * where we freeze.
 */
const SETTLE_MS = 800

interface Props {
  /** Height follows from SPIDER_ASPECT — the artwork is a tall portrait. */
  width: number
  /** Bump this to replay the drop from frame zero. */
  playToken?: number | string
  /** Run the full cycle on repeat, including the exit, instead of holding. */
  loop?: boolean
  className?: string
}

export function SpiderAnimation({
  width,
  playToken,
  loop = false,
  className
}: Props): React.JSX.Element {
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const svg = hostRef.current?.querySelector('svg') as SVGSVGElement | null
    if (!svg) return

    svg.setAttribute('viewBox', ART_VIEWBOX)
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet')

    svg.setCurrentTime(0)
    svg.unpauseAnimations()
    if (loop) return

    const timer = window.setTimeout(() => {
      svg.pauseAnimations()
      // Pin the exact frame: setTimeout jitter would otherwise freeze him
      // a few pixels into the retraction.
      svg.setCurrentTime(SETTLE_MS / 1000)
    }, SETTLE_MS)
    return () => window.clearTimeout(timer)
  }, [playToken, loop])

  return (
    <div
      ref={hostRef}
      className={className}
      style={{ width, height: Math.round(width * SPIDER_ASPECT), lineHeight: 0 }}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: MARKUP }}
    />
  )
}
