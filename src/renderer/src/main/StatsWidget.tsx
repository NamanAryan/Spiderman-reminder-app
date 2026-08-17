import { useMemo } from 'react'
import { computeStats, streakLabel } from '@shared/stats'
import type { HistoryEntry, Todo } from '@shared/types'

/**
 * The strip above today's list: how the streak is doing, and a few totals.
 *
 * Everything is derived from the todos and history already in memory, so this
 * adds no IPC and no stored counters — see `shared/stats.ts` for why.
 */

interface Props {
  todos: Todo[]
  history: HistoryEntry[]
  today: string
}

export function StatsWidget({ todos, history, today }: Props): React.JSX.Element | null {
  const stats = useMemo(() => computeStats(todos, history, today), [todos, history, today])

  // Nothing to show before there's any history at all — an empty widget full of
  // zeroes is worse than no widget.
  if (stats.daysTracked === 0) return null

  const { streak } = stats
  const progress = stats.todayTotal > 0 ? stats.todayDone / stats.todayTotal : 0

  // No hero properties are set here: App applies the active hero at the document
  // root, so the streak figure and the progress bar inherit them like the rest of
  // the window.
  return (
    <section className="stats" aria-label="Your progress">
      <div className={`stat stat-streak${streak.current > 0 ? ' is-live' : ''}`}>
        <span className="stat-value tnum">{streak.current}</span>
        <span className="stat-label">
          day{streak.current === 1 ? '' : 's'} streak
          {streak.atRisk && <span className="stat-warn"> · at risk</span>}
        </span>
      </div>

      <div className="stat">
        <span className="stat-value tnum">
          {stats.todayDone}
          <span className="stat-of">/{stats.todayTotal}</span>
        </span>
        <span className="stat-label">done today</span>
      </div>

      <div className="stat">
        <span className="stat-value tnum">{stats.weekDone}</span>
        <span className="stat-label">this week</span>
      </div>

      <div className="stat">
        <span className="stat-value tnum">{streak.longest}</span>
        <span className="stat-label">best run</span>
      </div>

      {/* A single bar for today, so the numbers have something to sit against. */}
      <div className="stat-bar" aria-hidden="true">
        <div className="stat-bar-fill" style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>

      <p className="stats-note">{streakNote(streak, stats.todayTotal)}</p>
    </section>
  )
}

/**
 * One line of plain-language state. Deliberately not in the hero's voice: this
 * sits in the main window where the tone is neutral, and a quip here would read
 * as noise every time you open the app rather than once when something fires.
 */
function streakNote(
  streak: { current: number; longest: number; todayCleared: boolean; atRisk: boolean },
  todayTotal: number
): string {
  if (streak.todayCleared) {
    return streak.current === streak.longest && streak.current > 1
      ? `Today's clear — that's your best run yet at ${streakLabel(streak.current)}.`
      : `Today's list is clear. Streak stands at ${streakLabel(streak.current)}.`
  }
  if (streak.atRisk) {
    return todayTotal === 0
      ? `${streakLabel(streak.current)} on the board. Add something today to keep it.`
      : `${streakLabel(streak.current)} on the board. Finish today's list to keep it.`
  }
  if (todayTotal === 0) return 'Nothing on today’s list yet.'
  return 'Clear the list today to start a streak.'
}
