/**
 * The hero roster. Single source of truth for who can appear in the popup, what
 * they're called, what artwork they use, and the two colours they theme the
 * interface with.
 *
 * ## Adding real artwork later
 *
 * Five of the six entries currently borrow Spider-Man's animation, because his
 * is the only export that exists. Swapping in a real one is a one-string edit:
 *
 *   1. Drop the file into `src/renderer/assets/heroes/`.
 *   2. Change that hero's `lottiePath` to point at it.
 *
 * Nothing else changes. Assets are picked up through a build-time glob over that
 * folder rather than a hand-written import per hero, so a new file needs no new
 * import statement, and `isPlaceholder` derives itself from `lottiePath` so the
 * "borrowed artwork" marker in Settings clears on its own.
 *
 * ## About the paths and the extension
 *
 * `lottiePath` is matched on its **basename, ignoring the extension** — see
 * `assetKey`. The paths below say `.json` because these began as Lottie exports,
 * but what Lottie actually produced is SMIL-animated SVG, and that is what sits
 * on disk (`spiderman.svg`). Rather than have the config disagree with reality or
 * force the config to change, the resolver treats `assets/heroes/spiderman.json`
 * and `assets/heroes/spiderman.svg` as the same request. So both of these find
 * `thor.svg` once you add it:
 *
 *     lottiePath: 'assets/heroes/thor.json'
 *     lottiePath: 'assets/heroes/thor.svg'
 *
 * If genuine Lottie JSON ever lands here it will need a player library, which
 * this project deliberately does not carry — see `HeroAnimation`.
 */

export const HERO_IDS = [
  'spiderman',
  'ironman',
  'cap',
  'thor',
  'blackwidow',
  'wolverine'
] as const

export type HeroId = (typeof HERO_IDS)[number]

/**
 * How a given export has to be handled to render correctly. These are properties
 * of the *file*, not of the character, which is why they live beside the path.
 *
 * Every field falls back to `DEFAULT_RENDER`, so an export that happens to frame
 * like this one needs nothing here at all.
 */
export interface HeroRenderSpec {
  /**
   * The artwork's own bounds within the export's canvas. Lottie pads its output
   * to a square canvas, so the file's own viewBox leaves the figure small and
   * centred in empty space.
   */
  viewBox: string
  /**
   * Where in the timeline the figure has finished dropping in. We play up to here
   * once and freeze, so the hero stays put holding the card instead of looping
   * back off the top of the frame.
   */
  settleMs: number
  /**
   * Lottie exports open with an opaque white rect covering the whole canvas — the
   * backing "solid" layer. On a dark card that paints a white square over
   * everything, so it is stripped.
   */
  stripBackingRect: boolean
  /**
   * The single ink colour in the placeholder artwork. While a hero borrows that
   * artwork it is swapped for their primary colour, so the six read as six heroes
   * rather than six identical red figures. Never applied to a hero's own export.
   */
  placeholderInk: string
}

/**
 * Defaults matched to `spiderman.svg`, which every entry uses today.
 *
 * Its artwork sits in x 10.9–21.0, y 0–20.9 of a 32x32 canvas; the viewBox below
 * is those bounds plus a hair of padding. Its timeline runs 2078ms, the figure
 * lands at ~800ms and starts retracting at ~1055ms, so 800 is where we freeze.
 */
export const DEFAULT_RENDER: HeroRenderSpec = {
  viewBox: '10.4 -0.6 11.2 22',
  settleMs: 800,
  stripBackingRect: true,
  // The figure is a flat silhouette drawn entirely in this one red, which is what
  // makes recolouring a borrowed copy of it viable.
  placeholderInk: '#ff0000'
}

export interface Hero {
  id: HeroId
  /** Shown in Settings and in the "borrowing X's artwork" note. */
  name: string
  /** See the module comment: matched on basename, extension ignored. */
  lottiePath: string
  /**
   * The hero's identifying colour. Carries structure — the popup's balloon rim,
   * the web thread, the streak figure, the selected ring in Settings.
   */
  primaryColor: string
  /**
   * The hero's second colour. Carries action — the primary button's fill, menu
   * highlights, the note border.
   */
  secondaryColor: string
  /** Only needed when an export doesn't frame like the default. */
  render?: Partial<HeroRenderSpec>
}

/**
 * The artwork the five heroes without their own export are borrowing. Kept as a
 * named constant so `isPlaceholder` stays honest: point a hero somewhere else and
 * it stops reporting as a placeholder, with no second flag to maintain.
 */
export const PLACEHOLDER_ASSET = 'assets/heroes/spiderman.json'

export const HEROES: Record<HeroId, Hero> = {
  spiderman: {
    id: 'spiderman',
    name: 'Spider-Man',
    lottiePath: 'assets/heroes/spiderman.json',
    primaryColor: '#C41E3A',
    secondaryColor: '#1B3A6B'
  },
  ironman: {
    id: 'ironman',
    name: 'Iron Man',
    lottiePath: PLACEHOLDER_ASSET,
    primaryColor: '#A6151C',
    secondaryColor: '#FFB800'
  },
  cap: {
    id: 'cap',
    name: 'Captain America',
    lottiePath: PLACEHOLDER_ASSET,
    primaryColor: '#3B5998',
    secondaryColor: '#C8102E'
  },
  thor: {
    id: 'thor',
    name: 'Thor',
    lottiePath: PLACEHOLDER_ASSET,
    primaryColor: '#7A1F2B',
    secondaryColor: '#8C8C8C'
  },
  blackwidow: {
    id: 'blackwidow',
    name: 'Black Widow',
    lottiePath: PLACEHOLDER_ASSET,
    primaryColor: '#1A1A1A',
    secondaryColor: '#A6151C'
  },
  wolverine: {
    id: 'wolverine',
    name: 'Wolverine',
    lottiePath: PLACEHOLDER_ASSET,
    primaryColor: '#F2C037',
    secondaryColor: '#1B3A6B'
  }
}

export const DEFAULT_HERO_ID: HeroId = 'spiderman'

/** The roster in display order. */
export const HERO_LIST: Hero[] = HERO_IDS.map((id) => HEROES[id])

/**
 * Ids used by an earlier build of this roster. Without this a saved selection of
 * Captain America or Black Widow would silently revert to Spider-Man.
 */
const LEGACY_IDS: Record<string, HeroId> = {
  'captain-america': 'cap',
  'black-widow': 'blackwidow'
}

export function isHeroId(value: unknown): value is HeroId {
  return typeof value === 'string' && value in HEROES
}

/**
 * Settings can hold an id written by a future version, one renamed since, or
 * nothing at all. Everything that reads a stored id goes through here, so a stale
 * value is migrated where possible and otherwise degrades to the default rather
 * than rendering nothing.
 */
export function resolveHeroId(value: unknown): HeroId {
  if (isHeroId(value)) return value
  if (typeof value === 'string' && value in LEGACY_IDS) return LEGACY_IDS[value]
  return DEFAULT_HERO_ID
}

export function getHero(value: unknown): Hero {
  return HEROES[resolveHeroId(value)]
}

/** The render spec for a hero, with per-hero overrides applied over the default. */
export function heroRenderSpec(hero: Hero): HeroRenderSpec {
  return hero.render ? { ...DEFAULT_RENDER, ...hero.render } : DEFAULT_RENDER
}

/** True while this hero is still borrowing another hero's artwork. */
export function isPlaceholder(hero: Hero): boolean {
  return hero.id !== DEFAULT_HERO_ID && hero.lottiePath === PLACEHOLDER_ASSET
}

/**
 * The lookup key for a `lottiePath`: its basename without directories or
 * extension. `assets/heroes/spiderman.json` and `spiderman.svg` both key to
 * `spiderman`, which is what lets the config keep a `.json` path while the file
 * on disk is the SVG that Lottie actually exported.
 */
export function assetKey(lottiePath: string): string {
  const base = lottiePath.slice(Math.max(lottiePath.lastIndexOf('/'), lottiePath.lastIndexOf('\\')) + 1)
  const dot = base.lastIndexOf('.')
  return (dot === -1 ? base : base.slice(0, dot)).toLowerCase()
}

// --- colour --------------------------------------------------------------------

/** The app's ground. Contrast on dark is measured against this. */
export const INK = '#0a0a0c'

/** Minimum contrast for a colour to read as a shape (a rim, a line, a figure). */
const MIN_ON_DARK = 3

/**
 * Black or white, whichever stays legible on the given fill. The roster spans
 * Wolverine's #F2C037 and Black Widow's #1A1A1A, so a fixed white would make some
 * buttons unreadable.
 *
 * Uses WCAG relative luminance with the 0.179 crossover, where black and white
 * reach equal contrast.
 */
export function foregroundOn(hex: string): string {
  return relativeLuminance(hex) > 0.179 ? '#0a0a0c' : '#ffffff'
}

/**
 * The given colour, lightened just enough to be visible against the ink ground.
 *
 * Four of the six primaries are darker than the interface they sit on — Black
 * Widow's #1A1A1A is 1.14:1 against #0a0a0c, effectively invisible. Rather than
 * change the configured values, which are what Settings shows and what the spec
 * fixes, this lifts lightness only where a colour has to read on dark: the web
 * thread, the streak figure, the progress bar, the selected ring, and the tint on
 * borrowed artwork.
 *
 * Hue and saturation are untouched, so the result still reads as the hero's
 * colour. A colour that already clears the threshold is returned unchanged.
 */
export function onDark(hex: string): string {
  if (contrastRatio(hex, INK) >= MIN_ON_DARK) return hex

  const { h, s, l } = hexToHsl(hex)
  // Walk lightness up in small steps. Bounded so a pathological input can't spin,
  // and so the result never blows out to pure white.
  for (let next = l; next <= 0.92; next += 0.02) {
    const candidate = hslToHex(h, s, next)
    if (contrastRatio(candidate, INK) >= MIN_ON_DARK) return candidate
  }
  return hslToHex(h, s, 0.92)
}

/**
 * The custom properties that theme a hero, as one object every window spreads
 * onto its root element. Kept here rather than in each component so the popup,
 * the stats widget and the Settings preview can't drift apart.
 *
 * Two variants of each colour, because the app has both a near-black ground and a
 * near-white speech balloon:
 *
 * - `--hero-primary`      the configured value. For light surfaces — the balloon
 *                         rim, where a dark colour reads perfectly well.
 * - `--hero-primary-on-dark`  lifted to clear 3:1 on the ink ground. For the web
 *                         thread, streak figure, progress bar, selected ring.
 * - `--hero-secondary`    the configured value, used as a button fill.
 * - `--hero-secondary-fg` black or white, whichever is legible on that fill.
 * - `--hero-secondary-on-dark`  lifted, for hairlines and hovers on the ground.
 */
export function heroCssVars(hero: Hero): Record<string, string> {
  return {
    '--hero-primary': hero.primaryColor,
    '--hero-primary-on-dark': onDark(hero.primaryColor),
    '--hero-primary-fg': foregroundOn(hero.primaryColor),
    '--hero-secondary': hero.secondaryColor,
    '--hero-secondary-fg': foregroundOn(hero.secondaryColor),
    '--hero-secondary-on-dark': onDark(hero.secondaryColor)
  }
}

// --- identity ------------------------------------------------------------------

/**
 * What the app calls itself while this hero is active — window title, tray
 * tooltip, the line under Settings.
 *
 * Only the RUNTIME name follows the hero. The installer, the executable, the
 * Start Menu entry and the appId are baked at build time by electron-builder and
 * cannot change per hero; they stay "Spider Reminders". The on-disk data file is
 * keyed `spider-reminders` and must never be renamed either — that would orphan
 * every existing reminder.
 */
export function appName(hero: Hero): string {
  return `${hero.name} Reminders`
}

/**
 * Filename of this hero's generated icon inside `resources/heroes/`.
 * `tray` is 32px, `icon` is 256px. Generated by `scripts/gen-icons.js`.
 */
export function heroIconFile(hero: Hero, kind: 'tray' | 'icon'): string {
  return `${hero.id}-${kind}.png`
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex)
  const channel = (v: number): number => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  let body = hex.replace('#', '')
  // Expand #abc to #aabbcc so both forms are accepted.
  if (body.length === 3) body = body.replace(/./g, (c) => c + c)
  const n = parseInt(body, 16)
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const { r, g, b } = hexToRgb(hex)
  const [rn, gn, bn] = [r / 255, g / 255, b / 255]
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  const d = max - min

  if (d === 0) return { h: 0, s: 0, l }

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h: number
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6
  else if (max === gn) h = ((bn - rn) / d + 2) / 6
  else h = ((rn - gn) / d + 4) / 6
  return { h, s, l }
}

function hslToHex(h: number, s: number, l: number): string {
  const f = (n: number): number => {
    const k = (n + h * 12) % 12
    const a = s * Math.min(l, 1 - l)
    return l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)))
  }
  const hex = (v: number): string =>
    Math.round(Math.max(0, Math.min(1, v)) * 255)
      .toString(16)
      .padStart(2, '0')
  return `#${hex(f(0))}${hex(f(8))}${hex(f(4))}`
}
