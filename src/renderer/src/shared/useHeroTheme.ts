import { useEffect, useState } from 'react'
import {
  DEFAULT_HERO_ID,
  getHero,
  heroCssVars,
  resolveHeroId,
  type Hero,
  type HeroId
} from '@shared/heroes'

/**
 * Applies the active hero's colours to the whole window rather than to
 * individual components.
 *
 * The properties go on `document.documentElement`, which is the only place that
 * reaches everything: `body`'s own background, anything rendered outside the app
 * root, and every stylesheet rule that reads `--hero-*`. Setting them on a
 * wrapper div instead would leave whatever sits outside it on the default
 * palette, which is what made earlier hero switches look like they barely did
 * anything.
 *
 * `base.css` declares the same properties on `:root` as Spider-Man's values, so
 * every window still renders correctly before this runs and if it never does.
 */
export function applyHeroTheme(hero: Hero): void {
  const root = document.documentElement
  for (const [property, value] of Object.entries(heroCssVars(hero))) {
    root.style.setProperty(property, value)
  }
  // Selects this hero's background motif from web.css. Kept as an attribute
  // rather than a sixth inline property so the generated data URIs stay in CSS
  // instead of being shipped through JavaScript.
  root.dataset.hero = hero.id
}

/** For windows that already have settings loaded — the main window. */
export function useHeroTheme(heroId: unknown): Hero {
  const hero = getHero(heroId)
  useEffect(() => {
    applyHeroTheme(hero)
  }, [hero])
  return hero
}

/**
 * For windows with no settings of their own — the quick-add bar, which is opened
 * by a global shortcut and never told when settings change. Pass a token that
 * changes whenever the window is reopened and it refetches then, so the bar picks
 * up a hero switch the next time it appears.
 */
export function useHeroThemeFromSettings(refreshToken?: unknown): Hero {
  const [heroId, setHeroId] = useState<HeroId>(DEFAULT_HERO_ID)

  useEffect(() => {
    let cancelled = false
    void window.api.settings
      .get()
      .then((settings) => {
        if (!cancelled) setHeroId(resolveHeroId(settings.heroId))
      })
      // A themeless bar is better than a broken one.
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [refreshToken])

  return useHeroTheme(heroId)
}
