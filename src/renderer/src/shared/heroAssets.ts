import { assetKey, heroRenderSpec, isPlaceholder, onDark, type Hero } from '@shared/heroes'

/**
 * Resolves a hero's `lottiePath` to the actual SVG markup.
 *
 * The whole folder is pulled in at build time rather than imported hero by hero,
 * which is what makes dropping in a real export a one-string edit in
 * `shared/heroes.ts` — a new file in `assets/heroes/` is picked up here without
 * a new import statement.
 *
 * `eager` because the popup renders the instant a reminder fires; an async
 * import would mean the card appearing before the hero does.
 */
const FILES = import.meta.glob('../../assets/heroes/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true
}) as Record<string, string>

/**
 * Keyed the same way `lottiePath` is read: basename, no directories, no
 * extension. That is what lets the config say `assets/heroes/spiderman.json`
 * while the file on disk is `spiderman.svg` — see `assetKey`.
 */
const BY_KEY = new Map<string, string>(
  Object.entries(FILES).map(([path, markup]) => [assetKey(path), markup])
)

/** Stripping runs a regex over ~220KB of markup, so each hero is done once. */
const prepared = new Map<string, string>()
const warned = new Set<string>()

/**
 * The hero's markup, ready to inline, or null if the file named by `lottiePath`
 * isn't in the assets folder — a typo in the config rather than a normal state,
 * so the caller renders empty space instead of crashing the popup.
 */
export function heroMarkup(hero: Hero): string | null {
  const cached = prepared.get(hero.id)
  if (cached !== undefined) return cached

  const raw = BY_KEY.get(assetKey(hero.lottiePath))
  if (raw === undefined) {
    if (!warned.has(hero.id)) {
      warned.add(hero.id)
      console.warn(
        `[heroes] ${hero.name}: nothing in assets/heroes/ matches "${hero.lottiePath}". ` +
          `Available keys: ${[...BY_KEY.keys()].join(', ')}`
      )
    }
    return null
  }

  const spec = heroRenderSpec(hero)
  let markup = spec.stripBackingRect ? stripBackingLayer(raw) : raw
  // Borrowed artwork is tinted to the hero's primary colour; a hero with their own
  // export is left exactly as authored. The lifted variant is used because the
  // figure has to be visible against the ink ground, and four of the six primaries
  // are darker than it.
  if (isPlaceholder(hero)) {
    markup = recolor(markup, spec.placeholderInk, onDark(hero.primaryColor))
  }

  prepared.set(hero.id, markup)
  return markup
}

/**
 * Swaps the placeholder artwork's single ink colour for the hero's own, so the
 * five heroes sharing one animation at least arrive in their own colour.
 *
 * Deliberately narrow: it rewrites `fill`/`stroke` attributes holding exactly
 * the source colour and nothing else, so it can't disturb an export that happens
 * to use that colour elsewhere in a gradient or a filter.
 */
function recolor(markup: string, from: string, to: string): string {
  const hex = from.replace('#', '')
  const pattern = new RegExp(`\\b(fill|stroke)="#${hex}"`, 'gi')
  return markup.replace(pattern, (_m, attribute: string) => `${attribute}="${to}"`)
}

/**
 * Removes the opaque white canvas-sized rect Lottie emits as its backing layer.
 *
 * Rather than matching one known export's exact markup, this reads the root
 * viewBox and drops any `<g>` wrapping a single white rect that covers the whole
 * canvas — so it keeps working on the other five exports whenever they arrive,
 * whatever ids their tooling assigns. A white rect that doesn't span the canvas
 * is real artwork and is left alone.
 */
function stripBackingLayer(markup: string): string {
  const viewBox = /viewBox="([-\d.\s]+)"/.exec(markup)
  if (!viewBox) return markup

  const [, , width, height] = viewBox[1].trim().split(/\s+/).map(Number)
  if (!Number.isFinite(width) || !Number.isFinite(height)) return markup

  return markup.replace(/<g\b[^>]*>\s*<rect\b([^>]*?)\/>\s*<\/g>/g, (whole, attrs: string) =>
    isFullBleedWhite(attrs, width, height) ? '' : whole
  )
}

function isFullBleedWhite(attrs: string, width: number, height: number): boolean {
  const attr = (name: string): string | null => {
    const m = new RegExp(`\\b${name}="([^"]*)"`).exec(attrs)
    return m ? m[1] : null
  }

  const fill = attr('fill')?.toLowerCase()
  if (fill !== '#ffffff' && fill !== '#fff' && fill !== 'white') return false

  // x/y are omitted by some exporters, which means 0.
  const num = (name: string): number => Number(attr(name) ?? 0)
  return num('x') === 0 && num('y') === 0 && num('width') === width && num('height') === height
}
