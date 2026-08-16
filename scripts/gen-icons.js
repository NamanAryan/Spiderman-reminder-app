/**
 * Generates the tray and application icons as PNGs with no image dependencies —
 * a tiny supersampled rasteriser plus Node's built-in zlib for PNG encoding.
 *
 * The mark is the mask: red ground, dark web lines radiating from the crown,
 * and the two eye shapes. The eyes are what make it readable at 16px, so they
 * are drawn large and high-contrast; the web is deliberately faint at that size.
 *
 * Run via `npm run icons` (also wired to postinstall).
 */
const fs = require('node:fs')
const path = require('node:path')
const zlib = require('node:zlib')

const OUT_DIR = path.join(__dirname, '..', 'resources')
const SS = 4 // supersampling factor, downsampled at the end for smooth edges

const RED = [200, 30, 41] // #C81E29
const DARK = [10, 10, 12] // #0A0A0C
const EYE = [237, 237, 240] // #EDEDF0

// --- raster helpers ---------------------------------------------------------

function makeCanvas(size) {
  return { size, px: new Float32Array(size * size * 4) }
}

function blend(c, x, y, rgb, alpha) {
  if (x < 0 || y < 0 || x >= c.size || y >= c.size || alpha <= 0) return
  // Everything is clipped to the disc, so web lines can be authored as long
  // rays without spilling past the edge of the mark.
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

/** Scale a polygon about its own centroid — used to inset the eye inside its outline. */
function shrink(points, factor) {
  const cx = points.reduce((s, p) => s + p[0], 0) / points.length
  const cy = points.reduce((s, p) => s + p[1], 0) / points.length
  return points.map(([x, y]) => [cx + (x - cx) * factor, cy + (y - cy) * factor])
}

// --- the icon itself --------------------------------------------------------

function drawIcon(size) {
  const c = makeCanvas(size * SS)
  const S = size * SS
  const u = (n) => n * S // normalised 0..1 -> pixels

  const R = 0.48
  fillCircle(c, u(0.5), u(0.5), u(R), RED)
  c.clip = { cx: u(0.5), cy: u(0.5), r: u(R) }

  // Web: spokes from the crown plus three sagging arcs. Deliberately fine —
  // at 16px it should read as texture, not as lines competing with the eyes.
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

  // Eyes: large tilted teardrops with a heavy dark outline. These carry the
  // recognition at small sizes, so they get the contrast budget.
  const eyes = [
    { x: 0.315, tilt: -16 },
    { x: 0.685, tilt: 16 }
  ]
  for (const eye of eyes) {
    fillEllipseRot(c, u(eye.x), u(0.575), u(0.175), u(0.115), eye.tilt, DARK)
    fillEllipseRot(c, u(eye.x), u(0.575), u(0.132), u(0.078), eye.tilt, EYE)
  }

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

fs.mkdirSync(OUT_DIR, { recursive: true })
for (const [name, size] of [
  ['tray.png', 32],
  ['icon.png', 256]
]) {
  const file = path.join(OUT_DIR, name)
  fs.writeFileSync(file, encodePng(drawIcon(size), size))
  console.log(`wrote ${path.relative(process.cwd(), file)} (${size}x${size})`)
}
