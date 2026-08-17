import type { HeroId } from './heroes'
import { DEFAULT_HERO_ID, isHeroId } from './heroes'
import type { PopupKind } from './types'

/**
 * What the hero says, with the task woven into the sentence rather than tacked
 * on. Tasks are quoted so a terse one ("gym") still reads as a thing being
 * referred to, not as a broken sentence.
 *
 * Lines are picked deterministically from the id + firing time, so the same
 * popup never changes its wording mid-life but consecutive ones vary.
 *
 * Every line here is original, written in each character's register. None of it
 * is quoted from the films or comics — shipping verbatim dialogue would be
 * reproducing someone else's work.
 *
 * ## Tone
 *
 * `in-character` gives each hero their own voice, which is what makes choosing
 * a hero mean anything beyond the accent colour. `plain` drops the personality
 * entirely for anyone who wants a task manager rather than a comic — the same
 * neutral bank regardless of who's on screen.
 */

export type Tone = 'in-character' | 'plain'

export const TONES: { id: Tone; label: string; hint: string }[] = [
  {
    id: 'in-character',
    label: 'In character',
    hint: 'Each hero speaks in their own voice.'
  },
  {
    id: 'plain',
    label: 'Plain',
    hint: 'Neutral wording, whichever hero is on screen.'
  }
]

export type IdleContext = 'today' | 'upcoming' | 'history'

interface VoiceBank {
  /** A scheduled reminder coming due. */
  reminder: string[]
  /** A random nudge about something still on today's list. */
  nudge: string[]
  /** Empty-state lines, written per screen — "nothing scheduled" and "no
   *  history yet" are different kinds of empty and a shared line reads as
   *  filler on at least one of them. */
  idle: Record<IdleContext, string[]>
}

const SPIDER_MAN: VoiceBank = {
  reminder: [
    'Don’t make me swing back here. {t}, remember?',
    'You set this one yourself: {t}.',
    'Friendly neighbourhood nag. {t}.',
    'Hanging around until you deal with {t}.',
    'Upside down and still keeping track of {t} for you.',
    'Timer’s up on {t}. I don’t make the rules.',
    'This is your cue: {t}.'
  ],
  nudge: [
    'Still on today’s list: {t}.',
    'While you’re down there, how about {t}?',
    'Picking one at random: {t}.',
    'Knock out {t} and I’ll stop hovering.',
    'Your list keeps bringing up {t}.',
    'No rush. Except, you know, {t}.',
    'Two hands free up here. Yours could be doing {t}.'
  ],
  idle: {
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
}

const IRON_MAN: VoiceBank = {
  reminder: [
    'I built a machine that remembers things so you wouldn’t have to. {t}.',
    'Flagging {t}, because apparently that’s what I do now.',
    'Running the numbers on {t}. They say do it.',
    'Scheduled by you, escalated by me: {t}.',
    'I could automate this. I can’t automate {t}.',
    'Priority one, allegedly: {t}.',
    'You wrote {t} down. I’m simply the delivery system.'
  ],
  nudge: [
    'Idle cycles detected. Suggest {t}.',
    'Pulling {t} off the stack while you’re not busy.',
    'Optimal use of the next ten minutes: {t}.',
    'I’d do {t} myself, but the suit doesn’t fit you.',
    'Small thing, big return: {t}.',
    'Efficiency note: {t} is still open.',
    'Everything on this list is solvable. Starting with {t}.'
  ],
  idle: {
    today: [
      'List’s empty. Either you’re efficient or you’re avoiding the intake form.',
      'Nothing queued. Enjoy the downtime, it’s a limited run.',
      'No tasks today. The system is idle and so, apparently, are you.',
      'Clean board. I’d take credit, but you did this one.',
      'Nothing to optimise. Deeply unsatisfying.'
    ],
    upcoming: [
      'No reminders scheduled. Nothing to route to you.',
      'Calendar’s empty. That’s either freedom or an oversight.',
      'Nothing inbound. I’ll keep the systems warm.',
      'No future items. The forecast is uneventful.',
      'Queue’s clear. Don’t get used to it.'
    ],
    history: [
      'No record yet. Every dataset starts empty.',
      'Nothing logged. Give me something to graph.',
      'Blank history. Statistically, that changes fast.',
      'No completions on file. Yet.',
      'Empty archive. We’ll fix that.'
    ]
  }
}

const CAPTAIN_AMERICA: VoiceBank = {
  reminder: [
    'You gave your word on this one: {t}.',
    'Time to see {t} through.',
    'No shortcuts here. {t}.',
    'You planned for this moment: {t}.',
    'It’s the small commitments that hold. {t}.',
    'Steady now — {t}.',
    'Nothing complicated about it: {t} needs doing.'
  ],
  nudge: [
    'While there’s time: {t}.',
    'One thing at a time. Right now, {t}.',
    'Still standing between you and a clear day: {t}.',
    'Do the hard one first. Today that’s {t}.',
    'You’ve got more left in you. {t}.',
    'Worth finishing: {t}.',
    'It counts even when nobody’s watching. {t}.'
  ],
  idle: {
    today: [
      'Nothing on the list. You’ve earned the quiet.',
      'Clear day. Rest is part of the work.',
      'Nothing needs doing right now. That’s allowed.',
      'Empty list. Take the morning back.',
      'All clear. Good.'
    ],
    upcoming: [
      'Nothing scheduled ahead. The road’s open.',
      'No reminders waiting. Plan when you’re ready.',
      'Nothing due. Sometimes that’s exactly right.',
      'Calendar’s clear. No orders to follow.',
      'Nothing on the horizon yet.'
    ],
    history: [
      'No history yet. Everyone starts somewhere.',
      'Nothing recorded. The work comes first, the record follows.',
      'Empty page. Fill it a day at a time.',
      'No finished items yet. That’ll change.',
      'Nothing behind you. Plenty of road ahead.'
    ]
  }
}

const THOR: VoiceBank = {
  reminder: [
    'The hour is upon you, and the hour demands {t}.',
    'You swore an oath to yourself. It was {t}.',
    'Attend to {t}, and let it trouble you no longer.',
    'I have carried word across the realms for less than {t}.',
    'Hear me: {t} awaits.',
    'A small labour, {t}, and yet it remains undone.',
    'The appointed moment has come. {t}.'
  ],
  nudge: [
    'There is glory yet in {t}.',
    'The day is long and {t} is not yet vanquished.',
    'Take up {t}, and be done with it.',
    'A worthy foe remains upon your list: {t}.',
    'I would strike down {t} myself, were it mine to strike.',
    'Your list still speaks of {t}.',
    'Let it not be said you left {t} standing.'
  ],
  idle: {
    today: [
      'Your list is bare. Even warriors are granted peace.',
      'No labours today. Rest is not defeat.',
      'Nothing demands you. A rare and worthy thing.',
      'The day asks nothing. Take it gladly.',
      'An empty list, and an easy sky.'
    ],
    upcoming: [
      'Nothing is foretold. The days ahead are yours.',
      'No summons wait for you.',
      'The road ahead is quiet. Enjoy the silence.',
      'Nothing approaches. Not yet.',
      'No appointed hours. Rest easy.'
    ],
    history: [
      'No deeds recorded. Every saga begins unwritten.',
      'Your chronicle is empty. Fill it.',
      'No victories yet. They will come.',
      'The record is bare. So began every legend.',
      'Nothing written. The first page waits.'
    ]
  }
}

const BLACK_WIDOW: VoiceBank = {
  reminder: [
    'You scheduled this. {t}. Clock’s run out.',
    '{t}. That’s the job.',
    'No point pretending you forgot. {t}.',
    'On the clock: {t}.',
    'You set the time yourself. It’s now, and it’s {t}.',
    'Quick and clean: {t}.',
    'This one’s due. {t}.'
  ],
  nudge: [
    'Still open: {t}.',
    'Window’s good right now. {t}.',
    'One item, no drama: {t}.',
    'You’ve been circling {t} all day.',
    'Take {t} while it’s easy.',
    'It’s not getting smaller. {t}.',
    'Loose end: {t}.'
  ],
  idle: {
    today: [
      'Nothing on the board. Don’t go looking for work.',
      'List’s clear. Take the quiet, it doesn’t last.',
      'Nothing today. Fine by me.',
      'Empty list. That’s a good day.',
      'No tasks. Stand down.'
    ],
    upcoming: [
      'Nothing scheduled. No surprises.',
      'Clear ahead. Keep it that way.',
      'No reminders set. Nothing coming.',
      'Calendar’s empty. Rare.',
      'Nothing pending.'
    ],
    history: [
      'No record. Sometimes that’s the point.',
      'Nothing logged yet.',
      'Clean file. It won’t stay that way.',
      'No history. Start making some.',
      'Empty. For now.'
    ]
  }
}

const WOLVERINE: VoiceBank = {
  reminder: [
    'You wrote it down. {t}. Go.',
    'It’s time. {t}.',
    'I’m not asking twice. {t}.',
    'Still {t}. Still not done.',
    'Do {t}. Then I’ll leave you alone.',
    'This the part where you do {t}.',
    'You set this. Live with it. {t}.'
  ],
  nudge: [
    'Hey. {t}.',
    'You’re not busy. {t}.',
    '{t}. Won’t take long.',
    'Been sittin’ there all day: {t}.',
    'Just do {t} already.',
    'One thing. {t}.',
    'Get {t} off the list.'
  ],
  idle: {
    today: [
      'Nothin’ on the list. Don’t waste it lookin’ for something.',
      'Empty. Good.',
      'No tasks. Go outside.',
      'Nothin’ today. Enjoy it.',
      'List’s clear. Rare enough.'
    ],
    upcoming: [
      'Nothin’ scheduled. Suits me.',
      'No reminders. Nothin’ comin’.',
      'Clear ahead. Leave it that way.',
      'Nothin’ due. Good.',
      'Empty calendar. Best kind.'
    ],
    history: [
      'No history. Everybody starts at nothin’.',
      'Nothin’ done yet. So do somethin’.',
      'Empty. Fix that.',
      'No record. Not yet.',
      'Blank. Give it time.'
    ]
  }
}

/** Hero-agnostic wording for anyone who'd rather not be talked to in character. */
const PLAIN: VoiceBank = {
  reminder: [
    'Reminder: {t}.',
    '{t} is due now.',
    'Scheduled: {t}.',
    'This is your reminder for {t}.',
    '{t} — due.'
  ],
  nudge: [
    'Still on today’s list: {t}.',
    'Not done yet: {t}.',
    'Outstanding: {t}.',
    '{t} is still open.',
    'From today’s list: {t}.'
  ],
  idle: {
    today: [
      'No todos for today.',
      'Today’s list is empty.',
      'Nothing on the list.'
    ],
    upcoming: [
      'No reminders scheduled.',
      'Nothing upcoming.',
      'No scheduled reminders.'
    ],
    history: ['No history yet.', 'Nothing completed yet.', 'No records yet.']
  }
}

const VOICES: Record<HeroId, VoiceBank> = {
  spiderman: SPIDER_MAN,
  ironman: IRON_MAN,
  cap: CAPTAIN_AMERICA,
  thor: THOR,
  blackwidow: BLACK_WIDOW,
  wolverine: WOLVERINE
}

export function isTone(value: unknown): value is Tone {
  return value === 'in-character' || value === 'plain'
}

/** Stored tone values degrade to in-character, matching the shipped default. */
export function resolveTone(value: unknown): Tone {
  return isTone(value) ? value : 'in-character'
}

function bankFor(heroId: unknown, tone: unknown): VoiceBank {
  if (resolveTone(tone) === 'plain') return PLAIN
  return VOICES[isHeroId(heroId) ? heroId : DEFAULT_HERO_ID]
}

export function speak(
  kind: PopupKind,
  task: string,
  seed: number | string,
  heroId: HeroId | string = DEFAULT_HERO_ID,
  tone: Tone | string = 'in-character'
): string {
  const bank = bankFor(heroId, tone)
  const lines = kind === 'nudge' ? bank.nudge : bank.reminder
  return lines[hash(String(seed)) % lines.length].replace('{t}', `“${task.trim()}”`)
}

export function idleLine(
  context: IdleContext,
  seed: number | string,
  heroId: HeroId | string = DEFAULT_HERO_ID,
  tone: Tone | string = 'in-character'
): string {
  const lines = bankFor(heroId, tone).idle[context]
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
