import { Staff, colors } from './studio'
export type Point = [number, number]
type Ctx = CanvasRenderingContext2D
const ink = '#1a1934',
  black = '#100f24',
  edge = '#312643'
export const W = 520,
  H = 342
const round = Math.round
export function shade(hex: string, amt: number) {
  return (
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.min(255, Math.max(0, parseInt(hex.substring(i, i + 2), 16) + amt))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
function brushes(c: Ctx) {
  function r(x: number, y: number, w: number, h: number, col: string) {
    c.fillStyle = col
    c.fillRect(round(x), round(y), round(w), round(h))
  }
  function l(x: number, y: number, u: number, v: number, col: string, t = 1) {
    const n = Math.max(1, Math.abs(u - x), Math.abs(v - y))
    for (let i = 0; i <= n; i++) r(x + ((u - x) * i) / n, y + ((v - y) * i) / n, t, t, col)
  }
  function poly(p: Point[], co: string) {
    const ys = p.map((q) => q[1])
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const xs: number[] = []
      p.forEach(([x1, y1], i) => {
        const [x2, y2] = p[(i + 1) % p.length]
        if ((y1 <= y && y < y2) || (y2 <= y && y < y1))
          xs.push(round(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1)))
      })
      if (xs.length >= 2) r(Math.min(...xs), y, Math.max(...xs) - Math.min(...xs) + 1, 1, co)
    }
  }
  function diamond(x: number, y: number, w: number, h: number, color: string) {
    for (let i = -Math.floor(h); i <= h; i++) {
      const half = round(w * (1 - Math.abs(i) / h))
      r(x - half, y + i, 2 * half + 1, 1, color)
    }
  }
  function oval(x: number, y: number, w: number, h: number, color: string) {
    for (let i = -h; i <= h; i++) {
      const a = round(w * Math.sqrt(1 - (i * i) / (h * h)))
      r(x - a, y + i, a * 2 + 1, 1, color)
    }
  }
  function glow(x: number, y: number, size: number, color: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, size)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(x - size, y - size, size * 2, size * 2)
  }
  function block(
    x: number,
    y: number,
    a: number,
    b: number,
    h: number,
    top: string,
    left: string,
    right: string,
    line = ink,
  ) {
    const bottom: Point[] = [
      [x - a + b, y - (a + b) / 2],
      [x + a + b, y + (a - b) / 2],
      [x + a - b, y + (a + b) / 2],
      [x - a - b, y + (b - a) / 2],
    ]
    const roof = bottom.map(([u, v]) => [u, v - h] as Point)
    poly([bottom[3], bottom[2], roof[2], roof[3]], left)
    poly([bottom[2], bottom[1], roof[1], roof[2]], right)
    poly(roof, top)
    if (line) {
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4
        l(...roof[i], ...roof[j], line)
        if (i > 0) l(...roof[i], ...bottom[i], line)
        if (i === 1 || i === 2) l(...bottom[i], ...bottom[j], line)
      }
    }
  }
  return { r, l, poly, diamond, oval, glow, block }
}
export function actor(c: Ctx, pick: number, hair: number, pose = 0, look = 0) {
  // The drawing origin is the bottom centre of the sprite.
  const { r, oval } = brushes(c)
  const main = colors[pick],
    dark = shade(main, -60),
    light = shade(main, 38),
    deep = shade(main, -100)
  const hc = [main, '#ff9f58', '#40c7b2', '#4774bd', '#f477ab', '#554368'][hair] || main
  const hd = picker(hair, pick, hc),
    skin = ['#ffd1a6', '#ffc098', '#ffd8b0', '#efac84', '#ffd5b4', '#c98763'][hair] || '#fcc39a'
  const hi = shade(hd, 28),
    lo = shade(hd, -54),
    shadow = shade(skin, -43)
  c.save()
  if (look < 0) c.scale(-1, 1)
  // shoes and legs
  for (const x of [-7, 1]) {
    r(x, -7, 6, 7, ink)
    r(x + 1, -6, 4, 4, '#50517d')
    r(x - 1, -2, 7, 3, ink)
    r(x, -2, 5, 1, '#b4b6de')
  }
  r(-7, -14, 14, 10, ink)
  r(-8, -13, 16, 8, ink)
  r(-6, -13, 12, 7, dark)
  r(-4, -12, 9, 6, main)
  r(-2, -12, 4, 2, '#fff3ce')
  r(-1, -10, 2, 3, deep)
  r(-7, -11, 3, 5, main)
  r(5, -11, 2, 5, light)
  const hand = pose === 2 ? -11 : -7
  r(-7, hand, 3, 2, skin)
  r(5, pose === 1 ? -9 : hand, 3, 2, skin)
  const bob = pose === 3 ? 1 : 0
  c.translate(0, bob)
  if (hair === 0 || hair === 4) {
    r(-9, -22, 17, 10, ink)
    r(-8, -20, 15, 7, lo)
    r(-9, -17, 3, 6, ink)
    r(-8, -17, 2, 5, hd)
    r(6, -20, 3, 9, ink)
    r(6, -18, 2, 6, hd)
  }
  r(-6, -27, 12, 15, ink)
  r(-8, -25, 16, 11, ink)
  r(-9, -23, 18, 7, ink)
  r(-7, -24, 14, 9, hd)
  r(-5, -26, 10, 11, hd)
  r(-8, -22, 16, 7, lo)
  r(-6, -21, 13, 6, shadow)
  r(-5, -22, 11, 8, skin)
  r(-4, -17, 9, 4, skin)
  r(-3, -13, 7, 1, ink)
  // bangs and hair silhouettes
  if (hair === 0) {
    r(-8, -24, 14, 4, hd)
    r(-5, -26, 11, 3, hi)
    r(-8, -22, 3, 7, hd)
    r(-5, -22, 2, 3, hd)
    r(1, -23, 3, 3, hd)
    r(5, -23, 3, 8, hd)
    r(-7, -24, 4, 1, light)
    r(3, -25, 2, 1, light)
    r(6, -21, 2, 1, '#ffdc80')
  }
  if (hair === 1) {
    r(-8, -24, 15, 4, hd)
    r(-5, -27, 7, 3, ink)
    r(-2, -29, 3, 3, ink)
    r(-2, -28, 2, 3, hd)
    r(-6, -25, 13, 3, hi)
    r(-7, -24, 5, 2, shade(hi, 28))
    r(-6, -21, 3, 3, hd)
    r(2, -21, 2, 2, hd)
    r(6, -21, 2, 4, lo)
  }
  if (hair === 2) {
    oval(-6, -25, 4, 4, ink)
    oval(-6, -25, 3, 3, hi)
    r(-5, -26, 10, 5, hd)
    r(-6, -24, 12, 2, hi)
    r(-8, -22, 4, 4, hd)
    r(-6, -20, 2, 2, hd)
    r(5, -21, 3, 3, hd)
    r(-7, -23, 3, 1, '#f7dd79')
  }
  if (hair === 3) {
    r(-7, -24, 14, 4, hd)
    r(-6, -25, 10, 3, hi)
    r(-3, -23, 6, 4, hd)
    r(-7, -22, 2, 6, lo)
    r(6, -22, 2, 4, hd)
    r(-9, -20, 3, 4, ink)
    r(-8, -20, 2, 4, '#79aaff')
    r(7, -20, 2, 4, ink)
    r(7, -19, 1, 3, '#79aaff')
  }
  if (hair === 4) {
    r(-7, -24, 14, 4, hd)
    r(-5, -26, 10, 3, hi)
    r(-7, -22, 3, 5, hd)
    r(4, -22, 3, 4, hd)
    r(-3, -21, 7, 1, lo)
    r(-6, -25, 3, 1, '#ffe1e8')
    r(-8, -22, 2, 2, '#fff4c8')
  }
  if (hair === 5) {
    r(-7, -24, 14, 4, hd)
    r(-5, -26, 10, 2, hi)
    r(-9, -23, 18, 2, ink)
    r(-8, -23, 16, 1, main)
    r(-8, -22, 2, 5, hd)
    r(6, -21, 2, 5, hd)
  }
  const shift = look ? 1 : 0
  for (const x of [-3, 2]) {
    r(x + shift, -18, 2, pose === 3 ? 1 : 3, ink)
    if (pose !== 3) r(x + shift, -18, 1, 1, '#fffce5')
  }
  if (hair === 3 || hair === 5) {
    r(-5, -19, 5, 1, edge)
    r(1, -19, 5, 1, edge)
    r(0, -18, 1, 1, edge)
    r(-5, -18, 1, 2, edge)
    r(5, -18, 1, 2, edge)
  }
  r(-5, -16, 2, 1, '#ed8c79')
  r(4, -16, 2, 1, '#ed8c79')
  r(shift - 1, -15, 2, 1, '#ac5555')
  c.restore()
}
function picker(h: number, p: number, t: string) {
  return p === h ? t : colors[p]
}
export function avatar(c: Ctx, p: number, h: number) {
  c.clearRect(0, 0, 32, 32)
  c.save()
  c.translate(16, 36)
  c.scale(1.18, 1.18)
  actor(c, p, h)
  c.restore()
}
export const seats: Point[] = [
  [239, 153],
  [133, 185],
  [362, 183],
  [201, 234],
  [306, 232],
  [271, 274],
  [197, 183],
  [300, 182],
  [85, 214],
  [415, 214],
]
export function seatLocations(num: number): Point[] {
  if (num <= 5) return seats
  if (num <= 7)
    return [
      [257, 137],
      [131, 174],
      [376, 180],
      [172, 225],
      [343, 224],
      [260, 252],
      [250, 193],
    ]
  return [
    [256, 136],
    [179, 165],
    [334, 166],
    [119, 199],
    [393, 199],
    [210, 213],
    [310, 213],
    [260, 267],
    [165, 249],
    [351, 249],
  ]
}
export function scenery(c: Ctx, crowded = false, lighting = 0) {
  const { r, l, poly, oval, diamond, glow, block } = brushes(c)
  const a = 26,
    fy = 85,
    half = 117,
    dy = fy + half
  c.clearRect(0, 0, W, H)
  // multi-tier isometric platform
  block(260, dy + 12, 117, 117, 14, '#39305c', '#2c2748', '#282342', black)
  for (let i = 0; i < 2; i++) {
    c.save()
    if (i) {
      c.translate(W, 0)
      c.scale(-1, 1)
    }
    l(26, dy + 7, 260, dy + 124, '#554580', 2)
    l(26, dy + 8, 260, dy + 125, '#9984db')
    l(26, dy + 3, 260, dy + 120, '#634d8c')
    for (let j = 1; j < 23; j++) {
      const x = 26 + j * 10
      r(x, dy + 3 + j * 5, 1, 4, '#332a55')
    }
    c.restore()
  }
  block(260, dy, 117, 117, 2, '#615784', '#524474', '#4a3b6c', '#2b2843')
  function point(x: number, y: number): Point {
    return [260 + 13 * (x - y), fy - 2 + 6.5 * (x + y)]
  }
  for (let i = 0; i < 18; i++)
    for (let j = 0; j < 18; j++) {
      const base = ['#695f8b', '#6c638e', '#675d86', '#70658e'][(i * 53 + j * 17 + i * j) % 4]
      const [x, y] = point(i + 0.5, j + 0.5)
      diamond(x, y, 13, 6, base)
      l(x - 12, y, x, y + 6, '#5b527e')
      l(x, y + 6, x + 12, y, '#574d76')
      l(x - 10, y, x, y - 5, '#786e97')
      if ((i * 31 + j) % 4 === 0) l(x - 4, y - 1, x + 1, y + 1, '#796e96')
    }
  poly(
    [
      [50, 191],
      [232, 101],
      [348, 155],
      [165, 248],
    ],
    '#ffac9419',
  )
  for (let s = 0; s < 3; s++)
    poly(
      [
        [100 + 44 * s, 174 - 22 * s],
        [132 + 44 * s, 158 - 22 * s],
        [252 + 44 * s, 216 - 22 * s],
        [220 + 44 * s, 232 - 22 * s],
      ],
      '#ffd4a61c',
    )
  // brick walls surrounding the panoramic windows
  function wall(right: boolean) {
    c.save()
    if (right) {
      c.translate(520, 0)
      c.scale(-1, 1)
    }
    const base = (x: number) => dy - Math.floor((x - a) / 2) - 3
    const y = (x: number) => base(x) - 72
    const pillar = right ? '#372e5c' : '#433762'
    for (let x = 23; x <= 260; x++) {
      const h = y(x)
      r(x, h - 2, 1, 76, ink)
      r(x, h + 1, 1, 70, pillar)
      r(x, h + 67, 1, 3, '#655880')
      r(x, h, 1, 2, '#a78dca')
      r(x, h + 3, 1, 1, '#695389')
      if (x % 22 === 0) r(x, h + 4, 1, 63, '#312a52')
    }
    for (let u = 10; u <= 64; u += 8) l(26, y(26) + u, 258, y(258) + u, '#32284e')
    const left = right ? 78 : 42,
      end = right ? 194 : 233
    // paint each pane through its angled aperture
    let seed = right ? 915 : 357
    function random() {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    let far = 10,
      mid = 12,
      near = 6,
      building = 0,
      w = 8
    for (let x = left - 4; x < end + 5; x++) {
      const t = y(x) + 9
      r(x, t - 2, 1, 56, black)
      r(x, t + 54, 1, 3, '#8374a0')
      r(x, t + 56, 1, 2, '#282145')
    }
    for (let x = left; x < end; x++) {
      const h = y(x) + 10
      const pal =
        lighting === 2
          ? [
              '#161940',
              '#1b2456',
              '#293365',
              '#3b497f',
              '#404b8c',
              '#424c8d',
              '#505598',
              '#626399',
              '#7977a4',
            ]
          : lighting === 1
            ? [
                '#578ade',
                '#70a7e5',
                '#7abeee',
                '#96d2f9',
                '#a6e3fc',
                '#b8e5fa',
                '#caddeb',
                '#ffdfc6',
                '#ffe8cc',
              ]
            : [
                '#725abe',
                '#966dcc',
                '#ab76c7',
                '#c381c9',
                '#df8bbb',
                '#f699ab',
                '#ffa68e',
                '#ffbd88',
                '#ffd79b',
              ]
      for (let iy = 0; iy <= 49; iy++) {
        const z = Math.max(0, Math.min(pal.length - 1, Math.floor((iy + Math.sin(x * 0.038) * 3) / 4)))
        r(x, h + iy, 1, 1, pal[z])
      }
      if (x % 13 === 0) {
        far = Math.floor(random() * 14 + 12)
      }
      if (x % 9 === 0) {
        mid = Math.floor(random() * 14 + 6)
      }
      if (x === left || x >= building + w) {
        building = x
        w = Math.floor(random() * 12 + 5)
        near = Math.floor(random() * 12 + 2)
      }
      const step = Math.floor((x % 13) / 2)
      if (x % 23 < 9) r(x, h + 9 + Math.floor((x % 23) / 2), 1, 2, '#ffd7c260')
      if (x % 47 < 15) r(x, h + 14 + Math.floor((x % 47) / 2), 1, 1, '#ffd8cc80')
      r(x, h + 50 - far, 1, far, ['#bc79a6', '#96a4c5', '#454077'][lighting])
      r(x, h + 50 - mid, 1, mid, ['#896799', '#717faa', '#302f60'][lighting])
      for (let j = 4; j < mid - 2; j += 4)
        if (x % 3 === 0 && random() > 0.53) r(x, h + 50 - j, 1, 2, '#ffcc88')
      r(x, h + 50 - near, 1, near, x - building < 3 ? '#67598d' : '#504e7e')
      for (let j = 3; j < near - 1; j += 3)
        if ((x - building) % 3 === 2 && random() > 0.53)
          r(x, h + 50 - j, 1, 1, random() > 0.5 ? '#ffc57b' : '#98abed')
      if (step === 3 && random() > 0.78) r(x, h + 50 - far - 3, 1, 4, '#b5759c')
    }
    if (lighting === 2) {
      for (let i = 0; i < 29; i++) {
        const px = round(left + random() * (end - left)),
          py = y(px) + round(random() * 15) + 21
        r(px, py, 1, 1, '#efeafc')
      }
      if (!right) {
        const my = y(136) + 31
        glow(136, my, 24, '#91ecff60')
        oval(136, my, 8, 8, '#c2f5ff')
        oval(139, my - 2, 7, 7, '#454a86')
      }
    } else if (!right) {
      glow(136, y(136) + 31, 33, '#ffb572b0')
      oval(136, y(136) + 31, 9, 9, '#fff2b1')
      r(127, y(136) + 35, 17, 1, '#ffc198')
      r(125, y(136) + 38, 23, 2, '#ffb895')
    }
    for (let x = left; x <= end + 3; x += right ? 29 : 32) {
      const h = y(x) + 7
      r(x - 2, h, 4, 55, '#251f44')
      r(x + 1, h, 1, 55, '#6c5b92')
      r(x - 2, h + 2, 1, 51, '#443563')
    }
    for (let x = left - 3; x < end + 4; x++) {
      const h = y(x)
      r(x, h + 20, 1, 2, '#40335d')
      r(x, h + 61, 1, 3, '#ccb0ad')
      r(x, h + 63, 1, 1, '#9988bf')
      r(x, h + 64, 1, 2, '#403653')
    }
    for (const x of [24, 253]) {
      const top = y(x)
      r(x, top, 7, 73, '#292443')
      r(x, top, 3, 71, '#665686')
      r(x + 1, top + 2, 1, 69, '#967ab2')
    }
    c.restore()
  }
  wall(false)
  wall(true)
  // corner and neon signage
  r(256, 11, 9, 75, '#2e264d')
  r(257, 12, 3, 70, '#51436e')
  r(261, 12, 2, 70, '#7b6495')
  for (let i = 0; i < 2; i++) {
    const x = 260 + (i ? 1 : -1) * 239
    r(x - 2, 124, 6, 81, ink)
    r(x, 126, 3, 76, '#705990')
    r(x, 127, 1, 71, '#d094be')
  }
  function neon() {
    const art = [
      '111110111001110',
      '001001000110001',
      '001001000110001',
      '001001111110001',
      '001001000110001',
      '001001000110001',
      '001001000101110',
    ]
    glow(299, 62, 29, '#c298ff8a')
    for (let i = 0; i < 47; i++) {
      const x = 274 + i,
        y = 34 + Math.floor(i / 2)
      r(x, y, 1, 27, '#181637')
      r(x, y, 1, 2, '#765598')
      r(x, y + 24, 1, 2, '#5a4f85')
    }
    for (let j = 0; j < 7; j++)
      for (let i = 0; i < 15; i++)
        if (art[j][i] === '1') {
          const x = 282 + i * 2,
            y = 42 + i + j * 2
          r(x - 1, y - 1, 4, 4, '#b75ffd90')
          r(x, y, 2, 2, '#ffcfff')
        }
  }
  neon()
  // furniture at the walls
  function shelf(x: number, y: number) {
    block(x, y, 17, 5, 35, '#a87975', '#6c4a5e', '#47364f')
    for (let j = 0; j < 3; j++) {
      const Y = y - 31 + j * 10
      for (let i = 0; i < 31; i++) {
        const u = x - 20 + i,
          v = Y + Math.floor(i / 2) - 6
        r(u, v, 1, 9, '#382e48')
        r(u, v + 9, 1, 1, '#d79775')
      }
      for (let i = 1; i < 29; i += 3) {
        const u = x - 20 + i,
          v = Y + Math.floor(i / 2) - 5
        const col = ['#f3bd78', '#9895e0', '#dc786c', '#7ccac4', '#8a719a'][(i + j) % 5]
        if ((i + j) % 7 < 5) {
          r(u, v, 2, 7, col)
          r(u, v + 1, 2, 1, '#ffe2b1')
        } else r(u, v + 3, 3, 4, '#906587')
      }
    }
  }
  if (!crowded) shelf(434, 190)
  shelf(301, 103)
  function plant(x: number, y: number, s = 1) {
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    oval(0, 0, 9, 4, '#221d454d')
    r(-5, -9, 10, 10, ink)
    r(-4, -8, 8, 8, '#a26e78')
    r(-3, -8, 4, 8, '#ffb988')
    r(-6, -10, 12, 4, ink)
    r(-5, -9, 10, 2, '#ffcf96')
    for (let j = 0; j < 7; j++) {
      const xx = [-7, 6, -4, 2, -1, 8, -8][j],
        yy = [-19, -21, -25, -29, -20, -15, -14][j]
      l(0, -10, xx, yy, '#264458', 2)
      oval(xx, yy, 3, 5, '#225264')
      oval(xx - 1, yy, 2, 4, ['#48a98f', '#77cd92', '#328d8a'][j % 3])
      l(xx - 2, yy - 2, xx, yy + 1, '#95e5a4')
    }
    c.restore()
  }
  plant(258, 97, 0.97)
  if (!crowded) plant(406, 166, 0.9)
  else plant(433, 183, 1.18)
  plant(53, 203, 1.36)
  plant(462, 211, 1.15)
  // soft rug, sofa and coffee table
  diamond(260, 263, 57, 27, '#413a66')
  diamond(260, 262, 55, 26, '#9b7eb1')
  diamond(260, 262, 52, 24, '#775c99')
  diamond(260, 262, 48, 22, '#baa2c4')
  diamond(260, 262, 45, 21, '#886fab')
  for (let j = 0; j < 4; j++) l(235 + j * 6, 269 + j * 3, 266 + j * 6, 254 + j * 3, '#9880b7')
  function couch() {
    block(119, 235, 25, 10, 9, '#c68279', '#9b586d', '#7a4a69')
    block(111, 239, 24, 3, 17, '#f1a67c', '#bf6972', '#ac5f72')
    for (let i = 0; i < 3; i++)
      block(108 + 15 * i, 228 + i * 7, 7, 7, 12, '#ffc48e', '#dc7c6e', '#ae6170')
    for (const i of [-1, 1]) block(119 + i * 23, 235 + i * 11, 3, 10, 16, '#ffc28e', '#cb7269', '#90506a')
  }
  if (!crowded) couch()
  if (!crowded) {
    block(259, 265, 13, 8, 8, '#de976f', '#8e5362', '#75495b')
    block(259, 258, 15, 9, 2, '#ffc481', '#b77564', '#8d5d61')
    plant(265, 260, 0.48)
    block(252, 256, 3, 3, 2, '#d6ebd7', '#619eaf', '#8273aa')
    block(374, 249, 5, 18, 13, '#b78882', '#865765', '#865362')
    plant(367, 241, 0.72)
    plant(384, 231, 0.55)
  } else {
    plant(108, 228, 0.86)
    plant(409, 231, 0.91)
  }
  // small kitchen and drinks
  block(88, 173, 6, 18, 17, '#b4aed4', '#7e77a0', '#8d78a4')
  block(81, 160, 4, 7, 10, '#534764', '#53445f', '#372e4b')
  r(81, 152, 5, 6, '#1e203b')
  r(81, 157, 5, 2, '#ffffdb')
  plant(100, 150, 0.55)
  block(177, 126, 4, 13, 14, '#d6a884', '#905971', '#b7756c')
  plant(178, 112, 0.64)
  // string lights
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 6; i++) {
      const x = j ? 346 + i * 17 : 55 + i * 32
      const y = round(9 + Math.abs(x - 260) * 0.5)
      l(x, y, x, y + 11, ink)
      r(x - 2, y + 10, 5, 3, '#543a53')
      r(x - 3, y + 13, 7, 2, '#febb64')
      r(x - 2, y + 15, 5, 2, '#fff8bb')
      glow(x, y + 16, 13, '#ffbd5470')
    }
  }
}

export function workstation(
  c: Ctx,
  p: Staff,
  x: number,
  y: number,
  tick: number,
  active: boolean,
  meeting = false,
) {
  const { r, l, block, oval, glow } = brushes(c)
  c.save()
  c.translate(x, y)
  if (x > 264) c.scale(-1, 1)
  const palette = colors[p.color],
    pace = tick + p.seat * 4
  if (meeting) {
    c.translate(0, active && tick % 3 === 0 ? -1 : 0)
    oval(0, 0, 13, 4, '#30264788')
    if (active) {
      oval(0, 0, 14, 4, '#9bfcd2')
      oval(0, 0, 12, 3, '#558889')
      glow(0, -12, 25, '#84ffcf64')
    }
    actor(c, p.color, p.hair, active ? 2 : pace % 25 === 0 ? 3 : pace % 9 === 1 ? 2 : 0, 1)
    c.restore()
    return
  }
  // mat and chair
  oval(2, 5, 31, 9, '#221a4455')
  r(-12, -7, 4, 14, ink)
  r(-16, 4, 12, 2, ink)
  r(-16, 5, 3, 3, ink)
  r(-5, 5, 3, 3, ink)
  r(-19, -24, 13, 23, ink)
  r(-18, -25, 11, 23, ink)
  r(-18, -23, 11, 19, shade(palette, -73))
  r(-19, -20, 3, 12, shade(palette, -31))
  block(-9, 0, 6, 7, 4, shade(palette, -21), shade(palette, -43), shade(palette, -84))
  c.save()
  c.translate(-9, 1)
  c.scale(1.28, 1.28)
  actor(c, p.color, p.hair, pace % 35 === 1 ? 3 : active ? (tick % 2) + 1 : pace % 17 === 2 ? 1 : 0, 1)
  c.restore()
  // desk with metal legs
  for (const [u, v] of [
    [-13, 5],
    [13, 13],
    [30, 3],
    [0, -3],
  ]) {
    r(u, v - 13, 4, 15, ink)
    r(u + 1, v - 13, 2, 13, '#6c638b')
    r(u - 1, v + 1, 6, 2, edge)
  }
  block(8, 5, 14, 12, 12, '#664754', '#87535c', '#724759')
  block(8, -5, 15, 13, 4, '#e6a77c', '#ad6d65', '#905d60')
  l(-18, -9, 10, 5, '#ffce96')
  l(10, 5, 35, -8, '#d88866')
  // keyboard, mouse
  block(0, -4, 6, 3, 2, '#524561', '#403557', '#453c5b')
  for (let j = 0; j < 3; j++) l(-4 + j * 2, -9 + j, -9 + j * 2, -6 + j, '#9ca1c9')
  oval(9, 0, 2, 1, '#4e4966')
  // mug and steam
  r(20, -6, 6, 6, ink)
  r(21, -6, 4, 5, '#fae2b6')
  r(22, -6, 3, 1, '#85545c')
  r(26, -5, 2, 3, '#e6a96d')
  if (p.seat % 2 === 1 && pace % 14 < 8) r(22 + (pace % 3), -10 - (pace % 8), 1, 2, '#fff6f470')
  // display
  block(14, -11, 5, 4, 2, '#434260', '#323044', '#29213d')
  r(13, -23, 4, 10, ink)
  r(14, -21, 2, 7, '#69658e')
  for (let i = 0; i < 19; i++) {
    const h = -26 - Math.floor(i / 2)
    r(6 + i, h, 1, 15, black)
    r(5 + i, h + 1, 1, 14, '#362e53')
    r(6 + i, h + 1, 1, 13, '#211d3b')
    if (i > 0 && i < 18) r(5 + i, h + 2, 1, 10, '#35395d')
    if (i === 1 || i === 17) r(5 + i, h + 2, 1, 10, '#706391')
  }
  l(6, -26, 23, -35, '#9891b6')
  r(24, -34, 2, 12, ink)
  if (p.seat % 3 === 1) {
    for (let j = 0; j < 5; j++) {
      const u = 8 + j * 3,
        v = -16 - Math.floor((3 * j) / 2),
        h = 2 + ((j * 7 + Math.floor(tick / 4)) % 7)
      r(u, v - h, 2, h, j % 2 ? palette : '#5aebdc')
    }
  } else {
    for (let j = 0; j < 4; j++) {
      const len = 4 + ((j * 3 + (active ? tick : 0) + 2) % 8)
      l(
        8,
        -23 + j * 2,
        8 + len,
        -23 + j * 2 - Math.floor(len / 2),
        ['#e5d6fb', palette, '#79d5ef', '#94e9ce'][j],
      )
    }
  }
  glow(7, -21, 21, active ? '#78ffe455' : '#95c1ff25')
  if (active) {
    r(16, -17, 2, 1, '#87ffbc')
    glow(14, -17, 10, '#3ceec657')
  }
  c.restore()
}
export function renderMeeting(c: Ctx) {
  const { r, oval, glow } = brushes(c)
  // Low conference table with reflected light from the window.
  oval(260, 202, 135, 22, '#362f50')
  oval(260, 201, 131, 20, '#917ca8')
  oval(260, 201, 128, 19, '#524060')
  for (const i of [-1, 1]) {
    r(252 + i * 81, 186, 15, 20, ink)
    r(254 + i * 81, 186, 11, 18, '#825765')
  }
  for (let i = 6; i >= 0; i--) oval(260, 185 + i, 123, 17, i === 6 ? ink : i ? '#975666' : ink)
  oval(260, 185, 122, 16, '#f0b67c')
  oval(260, 185, 117, 14, '#bd7163')
  oval(260, 185, 116, 13, '#dc916c')
  for (const dx of [-85, -44, 44, 85]) {
    const x = 260 + dx
    r(x - 7, 180, 15, 8, '#ae605b')
    r(x - 7, 179, 15, 8, '#fee6c7')
    r(x - 5, 181, 8, 1, '#a5808b')
    r(x - 5, 183, 10, 1, '#9386ae')
    r(x - 5, 185, 7, 1, '#aa7596')
    r(x + 11, 182, 6, 5, ink)
    r(x + 12, 182, 4, 4, '#f6eabf')
    r(x + 11, 181, 6, 2, '#fff5d5')
    r(x + 12, 181, 4, 1, '#744051')
  }
  oval(260, 185, 18, 7, ink)
  oval(260, 184, 16, 6, '#343555')
  oval(260, 183, 9, 3, '#72dbec')
  oval(260, 183, 6, 2, '#292540')
  glow(260, 182, 22, '#48ccfa50')
}
export function starField(c: Ctx, w: number, h: number, lighting = 0) {
  c.clearRect(0, 0, w, h)
  const { r, glow } = brushes(c)
  let seed = 7438
  function rand() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const g = c.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, ['#181832', '#192848', '#101129'][lighting])
  g.addColorStop(0.55, ['#3f3566', '#465f91', '#1c254e'][lighting])
  g.addColorStop(0.81, ['#75517c', '#759bbc', '#413859'][lighting])
  g.addColorStop(1, '#2c274d')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  glow(w * 0.5, h * 0.57, w * 0.4, '#6749947f')
  for (let i = 0; i < Math.round((w * h) / 860); i++) {
    const x = rand() * w,
      y = rand() * h * 0.75
    const lo = rand()
    const f = lo > 0.94 ? '#e2dcff' : lo > 0.7 ? '#9384ca' : '#65558a'
    r(x, y, 1, 1, f)
    if (lo > 0.97) {
      r(x, y - 1, 1, 3, '#bba9e0')
      r(x - 1, y, 3, 1, '#bba9e0')
      glow(x, y, 5, '#e8c6ff68')
    }
  }
  for (let i = 0; i < 3; i++)
    for (let x = 0; x < w; ) {
      const b = round(rand() * 15 + 10),
        top = round(h * (0.59 + 0.14 * rand() + 0.08 * i) - rand() * 25),
        col = [['#3b365b', '#4f5582', '#263059'][lighting], '#272741', '#191a31'][i]
      r(x, top, b, h, col)
      if (rand() < 0.6) r(x + 2, top - 4, b - 6, 5, col)
      if (rand() < 0.32) {
        r(x + 4, top - 11, 1, 12, col)
        r(x + 4, top - 12, 1, 1, '#e19299')
      }
      for (let y = top + 4; y < h; y += 5)
        for (let a = 2; a < b - 1; a += 4)
          if (rand() < 0.29) r(x + a, y, 2, 2, rand() > 0.75 ? '#e8987980' : '#ab95f652')
      x += b - 1
    }
  const sky = c.createLinearGradient(0, h * 0.5, 0, h)
  sky.addColorStop(0, '#10112400')
  sky.addColorStop(0.7, '#1011247c')
  sky.addColorStop(1, '#101121fc')
  c.fillStyle = sky
  c.fillRect(0, 0, w, h)
}
export function loungePet(c: Ctx, t: number, packed: boolean) {
  const { oval, r, l } = brushes(c)
  c.save()
  c.translate(packed ? 254 : 115, packed ? 301 : 224)
  const f = '#fff2d0',
    b = '#e89064',
    m = '#ce704b'
  oval(0, 0, 12, 3, '#37234377')
  const step = Math.round(1.8 * Math.sin(t / 3))
  for (let a = 0; a < 3; a++) {
    const col = [ink, b, m][a]
    l(5, -3, 12, -4 + step, col, 3 - a)
    l(12, -4 + step, 14, -8 + step, col, 3 - a)
  }
  oval(1, -4, 9, 5, ink)
  oval(1, -4, 8, 4, b)
  oval(2, -3, 5, 3, f)
  for (const x of [-10, -3]) {
    r(x, -13, 4, 6, ink)
    r(x + 1, -12, 2, 4, b)
  }
  r(-11, -10, 13, 8, ink)
  r(-10, -10, 11, 8, b)
  r(-10, -6, 11, 4, f)
  r(-8, -8, 2, t % 26 === 0 ? 2 : 1, ink)
  r(-3, -8, 2, t % 26 === 0 ? 2 : 1, ink)
  r(-6, -6, 2, 1, m)
  r(-9, -2, 4, 2, ink)
  r(-8, -2, 3, 1, f)
  if (t % 40 > 29) {
    const y = -18 - ((t % 40) - 30)
    r(1, y, 4, 1, f)
    r(1, y + 3, 4, 1, f)
    r(3, y + 1, 1, 1, f)
    r(2, y + 2, 1, 1, f)
  }
  c.restore()
}
