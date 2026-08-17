import { useEffect, useMemo, useRef } from 'react'
import { heroRenderSpec, type Hero } from '@shared/heroes'
import { heroMarkup } from './heroAssets'

/**
 * Renders whichever hero it's handed. Every property that used to be a constant
 * here — the artwork bounds, the settle frame, whether a backing layer needs
 * stripping — now comes from the hero's config entry, so a second export drops
 * in without touching this file.
 *
 * The assets are SMIL-animated SVGs exported from Lottie, not Lottie JSON, so
 * they're inlined and driven through the SVG timeline API rather than a player
 * library. The source timelines drop the figure in and then yank it back off the
 * top of the frame on a loop; we play the drop once and freeze on the settled
 * frame, so the hero stays put holding the card.
 */

interface Props {
  hero: Hero
  /** Height follows from the artwork's own aspect — these are tall portraits. */
  width: number
  /** Bump this to replay the drop from frame zero. */
  playToken?: number | string
  /** Run the full cycle on repeat, including the exit, instead of holding. */
  loop?: boolean
  className?: string
}

export function HeroAnimation({
  hero,
  width,
  playToken,
  loop = false,
  className
}: Props): React.JSX.Element {
  const hostRef = useRef<HTMLDivElement>(null)
  const spec = heroRenderSpec(hero)
  const markup = heroMarkup(hero)

  const height = useMemo(() => Math.round(width * aspectOf(spec.viewBox)), [width, spec.viewBox])

  useEffect(() => {
    const svg = hostRef.current?.querySelector('svg') as SVGSVGElement | null
    if (!svg) return

    svg.setAttribute('viewBox', spec.viewBox)
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet')

    svg.setCurrentTime(0)
    svg.unpauseAnimations()
    if (loop) return

    const timer = window.setTimeout(() => {
      svg.pauseAnimations()
      // Pin the exact frame: setTimeout jitter would otherwise freeze the figure
      // a few pixels into the retraction.
      svg.setCurrentTime(spec.settleMs / 1000)
    }, spec.settleMs)
    return () => window.clearTimeout(timer)
    // `hero.id` is in the deps because swapping heroes replaces the markup, and
    // the new SVG needs its own viewBox and timeline set up.
  }, [playToken, loop, hero.id, spec.viewBox, spec.settleMs])

  // A missing file is a typo in the config, not a normal state. Hold the layout
  // so the card doesn't jump, and let heroAssets log which name failed.
  if (markup === null) {
    return <div className={className} style={{ width, height }} aria-hidden="true" />
  }

  return (
    <div
      // Force a fresh node per hero: React would otherwise reuse the host and
      // leave the previous hero's markup in place, since the HTML is set
      // outside its control.
      key={hero.id}
      ref={hostRef}
      className={className}
      style={{ width, height, lineHeight: 0 }}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  )
}

/** Height per unit width, from the artwork's own bounds. */
function aspectOf(viewBox: string): number {
  const [, , w, h] = viewBox.trim().split(/\s+/).map(Number)
  return w > 0 && Number.isFinite(h) ? h / w : 1
}
