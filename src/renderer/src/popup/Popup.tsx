import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion, type Variants } from 'framer-motion'
import { HeroAnimation } from '@renderer/shared/HeroAnimation'
import { playThwip } from '@renderer/shared/sound'
import { getHero, heroCssVars } from '@shared/heroes'
import { formatSnooze } from '@shared/time'
import type { PopupAction, PopupPayload } from '@shared/types'

/**
 * How far above its resting place the rig starts. Short on purpose: it should
 * settle into the corner with a small bounce, not swing down across the screen.
 */
const DROP_FROM = -132

export function Popup(): React.JSX.Element {
  const [payload, setPayload] = useState<PopupPayload | null>(null)
  const reducedMotion = useReducedMotion()
  // Guards against a double action while the exit animation plays.
  const resolving = useRef(false)

  useEffect(() => {
    return window.api.popup.onShow((next) => {
      resolving.current = false
      setPayload(next)
      if (next.soundEnabled) playThwip()
    })
  }, [])

  // Open state of the snooze menu, reset whenever a new item arrives.
  const [snoozeOpen, setSnoozeOpen] = useState(false)
  useEffect(() => setSnoozeOpen(false), [payload?.firedAt])

  const resolve = useCallback(
    (action: PopupAction, minutes?: number) => {
      if (!payload || resolving.current) return
      resolving.current = true
      const { kind, id } = payload
      // Clear first so AnimatePresence can retract the card, then commit.
      setPayload(null)
      setSnoozeOpen(false)
      window.api.popup.setInteractive(false)
      window.setTimeout(
        () => void window.api.popup.action(kind, id, action, minutes),
        reducedMotion ? 0 : 340
      )
    },
    [payload, reducedMotion]
  )

  // The window is shown without focus, so these only apply once you click it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Enter') resolve('done')
      if (e.key === 'Escape') {
        // Escape closes the menu first, so it isn't a trap you can't back out of.
        if (snoozeOpen) setSnoozeOpen(false)
        else resolve('snooze')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [resolve, snoozeOpen])

  const rigVariants: Variants = reducedMotion
    ? {
        hidden: { opacity: 0, y: 0, rotate: 0 },
        visible: { opacity: 1, y: 0, rotate: 0, transition: { duration: 0.15 } },
        exit: { opacity: 0, transition: { duration: 0.12 } }
      }
    : {
        hidden: { y: DROP_FROM, rotate: -1.5 },
        visible: {
          y: 0,
          rotate: 0,
          // Enough damping to stop after one small overshoot — the line has a
          // little give, but it isn't a pendulum.
          transition: { type: 'spring', stiffness: 210, damping: 17, mass: 0.9 }
        },
        exit: {
          y: DROP_FROM,
          rotate: 1,
          transition: { duration: 0.24, ease: [0.55, 0, 0.85, 0.2] }
        }
      }

  const isNudge = payload?.kind === 'nudge'

  // Who fires is decided in the main process and arrives on the payload, so the
  // popup never assumes a hero — it looks up whoever it was sent.
  const hero = payload ? getHero(payload.heroId) : null

  // The default already has its own button, so it doesn't need a menu row too.
  const presets = (payload?.snoozePresets ?? []).filter((m) => m !== payload?.snoozeMinutes)

  // One line of small print. The queue note is the more urgent of the two, so a
  // streak only speaks up when there's nothing else to say — and only once it's
  // long enough to be worth protecting.
  const footnote =
    payload?.note ?? (payload && payload.streak >= 2 ? `${payload.streak} day streak` : null)

  return (
    <div
      className="stage"
      // Set on the stage rather than the rig so the accent survives the exit
      // animation, which unmounts everything inside AnimatePresence.
      style={hero ? (heroCssVars(hero) as React.CSSProperties) : undefined}
    >
      <AnimatePresence>
        {payload && hero && (
          <motion.div
            key={payload.id + payload.firedAt}
            className="rig"
            variants={rigVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            // Pivot well above the window so the rotation reads as a pendulum
            // swinging on a long line, not a card spinning on its own centre.
            style={{ transformOrigin: '50% -180px' }}
            onMouseEnter={() => window.api.popup.setInteractive(true)}
            onMouseLeave={() => window.api.popup.setInteractive(false)}
          >
            <span className="thread" aria-hidden="true" />

            <HeroAnimation
              hero={hero}
              className="rig-hero"
              width={84}
              playToken={payload.firedAt}
            />

            <motion.div
              className="bubble-wrap"
              initial={reducedMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reducedMotion ? 0 : 0.22, duration: 0.28 }}
            >
              <div className="bubble" role="alert">
                <span className="bubble-tail" aria-hidden="true" />
                <p className="bubble-text">{payload.say}</p>
              </div>

              <div className="popup-actions">
                <button className="pill pill-primary" onClick={() => resolve('done')}>
                  Done
                </button>

                {/* Snooze is now offered for nudges too: the difference is what
                    it means. On a reminder it moves the next fire; on a nudge it
                    only quiets the interruption, leaving the todo on the list. */}
                <div className="pill-split">
                  <button
                    className="pill pill-split-main"
                    onClick={() => resolve('snooze')}
                    title={
                      isNudge
                        ? 'Stop nudging about this for a while'
                        : 'Push this reminder out'
                    }
                  >
                    Snooze {formatSnooze(payload.snoozeMinutes)}
                  </button>
                  {presets.length > 0 && (
                    <button
                      className="pill pill-split-more"
                      aria-label="Other snooze lengths"
                      aria-expanded={snoozeOpen}
                      onClick={() => setSnoozeOpen((open) => !open)}
                    >
                      <svg width="9" height="6" viewBox="0 0 9 6" aria-hidden="true">
                        <path
                          d="M1 1l3.5 3.5L8 1"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>
                  )}

                  {snoozeOpen && presets.length > 0 && (
                    <div className="snooze-menu" role="menu">
                      {presets.map((minutes) => (
                        <button
                          key={minutes}
                          role="menuitem"
                          className="snooze-option"
                          onClick={() => resolve('snooze', minutes)}
                        >
                          {formatSnooze(minutes)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {isNudge && (
                  <button className="pill" onClick={() => resolve('dismiss')}>
                    Not now
                  </button>
                )}
              </div>

              {footnote && <p className="popup-note">{footnote}</p>}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
