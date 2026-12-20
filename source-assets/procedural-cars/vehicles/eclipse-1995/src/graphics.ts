import { brianSide } from './brian'
import { tex, PI } from './geometry'
type Context = CanvasRenderingContext2D
const WHITE = '#f6f6f4',
  BLACK = '#050a16',
  RED = '#e30d20',
  ORANGE = '#ff7915',
  CARBON = '#101218'
function path(c: Context, ink: string, d: string) {
  c.fillStyle = ink
  c.fill(new Path2D(d))
}
function block(c: Context, ink: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = ink
  c.fillRect(x, y, w, h)
}
function label(
  c: Context,
  t: string,
  x: number,
  y: number,
  width: number,
  height: number,
  ink: string,
  lean = 0,
  space = 0,
) {
  c.save()
  c.font = '900 100px Arial,sans-serif'
  const advance = [...t].map((l) => c.measureText(l).width + space)
  const total = advance.reduce((a, b) => a + b) - space
  c.translate(x, y)
  c.transform(1, 0, -lean, 1, 0, 0)
  c.scale(width / total, height / 70)
  c.fillStyle = ink
  let at = -total / 2
  Array.from(t, (l, i) => {
    c.fillText(l, at, 35)
    at += advance[i]
  })
  c.restore()
}
function diamonds(c: Context, x: number, y: number, r: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  for (let i = 0; i < 3; i++) {
    path(c, color, 'M0 0 L-.5 -.866 L0 -1.732 L.5 -.866Z')
    c.rotate((PI * 2) / 3)
  }
  c.restore()
}
function ralliart(c: Context, x: number, y: number, width: number, dark = false) {
  c.save()
  c.translate(x, y)
  c.scale(width / 560, width / 560)
  if (dark) block(c, '#121214', -300, -51, 600, 102)
  const ink = dark ? WHITE : BLACK
  label(c, 'RALLI', -166, 0, 218, 62, ink, 0.045, -7)
  label(c, 'ART', 198, 0, 163, 62, ink, 0.045, -6)
  for (let i = 0; i < 10; i++) block(c, i < 5 ? RED : ORANGE, -44 + 15 * i, -33, 12, 66)
  c.restore()
}
function raceSide(c: Context, s: number) {
  block(c, WHITE, -2560, 0, 5120, 1280)
  c.save()
  c.scale(s, 1)
  // Asymmetric works stripes wrap the rear arch and meet a dark rocker.
  path(c, RED, 'M-722 1028 Q174 927 640 501 L1496 0 H2178 L702 955 L-702 1132Z')
  path(c, '#b90518', 'M-322 1081L990 594L689 947Z')
  path(c, ORANGE, 'M478 945 L1633 302 L1721 302 L614 957Z')
  path(c, BLACK, 'M-1306 1161L-675 1009L695 932L1858 298L1934 311L751 977L1596 1256Z')
  path(c, RED, 'M-1997 380H-1400L-1894 732Z')
  c.restore()
  block(c, BLACK, -441 * s - 218, 509, 436, 373)
  block(c, WHITE, -441 * s - 211, 570, 422, 305)
  label(c, 'JAPAN  •  GS-T', -441 * s, 542, 312, 35, WHITE, 0.086, 3)
  label(c, '95', -441 * s, 725, 330, 224, BLACK, 0.139, -6)
  ralliart(c, 242 * s, 619, 717, true)
  block(c, BLACK, 242 * s - 339, 678, 678, 68)
  label(c, 'MITSUBISHI  MOTORS', 242 * s, 708, 590, 42, WHITE, 0.046, 1)
  block(c, RED, -1206 * s - 202, 465, 404, 96)
  label(c, 'ADVAN', -1206 * s, 513, 349, 63, WHITE, 0.21, -6)
  label(c, 'PIAA', -876 * s, 635, 154, 45, BLACK, 0.135, -2)
  label(c, 'NGK', -853 * s, 703, 134, 38, RED, 0.141, 0)
  label(c, 'DENSO', -841 * s, 778, 135, 33, BLACK, 0.12, -4)
  diamonds(c, 920 * s, 464, 57, WHITE)
  label(c, 'ECLIPSE', 1700 * s, 728, 269, 35, BLACK, 0.099, 9)
  for (const [i, t] of ['ENKEI', 'PIAA', 'RECARO', 'DENSO', 'MOTUL', 'NGK'].entries())
    label(c, t, (-684 + i * 270) * s, 1083, 195, 41, WHITE, 0.142, -3)
}
export function sideGraphic(brian: boolean, s: number) {
  return tex(4096, 1024, (c) => {
    c.scale(0.8, 0.8)
    c.translate(2560, 0)
    if (brian) brianSide(c, s)
    else raceSide(c, s)
  })
}
export function upperGraphic(roof: boolean, brian: boolean) {
  return tex(1536, 1536, (c) => {
    c.translate(768, 0)
    if (brian) {
      block(c, roof ? '#93ef14' : CARBON, -768, 0, 1536, 1536)
      if (roof) return
      for (let j = 0; j < 192; j++) {
        for (let i = -97; i < 97; i++) {
          const k = (j + i) & 3
          block(c, k === 0 ? '#282a2b' : k === 1 ? '#1a1d20' : '#121419', 8 * i, 8 * j, 7, 8)
        }
      }
      c.save()
      c.translate(362, 1113)
      c.rotate(-0.183)
      label(c, 'M2', 0, 0, 204, 91, '#e6eaec', 0.38, -7)
      label(c, 'performance', -11, 66, 214, 15, WHITE, 0.153, 2)
      c.restore()
      return
    }
    block(c, WHITE, -768, 0, 1536, 1536)
    if (roof) {
      c.translate(0, 773)
      c.rotate(-PI / 2)
      block(c, BLACK, -303, -293, 606, 589)
      block(c, WHITE, -292, -282, 584, 567)
      label(c, '95', 0, 54, 489, 359, BLACK, 0.158, -7)
      ralliart(c, 0, -199, 484, true)
      return
    }
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      path(c, RED, 'M751 49L339 48L618 1210L770 1542Z')
      path(c, ORANGE, 'M319 43L559 1121L289 55Z')
      path(c, BLACK, 'M237 58L501 1058L288 36Z')
      c.restore()
    }
    diamonds(c, 0, 726, 164, RED)
    label(c, 'MITSUBISHI', 0, 983, 729, 113, BLACK, 0.02, -5)
    label(c, 'MOTORS', 0, 1100, 492, 70, BLACK, 0, 11)
    ralliart(c, 0, 1252, 444, true)
  })
}
export function stripGraphic(brian: boolean) {
  return tex(2048, 168, (c) => {
    block(c, brian ? '#0d1015' : '#db101d', 0, 0, 2048, 168)
    if (brian) {
      label(c, 'THE FAST AND THE FURIOUS', 1024, 81, 1560, 93, '#f0f3f6', 0.36, -6)
      block(c, '#93ef14', 0, 158, 2048, 10)
    } else {
      label(c, 'MITSUBISHI  MOTORS', 1024, 84, 1590, 112, WHITE, 0.058, 2)
      block(c, '#1a1a1c', 0, 155, 2048, 13)
    }
  })
}
