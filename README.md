# Spider Reminders

A local-only desktop app with two ways of being reminded of things, and a
superhero delivering both: your chosen hero lowers into the top-right corner of
your screen and says it in a speech balloon.

- **Scheduled reminders** fire at a time you pick, once or on a repeat.
- **Daily todos** have no time at all. During your work hours the app picks one
  at random and nudges you about it, at a random interval, until the list is
  clear.

Pick from six heroes in Settings. Choosing one renames the app, swaps its icon,
retints the whole interface and changes what it says to you — see [Heroes](#heroes).

No account, no server, no sync — everything lives in one JSON file on this machine.

## Run it

```bash
npm install     # also generates the icons and the web texture
npm run dev     # electron-vite dev server + Electron, with HMR
npm run build   # typecheck + bundle to out/
npm start       # run the built app
npm run pack    # unpacked build into dist/win-unpacked, for quick testing
npm run dist    # full NSIS installer into dist/
npm run assets  # regenerate icons + web texture
```

## The three windows

| Window        | What it is                                                                    |
| ------------- | ----------------------------------------------------------------------------- |
| **Main**      | Today, Upcoming, History, Settings, and a separate Add page. Closing it hides to the tray. |
| **Pop-up**    | Frameless, transparent, always-on-top, flush with the top-right of the screen. |
| **Quick add** | Frameless bar that drops from the top edge on `Ctrl+Shift+Space`, from anywhere. |

The pop-up and quick-add windows are created at launch and reused, so the first
reminder of the day doesn't pay for a cold renderer start mid-animation.

## Daily todos and random nudges

Todos belong to a single calendar day and carry no clock time. Add them in a
morning planning pass or as the day goes; it's the same list either way.

While you're inside your work hours and today's list still has something open,
the nudge loop rolls a random delay inside your configured range, waits it out,
shows **one** pending todo, then rolls again. It goes silent the moment the list
is clear, and outside work hours entirely. Least-recently-nudged todos come up
first, so a long list rotates instead of fixating on one task.

The nudge popup offers **Done** (completes that todo), **Snooze** (stops the
nudging for a while — the todo stays on today's list) and **Not now** (closes; the
todo stays pending for a future nudge).

Defaults, all editable in Settings: work hours **10:00–19:00**, interval
**45–120 minutes**. Ranges that wrap past midnight are handled.

### Day rollover

At the first launch of a new day, unfinished todos from earlier days appear as a
banner on Today with a checkbox each: carry the ones you still mean to do onto
today, archive the rest. It's a banner rather than a modal so it can't block
anything, and it's asked once per day.

Carried todos are tagged `carried over` and remember the day they came from.

## Adding reminders and todos

**In the main window** — the **Add** page (the `+ Add` button on Today or
Upcoming). Pick todo or scheduled reminder, fill it in, and either add another or
add and close. Typing a reminder like `gym at 6pm` offers to fill the time field
for you.

**From anywhere** — `Ctrl+Shift+Space` drops the quick-add bar. `Tab` switches it
between adding a reminder and adding a todo. For reminders it parses a small,
fixed set of time phrases and shows you what it understood before you commit:

| You type                       | You get                        |
| ------------------------------ | ------------------------------ |
| `stretch in 20m`               | one-off, 20 minutes from now   |
| `call mum at 6pm`              | one-off, today (or tomorrow)   |
| `standup daily at 9:15`        | daily at 09:15                 |
| `review every friday at 4pm`   | weekly on Friday at 16:00      |
| `pay rent tomorrow at 10am`    | one-off tomorrow at 10:00      |
| `deploy at 18:30`              | 24-hour times                  |
| `lunch at noon`, `at midnight` | named times                    |

The rule that keeps it honest: **a bare number is never a time.** A number only
reads as a clock time when something marks it as one — an `at`/`@` in front, an
`am`/`pm` behind, or an `H:MM` colon. Without that rule `buy 2 apples at 5pm`
parses the 2 as 2 o'clock and quietly eats it out of your text.

Anything it doesn't recognise stays in the text rather than being guessed at, and
an invalid time (`at 25pm`) never removes what you typed — it says so instead.
With no time phrase at all it lands 15 minutes out and tells you.

The shortcut is rebindable in Settings. If the chord you pick is already owned by
another app, the change is rejected and the previous shortcut stays live.

## Heroes

Six heroes ship, chosen in **Settings → Hero**. Picking one changes the app's
name, its icon, the whole interface's accent colours, the background texture and
what it says to you.

| Hero | id | Primary | Secondary | Emblem | Background |
| ---- | -- | ------- | --------- | ------ | ---------- |
| Spider-Man | `spiderman` | `#C41E3A` | `#1B3A6B` | web mask | radial web |
| Iron Man | `ironman` | `#A6151C` | `#FFB800` | faceplate | HUD dial |
| Captain America | `cap` | `#3B5998` | `#C8102E` | shield and star | shield banding |
| Thor | `thor` | `#7A1F2B` | `#8C8C8C` | Mjolnir | forked lightning |
| Black Widow | `blackwidow` | `#1A1A1A` | `#A6151C` | hourglass | hourglass on a tactical weave |
| Wolverine | `wolverine` | `#F2C037` | `#1B3A6B` | three claws | three raked claw swipes |

The roster lives in `src/shared/heroes.ts`, in `shared/` rather than the renderer
because the main process resolves the hero before the popup payload is sent.

Alongside the global default you can pin a **different hero per popup kind** —
one for scheduled reminders, another for random nudges — and set **Tone** to
either *In character* (each hero's own lines) or *Plain* (neutral wording).

### What follows the hero, and what can't

Runtime: window title, taskbar and tray icon, tray tooltip and menu, every accent
colour, the background texture, the balloon rim, and the voice lines.

Build-time, so it stays `Spider Reminders`: the installer, the executable, the
Start Menu shortcut and the appId. electron-builder writes those once. The data
file keeps its own name too — renaming it would orphan every stored reminder.

### Placeholder artwork

Only Spider-Man has a real animation. The other five point `lottiePath` at his
file and are **recoloured to their own primary**, so the roster is visually
distinct today without inventing artwork. Swapping in a real export is meant to be
a one-string edit:

1. Drop the file into `src/renderer/assets/heroes/`.
2. Change that hero's `lottiePath` in `heroes.ts`.

Nothing else changes. Assets are resolved through a build-time glob over that
folder rather than an import per hero, so a new file needs no new import
statement; `isPlaceholder()` is derived from `lottiePath`, so the "borrowing
Spider-Man's animation" note in Settings clears itself.

`lottiePath` is matched on its **basename, ignoring the extension**. The configured
paths say `.json` because these began as Lottie exports, but what Lottie produced
is SMIL SVG — so `assets/heroes/thor.json` and `assets/heroes/thor.svg` both
resolve to `thor.svg`. Genuine Lottie JSON would need a player library, which this
project deliberately doesn't carry.

`render` on a hero entry overrides the viewBox, settle time or backing-rect strip
for an export that doesn't frame like the default. It's optional — omit it and the
defaults apply.

### Contrast

Four of the six primaries are darker than the interface they sit on; Black Widow's
`#1A1A1A` is 1.14:1 against `#0A0A0C`, effectively invisible. Rather than change
the configured values, `onDark()` lifts lightness in HSL only where a colour has to
read on the dark ground — thread, streak figure, progress bar, selected ring,
artwork tint. Hue is preserved, and a colour that already clears 3:1 is returned
unchanged. The configured value is what Settings shows and what the balloon rim
uses, since that sits on near-white.

Button text colour is computed from the fill's luminance rather than fixed to
white, because the roster spans Iron Man's `#FFB800` and Spider-Man's `#1B3A6B`.

### Adding a hero

1. Add an entry to `HERO_IDS` and `HEROES` in `src/shared/heroes.ts`.
2. Add a voice bank to `VOICES` in `src/shared/voice.ts`.
3. Add an emblem to `EMBLEMS` in `scripts/gen-icons.js` and a motif to `MOTIFS` in
   `scripts/gen-web.js` — both throw if a hero has no entry, so nothing ships
   half-themed.
4. Run `npm run assets`.

## Streaks and stats

The widget above today's list shows the current streak, today's progress, the
week's total and your best run. Toggle it under **Settings → Progress**; it stays
hidden until there's at least one day on record.

A streak counts **consecutive days you cleared the whole list**. Two rules worth
knowing:

- A day with **no todos breaks it**. The streak means "days you finished what you
  set out to do", and a day you never opened the app isn't one of those.
- **Today is exempt while in progress.** An unfinished today leaves yesterday's
  run standing until midnight, flagged *at risk*, rather than zeroing it at 00:01.

Everything is derived from the stored todos and history in `shared/stats.ts`
rather than kept as a counter. A counter has to be correct after every edit,
delete, carry-over and midnight rollover, and rots the first time one path forgets
to update it.

## Do not disturb

`Ctrl+Shift+D` from anywhere, a toggle in Settings, or the tray menu. While it's
on, nothing pops up at all — neither kind.

Reminders that come due during DND are **not** consumed. They stay due in the
database, so switching DND off brings them straight back rather than losing them.
Nudges simply aren't rolled while it's on.

The only indicator is the words *Do not disturb* in the top bar while it's
active; clicking them lifts it. No dot, no colour, no badge.

## When something fires

Your hero drops a short distance into the top-right corner, settles with one
small bounce, and speaks in a comic balloon whose tail points up at their head.
They wait — nothing auto-dismisses.

The task is woven into what they say rather than tacked on, and the wording is
picked from the item's id and firing time, so one popup never changes its mind
mid-life but consecutive ones vary. Each hero has their own lines — see
[Heroes](#heroes).

- **Done** — one-off reminders are marked complete; recurring ones roll forward to
  their next occurrence. Logged to history either way.
- **Snooze** — a split button. The left half takes your default (10 minutes,
  configurable); the arrow opens the other lengths you have configured. On a
  reminder it pushes the next fire out without touching the underlying schedule,
  so a daily reminder stays daily. On a nudge it only quiets the nudging — the
  todo stays on today's list, because snoozing an interruption should never
  silently defer the work.

If several reminders come due at once they queue; the balloon shows how many are
waiting behind it.

Most of the pop-up window is empty transparent space. It ignores mouse events by
default and only captures clicks while the pointer is actually over the card, so
it never swallows clicks in the corner of your screen.

Sound is off by default. Turn it on in Settings — it's a short synthesised
web-shot, not an audio file.

## Auto-start

Settings → *Start with Windows* uses `app.setLoginItemSettings` and launches to
the tray with `--hidden`. It's deliberately a no-op in development, because the
executable path in a dev run points at `node_modules/electron` and would leave a
broken login entry behind.

## Where the data lives

`%APPDATA%/spider-reminders/spider-reminders.json` — readable, hand-editable JSON.
The exact path is shown in Settings.

Reminders and todos are separate collections. They share nothing beyond an id and
some text, and conflating them would leave one of them carrying fields that never
apply.

`src/main/db.ts` is the only module that knows the storage engine. Swapping
electron-store for SQL means rewriting that file and nothing else.

## About the animation

`spiderman.svg` is a **SMIL-animated SVG** (a Lottie export), not Lottie JSON, so
`lottie-react` can't play it. It's inlined and driven through the SVG timeline API
instead — `setCurrentTime` to rewind, `pauseAnimations` to stop. Three quirks of
the export are corrected in `HeroAnimation.tsx`, each now read from config rather
than hardcoded:

1. It opens with an opaque white 32×32 rect (Lottie's backing "solid" layer),
   which paints a white square over the whole card. It's stripped at module load.
2. The artwork occupies x 10.9–21.0, y 0–20.9 of a 32×32 viewBox. The viewBox is
   retargeted to those bounds so the figure fills its box.
3. The timeline drops the figure in over ~800ms and then yanks it back off the top
   of the frame, forever. We play the drop once and freeze on the settled frame.

The artwork carries its own web line at the top, which is why the CSS thread hands
off into it cleanly.

It is also **the only hero animation that exists**. The other five borrow it,
recoloured to their own primary — see [Heroes](#heroes) for how to drop in a real
one.

## Look

- **Palette** — a true neutral near-black ground (`#0A0A0C`). Accent colour comes
  from the active hero: their **primary** carries identity (balloon rim, thread,
  focus rings, nav underline, streak figure) and their **secondary** carries
  action (primary buttons, toggles, highlights).
- **Semantic colour stays fixed** — overdue items and destructive buttons are
  always red (`#E03340`), whichever hero is active. Black Widow's near-black and
  Wolverine's yellow would destroy both signals, so red means *late or dangerous*
  and the hero colour means *identity*.
- **Background texture** — generated per hero by `scripts/gen-web.js` into
  `styles/web.css`, anchored to the top-right of the window at 3–5.5% opacity.
  Each hero gets their own motif rather than a recoloured web: Spider-Man's radial
  web, Iron Man's HUD dial, Captain America's shield banding, Thor's lightning,
  Black Widow's hourglass on a tactical weave, Wolverine's three raked claw
  swipes. Emitted as
  `[data-hero='<id>']` rules, so switching is one attribute on the root element.
  Opacity is baked into the stroke because a CSS `background-image` can't carry
  its own. Not applied to the pop-up: that window is transparent, so a faint
  texture there would sit on the desktop rather than on a surface.
- **Icon** — `scripts/gen-icons.js` draws one emblem per hero with no image
  dependencies, into `resources/heroes/<id>-{tray,icon}.png`. Colours are read
  from `shared/heroes.ts`, so there is one palette in the repo. The icon is set
  explicitly on the BrowserWindow; without that a dev run shows Electron's
  default atom, which is what looked like a React logo.
- **No status dots, badges, or empty-state help text anywhere.** When a list is
  empty it shows the heading and nothing else.

## Packaging

`npm run dist` produces a Windows installer:

```
dist/Spider Reminders Setup 1.0.0.exe
```

Per-user install, no admin required, Start Menu entry only. The desktop shortcut
is deliberately off; flip `build.nsis.createDesktopShortcut` in package.json to
change that. `npm run pack` skips the installer and leaves a runnable app in
`dist/win-unpacked` for faster testing.

The build config lives in the `build` field of package.json. Windows is the only
configured target.

Two things that will bite you:

**The build is unsigned.** electron-builder reports `no signing info identified,
signing is skipped`, so Windows SmartScreen warns anyone who runs the installer
until they click through *More info -> Run anyway*. Fixing that needs a paid
code-signing certificate.

**electron-builder's winCodeSign download fails on Windows without Developer
Mode.** The archive contains macOS `.dylib` symlinks, and creating symlinks needs
elevated privileges, so extraction aborts with `Cannot create symbolic link: A
required privilege is not held by the client` and takes the whole build with it.
Either enable Developer Mode (Settings -> Privacy & security -> For developers),
or extract the archive yourself without the part that breaks:

```bash
7za x "%LOCALAPPDATA%/electron-builder/Cache/winCodeSign/<downloaded>.7z"   -o"%LOCALAPPDATA%/electron-builder/Cache/winCodeSign/winCodeSign-2.6.0"   -xr!darwin -y
```

The `darwin/` folder is the only part with symlinks and a Windows build never
touches it. Clearing that cache brings the failure back.

## Releases

Built installers are published as GitHub Release assets rather than committed;
`dist/` is ignored. Tag the release to match `version` in package.json.

## Stack

Electron 33 · React 18 · TypeScript · electron-vite · Framer Motion ·
electron-store · node-cron

`better-sqlite3` was specified but is a native module with no Electron-ABI
prebuilds; installing it needs Visual Studio C++ Build Tools, which aren't on this
machine. electron-store (pure JS, atomic writes) is used instead — the spec allowed
it, and `db.ts` keeps the swap contained if you install the toolchain later.

## Layout

```
src/
  main/          Electron main process
    index.ts       lifecycle, single-instance lock
    db.ts          the only module that touches storage
    scheduler.ts   node-cron 15s beat — scheduled reminders
    nudges.ts      node-cron 1min beat — random todo nudges in work hours
    popup.ts       one popup window, two producers: shared presentation queue
    identity.ts    the app's live name and icon, which follow the active hero
    windows.ts     the three windows and their geometry
    ipc.ts         every ipcMain handler
    shortcuts.ts   global shortcut registration
    autostart.ts   login item
    tray.ts        tray icon and menu
  preload/       contextBridge surface — no raw ipcRenderer in renderers
  shared/        types, the IPC contract, time maths, parser, hero roster,
                 per-hero voice lines, streak/stats derivation
  renderer/
    src/main/      main window
    src/popup/     pop-up window
    src/quickadd/  quick-add bar
    src/shared/    HeroAnimation, hero asset loader, hero theme hook, Icon, sound
    src/styles/    base tokens + per-window CSS
scripts/gen-icons.js   per-hero emblem PNGs, zero image deps
scripts/gen-web.js     per-hero background textures as SVG data URIs
```
