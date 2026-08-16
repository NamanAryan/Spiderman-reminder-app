import type { PopupKind } from './types'

/**
 * The line Spider-Man says in the speech bubble, with the task woven into the
 * sentence rather than tacked on. Tasks are quoted so a terse one ("gym") still
 * reads as a thing being referred to, not as a broken sentence.
 *
 * Lines are picked deterministically from the id + firing time, so the same
 * popup never changes its wording mid-life but consecutive ones vary.
 */

const REMINDER_LINES = [
  'Don’t make me swing back here. {t}, remember?',
  'You set this one yourself: {t}.',
  'Friendly neighbourhood nag. {t}.',
  'Hanging around until you deal with {t}.',
  'Upside down and still keeping track of {t} for you.',
  'Timer’s up on {t}. I don’t make the rules.',
  'This is your cue: {t}.'
]

const NUDGE_LINES = [
  'Still on today’s list: {t}.',
  'While you’re down there, how about {t}?',
  'Picking one at random: {t}.',
  'Knock out {t} and I’ll stop hovering.',
  'Your list keeps bringing up {t}.',
  'No rush. Except, you know, {t}.',
  'Two hands free up here. Yours could be doing {t}.'
]

export function speak(kind: PopupKind, task: string, seed: number | string): string {
  const lines = kind === 'nudge' ? NUDGE_LINES : REMINDER_LINES
  return lines[hash(String(seed)) % lines.length].replace('{t}', `“${task.trim()}”`)
}

/**
 * What he says when a list is empty. Written for each screen rather than shared,
 * because "nothing scheduled" and "no history yet" are different kinds of empty
 * and a generic line reads as filler on at least one of them.
 *
 * These are original lines in his voice, not quotations from the films or
 * comics — shipping verbatim dialogue would be reproducing someone else's work.
 */
export type IdleContext = 'today' | 'upcoming' | 'history'

const IDLE_LINES: Record<IdleContext, string[]> = {
  today: [
    'Nothing on the list. Enjoy the quiet. I’ll be up here.',
    'Empty list. Either you’re ahead, or you haven’t written it down yet.',
    'No todos today. The city’s calm and so is your afternoon.',
    'Blank slate. I’ll stay out of your way until it isn’t.',
    'Nothing to chase today. Rare. Take it.'
  ],
  upcoming: [
    'Nothing scheduled. No alarms, no swinging in.',
    'Your calendar’s clear. Mine too, for once.',
    'No reminders set. I’ll stay off your screen until there are.',
    'Nothing due. Quiet nights don’t come around often.',
    'All clear up here. Nothing to drop on you.'
  ],
  history: [
    'No history yet. Everyone starts on an empty page.',
    'Nothing finished yet. That’s just the first panel.',
    'Blank record. Give it a day.',
    'No track record so far. Those take time.',
    'Nothing behind you yet. Plenty ahead.'
  ]
}

export function idleLine(context: IdleContext, seed: number | string): string {
  const lines = IDLE_LINES[context]
  return lines[hash(String(seed) + context) % lines.length]
}

/** Small stable string hash — only needs to spread evenly across a short list. */
function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h)
}
