// Draw directly in the model's metre coordinates, with Y up. Both sides share
// the same station lines. The lettering is laid out separately on each side.
import { tex } from './geometry'
type Ctx = CanvasRenderingContext2D
export const SILVER = '#c1c9d4',
  WHITE = '#f4f6fa',
  BLUE = '#103eb0',
  NAVY = '#15337c'
const INK = '#0d1426',
  RED = '#d81629',
  STRIPE = '#fffefa'
export const MID = 3.08
function box(c: Ctx, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function label(
  c: Ctx,
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color = INK,
  weight = 'bold',
  s = 1,
) {
  c.save()
  c.translate(x, y)
  c.font = weight + ' 100px Arial, sans-serif'
  c.fillStyle = color
  const m = c.measureText(name)
  c.scale((s * w) / m.width, -h / 70)
  c.fillText(name, -0.5 * m.width, 35)
  c.restore()
}
function flag(c: Ctx, x: number, y: number, w: number, h: number) {
  ;['#ffbf00', '#e00015', '#111115'].forEach((color, i) =>
    box(c, color, x - 0.5 * w, y + (h * i) / 3, w, h / 3 + 0.0003),
  )
}
// Block race numerals, with square shoulders and a straight open foot on the 2.
function number(c: Ctx, x: number, y: number, w: number, h: number, s = 1) {
  c.save()
  c.translate(x, y)
  c.scale((s * w) / 154, -h / 100)
  c.translate(-77, -50)
  c.fillStyle = RED
  c.fill(new Path2D('M37 0H62V60H73V78H62V100H40V78H0V60ZM40 60V25L18 60Z'), 'evenodd')
  c.fill(
    new Path2D(
      'M80 35C80 10 93 -2 117 -2C136 -2 151 7 151 26C151 52 122 64 111 80H153V100H79C79 69 129 50 129 27C129 13 102 10 102 35Z',
    ),
  )
  c.restore()
}
function championship(c: Ctx, x: number, y: number, w: number, h: number, s = 1) {
  c.save()
  c.translate(x, y)
  c.scale(s * w, h)
  box(c, NAVY, -0.5, -0.5, 0.55, 1)
  c.fillStyle = RED
  c.fill(new Path2D('M-.5 -.5 L.34 .22 L-.22 -.5 Z'))
  c.strokeStyle = STRIPE
  c.lineWidth = 0.022
  c.stroke(new Path2D('M-.5 -.5 L.34 .22 L-.22 -.5'))
  label(c, 'AMERICAN', -0.24, 0.35, 0.433, 0.125, WHITE)
  label(c, 'Le Mans', 0.212, 0.015, 0.672, 0.363, RED, 'italic bold')
  label(c, 'SERIES', 0.232, -0.326, 0.46, 0.117)
  c.restore()
}
function endorsements(c: Ctx, s: number) {
  const x = 0.748
  label(c, 'Original BMW parts', 0.598, 0.299, 0.691, 0.042, WHITE, 'bold', s)
  c.save()
  c.translate(x, 0.396)
  c.transform(s, 0, 0.241, 1, 0, 0)
  c.strokeStyle = WHITE
  c.lineWidth = 0.003
  c.strokeRect(-0.185, -0.042, 0.37, 0.084)
  c.fillStyle = WHITE
  c.beginPath()
  c.arc(-0.139, 0, 0.034, 0, Math.PI * 2)
  c.fill()
  box(c, NAVY, -0.18, -0.007, 0.083, 0.014)
  label(c, 'Castrol', 0.028, 0, 0.264, 0.053, WHITE)
  c.restore()
  c.save()
  c.translate(0.765, 0.544)
  c.scale(s, 1)
  c.transform(1, 0, 0.2, 1, 0, 0)
  c.strokeStyle = WHITE
  c.lineWidth = 0.002
  c.strokeRect(-0.143, -0.025, 0.286, 0.05)
  box(c, WHITE, -0.143, -0.028, 0.286, 0.006)
  label(c, 'MICHELIN', 0, 0, 0.24, 0.029, WHITE)
  c.restore()
}
function numberPanel(c: Ctx, s: number) {
  number(c, -0.425, 0.607, 0.297, 0.22, s)
  flag(c, -0.505, 0.262, 0.261, 0.145)
  box(c, RED, -0.916, 0.5, 0.172, 0.098)
  label(c, 'GT', -0.83, 0.549, 0.125, 0.081, WHITE, 'bold', s)
  label(c, 'CHAMPIONSHIP', -0.83, 0.48, 0.126, 0.01, INK, 'bold', s)
  championship(c, -0.525, 0.779, 0.254, 0.09, s)
  label(c, 'J.J. LEHTO', -0.224, 0.795, 0.131, 0.016, INK, 'bold', s)
  label(c, 'J. MÜLLER', -0.008, 0.795, 0.135, 0.016, INK, 'bold', s)
  const xf = -0.224 - 0.091 * s
  box(c, WHITE, xf - 0.016, 0.783, 0.032, 0.022)
  box(c, '#164582', xf - 0.016, 0.792, 0.032, 0.006)
  box(c, '#164582', xf - 0.008 * s - 0.003, 0.783, 0.006, 0.022)
  flag(c, -0.008 - 0.091 * s, 0.784, 0.032, 0.022)
  championship(c, -0.212, 0.384, 0.232, 0.05, s)
  box(c, RED, -0.277, 0.264, 0.131, 0.072)
  label(c, 'GT', -0.211, 0.3, 0.103, 0.054, WHITE, 'bold', s)
  label(c, 'AMERICAN', -0.211, 0.329, 0.083, 0.01, WHITE, 'bold', s)
  label(c, 'LE MANS SERIES', -0.211, 0.248, 0.131, 0.011, RED, 'bold', s)
  label(c, 'BMW Motorsport', 0.002, 0.283, 0.237, 0.017, INK, 'bold', s)
  for (let j = 0; j < 3; j++) {
    const a = -0.116 + j * 0.083
    box(c, NAVY, a, 0.311, 0.077, 0.056)
    box(c, RED, a + 0.003, 0.33, 0.071, 0.031)
    label(
      c,
      ['BMW', 'PTG', 'GT'][s === 1 ? j : 2 - j],
      a + 0.038,
      0.346,
      0.059,
      0.018,
      WHITE,
      'bold',
      s,
    )
  }
  endorsements(c, s)
}
function checks(c: Ctx) {
  // A sheared cloth grid rolls over the rear fenders onto the boot lid.
  c.save()
  c.beginPath()
  c.rect(1.45, -0.01, 1.55, 1.42)
  c.clip()
  c.fillStyle = WHITE
  c.fill(
    new Path2D('M1.65 -.01L1.65 .42L1.52 .53Q1.627 .707 1.713 .848L1.823 1.22L2 1.5H3.2V-.01Z'),
  )
  const grid = (i: number, j: number) => {
    const y = 0.084 + 0.138 * j
    const d = y - 0.5
    const x = 1.571 + 0.169 * i + Math.abs(d) * 0.282 + Math.sin(5 * d - 0.5 * i) * 0.038
    return [x, y + 0.029 * Math.sin(i * 0.85 + 1.3 * y)]
  }
  for (let j = -1; j < 9; j++) {
    for (let i = -2; i < 5; i++) {
      if ((i + j) % 2) continue
      const color = j < 2 ? '#b3182b' : j === 2 ? '#579bcc' : NAVY
      const a = grid(i, j),
        b = grid(i + 1, j),
        d = grid(i + 1, j + 1),
        e = grid(i, j + 1)
      c.fillStyle = color
      c.beginPath()
      for (const p of [a, b, d, e]) c.lineTo(p[0], p[1])
      c.closePath()
      c.fill()
    }
  }
  c.restore()
}
function motorsport(c: Ctx) {
  c.fillStyle = NAVY
  c.fill(new Path2D('M-.17 -.05L.726 .885L.832 .916L.749 1.405L1.822 1.405L1.94 -.05Z'))
  checks(c)
}
function wanted(c: Ctx) {
  c.strokeStyle = STRIPE
  c.lineJoin = 'round'
  c.lineWidth = 0.011
  for (const shape of [
    'M-1.918 -.07L-1.892 .51 Q-1.839 .75 -1.502 .766 L.558 .86 L-.828 .466 Q-.958 .417 -.958 .294 L-.958 -.07Z',
    'M1.147 .902 Q1.031 .868 -.49 .279 Q-.548 .25 -.548 .195 L-.551 -.066 L-.087 -.066 Q-.041 .092 .063 .202 Q.42 .491 1.147 .902Z',
    'M.912 -.04 Q.966 .143 .955 .307 C.925 .743 1.402 .849 1.738 .942 L2.416 1.226 L2.606 .937 Q2.62 .71 2.694 .532 L3.11 .532 L3.11 -.04 Z',
  ]) {
    const path = new Path2D(shape)
    c.fillStyle = BLUE
    c.fill(path)
    c.stroke(path)
  }
}
function hood(c: Ctx, race: boolean) {
  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, 1)
    c.fillStyle = race ? NAVY : BLUE
    if (race) {
      c.fill(
        new Path2D('M.385 -2.239L.746 -2.239L.763 -1.108L.471 -1.108Q.405 -1.588 .385 -2.041Z'),
      )
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 4; j++) {
          const x = 0.471 + 0.059 * i + 0.042 * j,
            y = -1.108 + 0.089 * j
          if ((i + j) % 2 === 0 && x < 0.742)
            c.fill(new Path2D('M' + x + ' ' + y + 'l.059 0l.042 .089h-.059Z'))
        }
    } else {
      const path = new Path2D(
        'M0 -2.24H.385L.385 -2.015 Q.418 -1.69 .634 -.68H.375 Q.238 -1.328 .155 -1.721 Q.144 -1.789 0 -1.794Z',
      )
      c.fill(path)
      c.strokeStyle = STRIPE
      c.lineWidth = 0.009
      c.stroke(
        new Path2D(
          'M.385 -2.015 Q.418 -1.69 .634 -.68M.375 -.68 Q.238 -1.328 .155 -1.721 Q.144 -1.789 0 -1.794',
        ),
      )
    }
    c.restore()
  }
  if (race) {
    number(c, 0, -1.206, 0.394, 0.24)
    flag(c, 0, -1.543, 0.346, 0.18)
    championship(c, 0, -1.006, 0.279, 0.078)
  }
}
function nose(c: Ctx, race: boolean) {
  for (const s of [-1, 1]) {
    if (race) {
      label(c, 'Original BMW parts', s * 0.636, 0.157, 0.468, 0.047, INK)
      box(c, NAVY, s > 0 ? 0.313 : -0.738, 0.493, 0.425, 0.28)
    } else {
      box(c, BLUE, s > 0 ? 0.953 : -1.068, 0.203, 0.115, 0.18)
    }
  }
}
export function createWrap(race: boolean) {
  const size = race ? 3584 : 2048
  const t = tex(size, size, (c) => {
    c.scale(size / 5.2, size / 5.2)
    box(c, race ? WHITE : SILVER, 0, 0, 5.2, 5.2)
    const profile = race ? motorsport : wanted
    for (const s of [-1, 1]) {
      c.save()
      c.translate(2.35, s === 1 ? 1.4 : 2.8)
      c.scale(1, -1)
      c.beginPath()
      c.rect(-2.35, 0, 5.2, 1.4)
      c.clip()
      profile(c)
      if (race) numberPanel(c, s)
      c.restore()
      c.save()
      c.translate(3.64, 4.2)
      c.scale(s, -1)
      c.beginPath()
      c.rect(-1.55, -0.005, 1.55, 1.39)
      c.clip()
      c.translate(-MID, 0)
      profile(c)
      c.restore()
    }
    if (race) {
      c.save()
      c.translate(3.64, 4.2)
      c.scale(1, -1)
      label(c, 'Original BMW parts', 0, 0.363, 0.889, 0.058)
      box(c, RED, -0.088, 0.201, 0.176, 0.082)
      label(c, 'GT', 0, 0.242, 0.108, 0.069, WHITE)
      c.restore()
    } else {
      box(c, BLUE, 3.6, 3.678, 0.08, 0.485)
      box(c, BLUE, 3.146, 4.38, 0.988, 0.62)
    }
    c.save()
    c.translate(1.04, 2.15)
    c.scale(1, -1)
    hood(c, race)
    c.restore()
    c.save()
    c.translate(1.04, 5.2)
    c.scale(1, -1)
    nose(c, race)
    c.restore()
  })
  t.name = race ? 'BMW Motorsport • #42' : 'BMW Welt • silver and blue'
  t.anisotropy = 8
  return t
}
