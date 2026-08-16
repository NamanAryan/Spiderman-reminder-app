# Spider Reminders

A local-only desktop app with two ways of being reminded of things, and one
mascot delivering both: Spider-Man lowers himself into the top-right corner of
your screen on a web line and says it in a speech balloon.

- **Scheduled reminders** fire at a time you pick, once or on a repeat.
- **Daily todos** have no time at all. During your work hours the app picks one
  at random and nudges you about it, at a random interval, until the list is
  clear.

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

The nudge popup offers **Done** (completes that specific todo) and **Not now**
(closes; the todo stays pending for a future nudge).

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

## Do not disturb

`Ctrl+Shift+D` from anywhere, a toggle in Settings, or the tray menu. While it's
on, nothing pops up at all — neither kind.

Reminders that come due during DND are **not** consumed. They stay due in the
database, so switching DND off brings them straight back rather than losing them.
Nudges simply aren't rolled while it's on.

The only indicator is the words *Do not disturb* in the top bar while it's
active; clicking them lifts it. No dot, no colour, no badge.

## When something fires

Spider-Man drops a short distance into the top-right corner, settles with one
small bounce, and speaks in a comic balloon whose tail points up at his head. He
waits — nothing auto-dismisses.

The task is woven into what he says rather than tacked on, and the wording is
picked from the item's id and firing time, so one popup never changes its mind
mid-life but consecutive ones vary.

- **Done** — one-off reminders are marked complete; recurring ones roll forward to
  their next occurrence. Logged to history either way.
- **Snooze** — pushes the next fire out by 10 minutes (configurable) without
  touching the underlying schedule, so a daily reminder stays daily.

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

`animation_spider.svg` is a **SMIL-animated SVG** (a Lottie export), not Lottie
JSON, so `lottie-react` can't play it. It's inlined and driven through the SVG
timeline API instead — `setCurrentTime` to rewind, `pauseAnimations` to stop.
Three quirks of the export are corrected in `SpiderAnimation.tsx`:

1. It opens with an opaque white 32×32 rect (Lottie's backing "solid" layer),
   which paints a white square over the whole card. It's stripped at module load.
2. The artwork occupies x 10.9–21.0, y 0–20.9 of a 32×32 viewBox. The viewBox is
   retargeted to those bounds so the figure fills its box.
3. The timeline drops the figure in over ~800ms and then yanks it back off the top
   of the frame, forever. We play the drop once and freeze on the settled frame.

The artwork carries its own web line at the top, which is why the CSS thread hands
off into it cleanly.

## Look

- **Palette** — a true neutral near-black ground (`#0A0A0C`). The suit's red
  (`#C81E29`) marks the primary action and anything overdue; the suit's blue
  (`#1F4E8C`) marks active and focus state. They never sit next to each other,
  and nothing else in the interface is coloured.
- **Web texture** — generated by `scripts/gen-web.js` into `styles/web.css` as an
  inline SVG data URI, anchored to the top-right of the window at ~5% stroke
  opacity. Opacity is baked into the stroke because a CSS `background-image`
  can't carry its own. Not applied to the pop-up: that window is transparent, so
  a faint web there would sit on the desktop rather than on a surface.
- **Icon** — `scripts/gen-icons.js` draws the mask (red ground, web lines from
  the crown, two tilted eyes) with no image dependencies. It is set explicitly on
  the BrowserWindow; without that a dev run shows Electron's default atom, which
  is what looked like a React logo.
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
    windows.ts     the three windows and their geometry
    ipc.ts         every ipcMain handler
    shortcuts.ts   global shortcut registration
    autostart.ts   login item
    tray.ts        tray icon and menu
  preload/       contextBridge surface — no raw ipcRenderer in renderers
  shared/        types, the IPC contract, time maths, parser, Spidey lines
  renderer/
    src/main/      main window
    src/popup/     pop-up window
    src/quickadd/  quick-add bar
    src/shared/    SpiderAnimation, Icon, sound
    src/styles/    base tokens + per-window CSS
scripts/gen-icons.js   generates tray/app PNGs with zero image deps
```
