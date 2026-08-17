/**
 * Generates the background texture for each hero as an inline SVG data URI.
 *
 * One motif per hero, not a recoloured web: a web only means Spider-Man, so it
 * reads as a leftover the moment Iron Man is on screen.
 *
 *   spiderman   radial web — spokes and sagging arcs
 *   ironman     HUD dial — concentric arcs with radial ticks
 *   cap         shield rings with scattered stars
 *   thor        forked lightning
 *   blackwidow  sparse hourglass lattice
 *   wolverine   three claw slashes
 *
 * Every motif is anchored at the top-right corner of the window — the corner the
 * pop-up drops into — and stays inside that quadrant so content sits on clean
 * ground. Opacity is baked into the stroke rather than applied to the element,
 * because a CSS background-image can't carry its own opacity.
 *
 * The textures are emitted as `[data-hero='<id>']` rules, so switching hero is
 * one attribute on the root element (see `applyHeroTheme`) rather than shipping
 * seven data URIs into JavaScript.
 *
 * Run via `npm run web` (also wired to postinstall). Output is committed as
 * src/renderer/src/styles/web.css so the app never generates it at runtime.
 */
const fs = require('node:fs')
const path = require('node:path')

const SIZE = 680
const CX = SIZE // anchor: top-right corner
const CY = 0
const STROKE = '#EDEDF0'

const rad = (deg) => (deg * Math.PI) / 180
const px = (n) => Math.round(n * 10) / 10
/** Polar from the anchored corner. 90° is straight down, 180° straight left. */
const at = (r, deg) => [px(CX + r * Math.cos(rad(deg))), px(CY + r * Math.sin(rad(deg)))]

/** heroes.ts is TypeScript with no imports, so a bare transform is enough. */
function loadHeroes() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'shared', 'heroes.ts'), 'utf8')
  const js = require('esbuild').transformSync(src, { loader: 'ts', format: 'cjs' }).code
  const mod = { exports: {} }
  new Function('exports', 'require', 'module', js)(mod.exports, require, mod)
  return mod.exports
}

// --- motifs -----------------------------------------------------------------
// Each returns an array of { d, width, opacity, fill } path specs.

/** Spokes from the corner plus arcs that hang below the straight chord. */
function spiderman() {
  const SPOKES = [90, 101, 112, 123, 134, 145, 156, 167, 178]
  const RINGS = [78, 150, 232, 322, 420, 526, 640]
  const SAG = 1.075
  const out = []

  let spokes = ''
  for (const deg of SPOKES) {
    const [x, y] = at(RINGS[RINGS.length - 1], deg)
    spokes += `M${CX} ${CY}L${x} ${y}`
  }
  out.push({ d: spokes, width: 1.15, opacity: 0.055 })

  for (const r of RINGS) {
    let d = ''
    for (let i = 0; i < SPOKES.length - 1; i++) {
      const a0 = SPOKES[i]
      const a1 = SPOKES[i + 1]
      const [x0, y0] = at(r, a0)
      const [qx, qy] = at(r * SAG, (a0 + a1) / 2)
      const [x1, y1] = at(r, a1)
      d += i === 0 ? `M${x0} ${y0}Q${qx} ${qy} ${x1} ${y1}` : `Q${qx} ${qy} ${x1} ${y1}`
    }
    out.push({ d, width: 1, opacity: 0.045 })
  }
  return out
}

/** True concentric arcs with short radial ticks — a technical dial, not a web. */
function ironman() {
  const RINGS = [120, 200, 290, 390, 500, 620]
  const out = []

  for (const r of RINGS) {
    const [x0, y0] = at(r, 88)
    const [x1, y1] = at(r, 180)
    // Sweep 0 keeps the arc bulging toward the corner, matching the anchor.
    out.push({ d: `M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}`, width: 1, opacity: 0.05 })
  }

  // Ticks between every pair of rings, so the dial reads as graduated.
  let ticks = ''
  for (let i = 0; i < RINGS.length - 1; i++) {
    const inner = RINGS[i]
    const outer = inner + (RINGS[i + 1] - inner) * 0.34
    for (let deg = 92; deg <= 178; deg += 11) {
      const [ax, ay] = at(inner, deg)
      const [bx, by] = at(outer, deg)
      ticks += `M${ax} ${ay}L${bx} ${by}`
    }
  }
  out.push({ d: ticks, width: 1.1, opacity: 0.042 })
  return out
}

/** Shield banding plus a few stars. */
function cap() {
  const RINGS = [150, 250, 350, 460, 580]
  const out = []

  for (let i = 0; i < RINGS.length; i++) {
    const r = RINGS[i]
    const [x0, y0] = at(r, 88)
    const [x1, y1] = at(r, 180)
    // Alternating weight stands in for the shield's alternating bands.
    out.push({
      d: `M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}`,
      width: i % 2 === 0 ? 2.6 : 1,
      opacity: i % 2 === 0 ? 0.05 : 0.038
    })
  }

  const star = (cx, cy, outer) => {
    const inner = outer * 0.4
    let d = ''
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outer : inner
      const a = (i * Math.PI) / 5 - Math.PI / 2
      const x = px(cx + r * Math.cos(a))
      const y = px(cy + r * Math.sin(a))
      d += i === 0 ? `M${x} ${y}` : `L${x} ${y}`
    }
    return d + 'Z'
  }

  let stars = ''
  for (const [r, deg, size] of [
    [200, 118, 15],
    [305, 152, 11],
    [415, 100, 13],
    [520, 135, 9],
    [610, 168, 12]
  ]) {
    const [x, y] = at(r, deg)
    stars += star(x, y, size)
  }
  out.push({ d: stars, fill: true, opacity: 0.055 })
  return out
}

/** Forked bolts striking outward from the corner. */
function thor() {
  const out = []
  const bolt = (deg, len, amp, segs) => {
    let d = ''
    let prev = at(0, deg)
    d += `M${prev[0]} ${prev[1]}`
    for (let i = 1; i <= segs; i++) {
      const r = (len * i) / segs
      // Alternate the perpendicular offset to zigzag along the ray.
      const off = (i % 2 === 0 ? 1 : -1) * amp * (1 - i / (segs * 1.6))
      const [bx, by] = at(r, deg + off)
      d += `L${bx} ${by}`
      prev = [bx, by]
    }
    return d
  }

  // Main strikes, plus shorter forks branching off at a wider angle.
  for (const [deg, len, amp] of [
    [96, 620, 7],
    [118, 600, 8],
    [140, 640, 6.5],
    [163, 580, 7.5]
  ]) {
    out.push({ d: bolt(deg, len, amp, 9), width: 1.5, opacity: 0.055 })
  }
  for (const [deg, len, amp] of [
    [107, 330, 9],
    [129, 300, 8],
    [151, 350, 9]
  ]) {
    out.push({ d: bolt(deg, len, amp, 6), width: 1, opacity: 0.038 })
  }
  return out
}

/**
 * One large hourglass in outline over a fine diagonal hatch.
 *
 * A repeating field of FILLED hourglasses was too heavy: at the same opacity a
 * solid shape carries far more visual weight than a 1px stroke, so it read as
 * content rather than as ground. Outline plus hatch keeps her mark legible while
 * staying line work like every other motif, and the opacities are lower here for
 * the same reason.
 */
function blackwidow() {
  const out = []

  // Hatch first, so the emblem reads on top of it. Every line is a chord of the
  // top-right triangle, so the weave stays anchored to the corner instead of
  // sweeping across the whole field, and it fades as it moves away.
  for (let offset = 62; offset <= SIZE; offset += 62) {
    const fade = 1 - offset / (SIZE * 1.35)
    out.push({
      d: `M${px(SIZE - offset)} 0L${px(SIZE)} ${px(offset)}`,
      width: 1,
      opacity: Math.max(0.008, 0.028 * fade)
    })
  }

  // One hourglass, in outline, large enough to read as a mark rather than a tile.
  // Deliberately not echoed by a smaller copy: nested outlines crossing at the
  // waist read as clutter at this opacity.
  const [gx, gy] = at(355, 132)
  const w = 92
  const h = 150
  const l = px(gx - w)
  const r = px(gx + w)
  const t = px(gy - h)
  const b = px(gy + h)
  out.push({
    d: `M${l} ${t}L${r} ${t}L${px(gx)} ${px(gy)}L${r} ${b}L${l} ${b}L${px(gx)} ${px(gy)}Z`,
    width: 1.7,
    opacity: 0.052
  })

  return out
}

/**
 * Three clusters of three parallel gashes.
 *
 * Long sweeping curves read as arcs, not as claw marks. What makes a slash a
 * slash is that it is straight, tapered to a point at both ends, and comes in a
 * parallel set of three — so these are filled lens shapes rather than strokes,
 * grouped and raked across the corner at slightly different angles.
 */
function wolverine() {
  /** A tapered cut: pointed at both ends, widest at the middle. */
  const gash = (x0, y0, x1, y1, halfWidth) => {
    const dx = x1 - x0
    const dy = y1 - y0
    const len = Math.hypot(dx, dy) || 1
    // Perpendicular unit vector, scaled to the cut's widest point.
    const nx = (-dy / len) * halfWidth
    const ny = (dx / len) * halfWidth
    const mx = (x0 + x1) / 2
    const my = (y0 + y1) / 2
    return (
      `M${px(x0)} ${px(y0)}` +
      `L${px(mx + nx)} ${px(my + ny)}` +
      `L${px(x1)} ${px(y1)}` +
      `L${px(mx - nx)} ${px(my - ny)}Z`
    )
  }

  // Each cluster is one swipe: three cuts, parallel, evenly spaced.
  //
  // Widths carry the taper, so they stay reasonably broad; the opacity below is
  // what keeps the weight in line. A filled shape lays down several times the ink
  // of a stroke at the same opacity, so this motif runs well under the 0.05 the
  // stroked motifs use — see the fill-vs-stroke note in `toDataUri`.
  const clusters = [
    { x0: 700, y0: 40, x1: 250, y1: 250, gap: 30, w: 4.8 },
    { x0: 706, y0: 250, x1: 210, y1: 486, gap: 34, w: 5.6 },
    { x0: 686, y0: 486, x1: 262, y1: 700, gap: 28, w: 4.4 }
  ]

  let d = ''
  for (const { x0, y0, x1, y1, gap, w } of clusters) {
    const dx = x1 - x0
    const dy = y1 - y0
    const len = Math.hypot(dx, dy) || 1
    // Offset each cut perpendicular to the swipe so the three stay parallel.
    const nx = (-dy / len) * gap
    const ny = (dx / len) * gap
    for (const k of [-1, 0, 1]) {
      d += gash(x0 + nx * k, y0 + ny * k, x1 + nx * k, y1 + ny * k, w)
    }
  }
  // Well under the stroked motifs' 0.05 because this is filled area — see above.
  return [{ d, fill: true, opacity: 0.02 }]
}

const MOTIFS = { spiderman, ironman, cap, thor, blackwidow, wolverine }

// --- emit -------------------------------------------------------------------

function toDataUri(specs) {
  const body = specs
    .map((s) =>
      s.fill
        ? // `stroke="none"` is load-bearing. The wrapping <g> sets a stroke colour
          // for the stroked motifs, and a filled path INHERITS it — with
          // stroke-opacity defaulting to 1, which outlines every filled shape in
          // fully opaque white regardless of its fill-opacity. That reads as bright
          // hairlines tracing the shape and swamps the texture completely.
          `<path d="${s.d}" fill="${STROKE}" fill-opacity="${s.opacity}" stroke="none"/>`
        : `<path d="${s.d}" stroke-width="${s.width}" stroke-opacity="${s.opacity}"/>`
    )
    .join('')

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" ` +
    `viewBox="0 0 ${SIZE} ${SIZE}" fill="none">` +
    `<g stroke="${STROKE}" stroke-linecap="round" stroke-linejoin="round">` +
    body +
    `</g></svg>`

  // Only the characters that actually break a CSS url() need escaping; leaving
  // the rest literal keeps the file readable and the URI shorter than base64.
  const encoded = svg
    .replace(/"/g, "'")
    .replace(/</g, '%3C')
    .replace(/>/g, '%3E')
    .replace(/#/g, '%23')

  return { uri: `url("data:image/svg+xml,${encoded}")`, bytes: svg.length }
}

// Exported so the motifs can be inspected or rasterised without running the
// emit below; requiring this file has no side effects.
module.exports = { MOTIFS, SIZE, toDataUri }

if (require.main !== module) return

const HEROES = loadHeroes()
const blocks = []
let total = 0

for (const hero of HEROES.HERO_LIST) {
  const motif = MOTIFS[hero.id]
  if (!motif) throw new Error(`no background motif defined for hero "${hero.id}"`)
  const { uri, bytes } = toDataUri(motif())
  total += bytes
  blocks.push(`[data-hero='${hero.id}'] {\n  --hero-texture: ${uri};\n}`)
  console.log(`  ${hero.id.padEnd(11)} ${String(bytes).padStart(6)} bytes of SVG`)
}

// The default hero's texture also lands on :root, so the window is never bare
// before applyHeroTheme sets data-hero.
const fallback = HEROES.HEROES[HEROES.DEFAULT_HERO_ID]
const { uri: fallbackUri } = toDataUri(MOTIFS[fallback.id]())

const css = `/* Generated by scripts/gen-web.js — do not edit by hand. */

:root {
  --hero-texture-size: ${SIZE}px ${SIZE}px;
  /* ${fallback.name}, used until data-hero is set on the root element. */
  --hero-texture: ${fallbackUri};
}

${blocks.join('\n\n')}
`

const out = path.join(__dirname, '..', 'src', 'renderer', 'src', 'styles', 'web.css')
fs.writeFileSync(out, css)
console.log(
  `wrote ${path.relative(process.cwd(), out)} (${HEROES.HERO_LIST.length} textures, ${total} bytes of SVG)`
)
