import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion, type Variants } from 'framer-motion'
import { SpiderAnimation } from '@renderer/shared/SpiderAnimation'
import { playThwip } from '@renderer/shared/sound'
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

  const resolve = useCallback(
    (action: PopupAction) => {
      if (!payload || resolving.current) return
      resolving.current = true
      const { kind, id } = payload
      // Clear first so AnimatePresence can retract the card, then commit.
      setPayload(null)
      window.api.popup.setInteractive(false)
      window.setTimeout(
        () => void window.api.popup.action(kind, id, action),
        reducedMotion ? 0 : 340
      )
    },
    [payload, reducedMotion]
  )

  // The window is shown without focus, so these only apply once you click it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Enter') resolve('done')
      if (e.key === 'Escape') resolve(payload?.kind === 'nudge' ? 'dismiss' : 'snooze')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [resolve, payload])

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

  return (
    <div className="stage">
      <AnimatePresence>
        {payload && (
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

            <SpiderAnimation className="rig-spider" width={84} playToken={payload.firedAt} />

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
                {isNudge ? (
                  <button className="pill" onClick={() => resolve('dismiss')}>
                    Not now
                  </button>
                ) : (
                  <button className="pill" onClick={() => resolve('snooze')}>
                    Snooze {payload.snoozeMinutes}m
                  </button>
                )}
              </div>

              {payload.note && <p className="popup-note">{payload.note}</p>}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
