/**
 * Generates the tray and application icons as PNGs with no image dependencies —
 * a tiny supersampled rasteriser plus Node's built-in zlib for PNG encoding.
 *
 * One icon per hero. Each hero gets their OWN emblem, not a recoloured copy of
 * someone else's: a web mask only means Spider-Man, so putting one on Thor reads
 * as a bug rather than as theming. The marks are drawn from primitives here, in
 * each character's own iconography:
 *
 *   Spider-Man       web mask with the two tilted eye shapes
 *   Iron Man         faceplate with slit eyes and a mouth vent
 *   Captain America  concentric shield with a five-point star
 *   Thor             Mjolnir — blocky head, short handle
 *   Black Widow      hourglass
 *   Wolverine        three claw slashes
 *
 * These are original simplified geometric marks, not reproductions of anyone's
 * official logo — the same rule the voice lines in `shared/voice.ts` follow.
 *
 * Colours come from `src/shared/heroes.ts` so there is one palette in the repo:
 * the ground is the hero's primary (lifted where it would be invisible) and the
 * emblem is their secondary.
 *
 * Run via `npm run icons` (also wired to postinstall).
 */
const fs = require('node:fs')
const path = require('node:path')
const zlib = require('node:zlib')

const OUT_DIR = path.join(__dirname, '..', 'resources')
const HERO_DIR = path.join(OUT_DIR, 'heroes')
const SS = 4 // supersampling factor, downsampled at the end for smooth edges

// --- hero palette, loaded from the single source of truth --------------------

/** heroes.ts is TypeScript and has no imports, so a bare transform is enough. */
function loadHeroes() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'shared', 'heroes.ts'), 'utf8')
  const js = require('esbuild').transformSync(src, { loader: 'ts', format: 'cjs' }).code
  const mod = { exports: {} }
  new Function('exports', 'require', 'module', js)(mod.exports, require, mod)
  return mod.exports
}

const HEROES = loadHeroes()

const rgb = (hex) => {
  const n = parseInt(hex.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))

const DARK = [10, 10, 12] // #0A0A0C, the app's ground
const LIGHT = [237, 237, 240] // #EDEDF0

// --- raster helpers ---------------------------------------------------------

function makeCanvas(size) {
  return { size, px: new Float32Array(size * size * 4) }
}

function blend(c, x, y, rgb, alpha) {
  if (x < 0 || y < 0 || x >= c.size || y >= c.size || alpha <= 0) return
  // Everything is clipped to the disc, so emblems can be authored as long rays
  // or oversized shapes without spilling past the edge of the mark.
  if (c.clip && Math.hypot(x + 0.5 - c.clip.cx, y + 0.5 - c.clip.cy) > c.clip.r) return
  const i = (y * c.size + x) * 4
  const a = Math.min(1, alpha)
  const dstA = c.px[i + 3]
  const outA = a + dstA * (1 - a)
  for (let k = 0; k < 3; k++) {
    c.px[i + k] = (rgb[k] * a + c.px[i + k] * dstA * (1 - a)) / (outA || 1)
  }
  c.px[i + 3] = outA
}

function fillCircle(c, cx, cy, r, rgb) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) blend(c, x, y, rgb, 1)
    }
  }
}

function drawSegment(c, x0, y0, x1, y1, width, rgb) {
  const half = width / 2
  const minX = Math.floor(Math.min(x0, x1) - half - 1)
  const maxX = Math.ceil(Math.max(x0, x1) + half + 1)
  const minY = Math.floor(Math.min(y0, y1) - half - 1)
  const maxY = Math.ceil(Math.max(y0, y1) + half + 1)
  const dx = x1 - x0
  const dy = y1 - y0
  const lenSq = dx * dx + dy * dy || 1
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5
      const py = y + 0.5
      let t = ((px - x0) * dx + (py - y0) * dy) / lenSq
      t = Math.max(0, Math.min(1, t))
      if (Math.hypot(px - (x0 + t * dx), py - (y0 + t * dy)) <= half) blend(c, x, y, rgb, 1)
    }
  }
}

function fillEllipseRot(c, cx, cy, rx, ry, deg, rgb) {
  const a = (deg * Math.PI) / 180
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  const rad = Math.max(rx, ry)
  for (let y = Math.floor(cy - rad); y <= Math.ceil(cy + rad); y++) {
    for (let x = Math.floor(cx - rad); x <= Math.ceil(cx + rad); x++) {
      const dx = x + 0.5 - cx
      const dy = y + 0.5 - cy
      const u = (dx * cos + dy * sin) / rx
      const v = (-dx * sin + dy * cos) / ry
      if (u * u + v * v <= 1) blend(c, x, y, rgb, 1)
    }
  }
}

/** Even-odd point-in-polygon fill. Points are [x, y] pixel pairs. */
function fillPolygon(c, points, rgb) {
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const minX = Math.floor(Math.min(...xs))
  const maxX = Math.ceil(Math.max(...xs))
  const minY = Math.floor(Math.min(...ys))
  const maxY = Math.ceil(Math.max(...ys))

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5
      const py = y + 0.5
      let inside = false
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, yi] = points[i]
        const [xj, yj] = points[j]
        if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside
      }
      if (inside) blend(c, x, y, rgb, 1)
    }
  }
}

/** A regular n-point star, point-up. Returns normalised [x, y] pairs. */
function starPoints(cx, cy, outer, inner, points = 5) {
  const pts = []
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = (i * Math.PI) / points - Math.PI / 2
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)])
  }
  return pts
}

// --- the emblems ------------------------------------------------------------

/**
 * Each emblem is authored in a normalised 0..1 square and clipped to the disc.
 * `u` converts to pixels; `ink` is the hero's emblem colour, `ground` the disc.
 */
const EMBLEMS = {
  /** Web spokes and sagging arcs from the crown, plus the two tilted eyes. */
  spiderman(c, u, ink) {
    const cx = 0.5
    const cy = 0.015
    const lineW = u(0.0085)
    const angles = [42, 62, 82, 98, 118, 138].map((d) => (d * Math.PI) / 180)

    for (const a of angles) {
      drawSegment(c, u(cx), u(cy), u(cx + 1.1 * Math.cos(a)), u(cy + 1.1 * Math.sin(a)), lineW, DARK)
    }
    for (const r of [0.3, 0.52, 0.76, 1]) {
      for (let i = 0; i < angles.length - 1; i++) {
        const a0 = angles[i]
        const a1 = angles[i + 1]
        const mid = (a0 + a1) / 2
        const sag = r * 1.05 // arcs hang slightly below the straight chord
        const p0 = [cx + r * Math.cos(a0), cy + r * Math.sin(a0)]
        const pm = [cx + sag * Math.cos(mid), cy + sag * Math.sin(mid)]
        const p1 = [cx + r * Math.cos(a1), cy + r * Math.sin(a1)]
        drawSegment(c, u(p0[0]), u(p0[1]), u(pm[0]), u(pm[1]), lineW, DARK)
        drawSegment(c, u(pm[0]), u(pm[1]), u(p1[0]), u(p1[1]), lineW, DARK)
      }
    }

    // The eyes carry recognition at 16px, so they get the contrast budget.
    for (const eye of [{ x: 0.315, tilt: -16 }, { x: 0.685, tilt: 16 }]) {
      fillEllipseRot(c, u(eye.x), u(0.575), u(0.175), u(0.115), eye.tilt, DARK)
      fillEllipseRot(c, u(eye.x), u(0.575), u(0.132), u(0.078), eye.tilt, LIGHT)
    }
  },

  /** Faceplate: angular helmet, two slit eyes, a vented mouth. */
  ironman(c, u, ink) {
    const plate = [
      [0.29, 0.255],
      [0.71, 0.255],
      [0.775, 0.46],
      [0.665, 0.735],
      [0.5, 0.815],
      [0.335, 0.735],
      [0.225, 0.46]
    ].map(([x, y]) => [u(x), u(y)])
    fillPolygon(c, plate, ink)

    // Slit eyes, angled inward — the single most recognisable feature.
    for (const eye of [{ x: 0.383, tilt: -9 }, { x: 0.617, tilt: 9 }]) {
      fillEllipseRot(c, u(eye.x), u(0.455), u(0.105), u(0.042), eye.tilt, DARK)
      fillEllipseRot(c, u(eye.x), u(0.452), u(0.082), u(0.026), eye.tilt, LIGHT)
    }

    // Mouth vent: one slot with two ribs, kept simple so it survives downsampling.
    fillPolygon(
      c,
      [
        [0.365, 0.625],
        [0.635, 0.625],
        [0.6, 0.7],
        [0.4, 0.7]
      ].map(([x, y]) => [u(x), u(y)]),
      DARK
    )
    for (const x of [0.455, 0.545]) {
      drawSegment(c, u(x), u(0.625), u(x), u(0.7), u(0.016), ink)
    }
  },

  /** Concentric shield with a five-point star. */
  cap(c, u, ink, ground) {
    // Rings alternate the hero's two colours with white between them.
    fillCircle(c, u(0.5), u(0.5), u(0.48), ink)
    fillCircle(c, u(0.5), u(0.5), u(0.385), LIGHT)
    fillCircle(c, u(0.5), u(0.5), u(0.3), ink)
    fillCircle(c, u(0.5), u(0.5), u(0.225), ground)
    fillPolygon(
      c,
      starPoints(0.5, 0.505, 0.2, 0.082).map(([x, y]) => [u(x), u(y)]),
      LIGHT
    )
  },

  /** Mjolnir: blocky head, short handle, weighted pommel. */
  thor(c, u, ink) {
    const head = [
      [0.215, 0.315],
      [0.285, 0.235],
      [0.715, 0.235],
      [0.785, 0.315],
      [0.785, 0.5],
      [0.715, 0.58],
      [0.285, 0.58],
      [0.215, 0.5]
    ].map(([x, y]) => [u(x), u(y)])
    fillPolygon(c, head, ink)

    // A darker band across the head reads as the binding at any size.
    fillPolygon(
      c,
      [
        [0.215, 0.383],
        [0.785, 0.383],
        [0.785, 0.432],
        [0.215, 0.432]
      ].map(([x, y]) => [u(x), u(y)]),
      mix(ink, DARK, 0.45)
    )

    fillPolygon(
      c,
      [
        [0.437, 0.58],
        [0.563, 0.58],
        [0.563, 0.83],
        [0.437, 0.83]
      ].map(([x, y]) => [u(x), u(y)]),
      mix(ink, DARK, 0.25)
    )
    fillCircle(c, u(0.5), u(0.845), u(0.072), ink)
  },

  /** Hourglass — two triangles meeting at the waist. */
  blackwidow(c, u, ink) {
    fillPolygon(
      c,
      [
        [0.285, 0.215],
        [0.715, 0.215],
        [0.5, 0.5]
      ].map(([x, y]) => [u(x), u(y)]),
      ink
    )
    fillPolygon(
      c,
      [
        [0.5, 0.5],
        [0.715, 0.785],
        [0.285, 0.785]
      ].map(([x, y]) => [u(x), u(y)]),
      ink
    )
  },

  /** Three tapered claw slashes. */
  wolverine(c, u, ink) {
    const claws = [
      { bx: 0.255, by: 0.86, tx: 0.375, ty: 0.13 },
      { bx: 0.47, by: 0.89, tx: 0.53, ty: 0.11 },
      { bx: 0.685, by: 0.86, tx: 0.63, ty: 0.13 }
    ]
    for (const { bx, by, tx, ty } of claws) {
      const w = 0.062
      fillPolygon(
        c,
        [
          [bx - w, by],
          [bx + w, by],
          [tx + 0.012, ty],
          [tx - 0.012, ty]
        ].map(([x, y]) => [u(x), u(y)]),
        ink
      )
    }
  }
}

// --- drawing ----------------------------------------------------------------

function drawIcon(hero, size) {
  const c = makeCanvas(size * SS)
  const S = size * SS
  const u = (n) => n * S

  // The ground keeps the hero's CONFIGURED primary, so Black Widow's black stays
  // black rather than washing out to grey. Where that colour is too dark to have
  // a visible edge on a dark taskbar, it gets a rim in the lifted variant instead
  // of replacing the fill — the disc still reads as a disc, and the character's
  // own colour survives.
  const configured = rgb(hero.primaryColor)
  const needsRim = HEROES.contrastRatio(hero.primaryColor, HEROES.INK) < 3
  const ground = needsRim ? rgb(HEROES.onDark(hero.primaryColor)) : configured
  const ink = rgb(hero.secondaryColor)

  const R = 0.48
  fillCircle(c, u(0.5), u(0.5), u(R), ground)
  if (needsRim) fillCircle(c, u(0.5), u(0.5), u(R - 0.03), configured)
  c.clip = { cx: u(0.5), cy: u(0.5), r: u(R) }

  const emblem = EMBLEMS[hero.id]
  if (!emblem) throw new Error(`no emblem defined for hero "${hero.id}"`)
  emblem(c, u, ink, ground)

  return downsample(c, size)
}

function downsample(c, size) {
  const out = Buffer.alloc(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const i = ((y * SS + sy) * c.size + (x * SS + sx)) * 4
          const sa = c.px[i + 3]
          r += c.px[i] * sa
          g += c.px[i + 1] * sa
          b += c.px[i + 2] * sa
          a += sa
        }
      }
      const n = SS * SS
      const o = (y * size + x) * 4
      out[o] = a > 0 ? Math.round(r / a) : 0
      out[o + 1] = a > 0 ? Math.round(g / a) : 0
      out[o + 2] = a > 0 ? Math.round(b / a) : 0
      out[o + 3] = Math.round((a / n) * 255)
    }
  }
  return out
}

// --- PNG encoding -----------------------------------------------------------

const CRC_TABLE = (() => {
  const table = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c
  }
  return table
})()

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

function encodePng(rgba, size) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0 // filter: none
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ])
}

// --- main -------------------------------------------------------------------

fs.mkdirSync(HERO_DIR, { recursive: true })

const SIZES = [
  ['tray', 32],
  ['icon', 256]
]

for (const hero of HEROES.HERO_LIST) {
  for (const [kind, size] of SIZES) {
    const file = path.join(HERO_DIR, `${hero.id}-${kind}.png`)
    fs.writeFileSync(file, encodePng(drawIcon(hero, size), size))
    console.log(`wrote ${path.relative(process.cwd(), file)} (${size}x${size})`)
  }
}

// The default hero's pair is also written to resources/ under the plain names,
// because electron-builder bakes those into the installer and the exe, which are
// build-time identities that cannot follow a runtime hero switch.
const fallback = HEROES.HEROES[HEROES.DEFAULT_HERO_ID]
for (const [kind, size] of SIZES) {
  const file = path.join(OUT_DIR, `${kind}.png`)
  fs.writeFileSync(file, encodePng(drawIcon(fallback, size), size))
  console.log(`wrote ${path.relative(process.cwd(), file)} (${size}x${size}, ${fallback.name} fallback)`)
}
