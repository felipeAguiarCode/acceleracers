import * as T from 'three'
import type { Style } from './car'
import { Finish, PI, tex, patch } from './geometry'
import { NOSE, SCREEN } from './profile'
import { Field } from './surfaces'
type Ink = CanvasRenderingContext2D
const WHITE = '#fff',
  BLUE = '#102454',
  LIME = '#dcff00',
  RED = '#ef1129'
const colours = ['#08a1df', '#0050aa', '#e31d2a', '#fad51a']
function type(
  c: Ink,
  s: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  style = '900',
) {
  c.save()
  c.translate(x, y)
  c.fillStyle = color
  c.font = style + ' 128px Arial, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'alphabetic'
  c.scale(w / c.measureText(s).width, h / 92)
  c.fillText(s, 0, 46)
  c.restore()
}
const poly = (c: Ink, color: string, pts: number[][]) => {
  c.fillStyle = color
  c.beginPath()
  for (const p of pts) c.lineTo(p[0], p[1])
  c.closePath()
  c.fill()
}
function circle(c: Ink, x: number, y: number, r: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, 2 * PI)
  c.fill()
}
function base(c: Ink, color: string) {
  c.fillStyle = color
  c.fillRect(0, 0, c.canvas.width, c.canvas.height)
}
function charge(c: Ink, x: number, y: number, k: number) {
  c.save()
  c.translate(x, y)
  c.scale(k, Math.abs(k))
  // Long-bodied bull motif built directly on the hood map.
  c.fillStyle = '#24252c'
  c.fill(
    new Path2D(
      'M-9 7 L12 4 L32 -4 Q65 -34 118 -19 L145 -24 Q184 -37 200 -6 L224 22 L247 28 L221 31 L187 10 L199 35 L230 48 L212 53 L185 37 L153 15 Q131 19 119 10 L76 13 L114 29 L130 47 L115 44 L67 22 L47 40 L15 35 L15 30 L41 31 L51 21 L42 13 L24 27 L8 24 L3 18 L-22 18 L-28 7 L3 13 Z',
    ),
  )
  c.strokeStyle = '#282934'
  c.lineWidth = 5
  c.beginPath()
  c.moveTo(185, -17)
  c.bezierCurveTo(228, -42, 214, -4, 240, -15)
  c.stroke()
  c.restore()
}
function oat(c: Ink) {
  const m = c.createLinearGradient(0, 154, 0, 798)
  m.addColorStop(0, '#ffffff')
  m.addColorStop(0.295, '#e2e4e5')
  m.addColorStop(0.802, '#181e27')
  m.addColorStop(1, '#141820')
  c.save()
  c.beginPath()
  c.moveTo(212, 0)
  c.bezierCurveTo(110, 526, 565, 587, 673, 1536)
  c.lineTo(1375, 1536)
  c.bezierCurveTo(1483, 587, 1938, 526, 1836, 0)
  c.closePath()
  c.clip()
  c.fillStyle = m
  c.fillRect(0, 0, 2048, 1536)
  for (let j = 0; j < 31; j++) {
    const y = 154 + 26 * j,
      fade = Math.sin((j * PI) / 31) ** 2
    for (let i = -35; i < 35; i++) {
      const x = 1024 + 32 * i
      c.fillStyle =
        (i + j) % 2 === 0
          ? 'rgba(255,255,255,' + 0.38 * fade + ')'
          : 'rgba(11,14,19,' + 0.38 * fade + ')'
      const p = y - 0.000246 * (x - 1024) ** 2
      const shift = (x - 1024) * -0.000246 * 64
      c.beginPath()
      c.moveTo(x, p)
      c.lineTo(x + 32, p + shift)
      c.lineTo(x + 32, p + shift + 26)
      c.lineTo(x, p + 26)
      c.fill()
    }
  }
  c.restore()
  circle(c, 1024, 193, 94, '#a9adb3')
  charge(c, 996, 195, -1.36)
  charge(c, 1052, 191, 1.36)
  type(c, 'Red Bull', 1024, 366, 814, 122, '#151921')
  type(c, 'TOTAL', 1024, 771, 744, 119, WHITE, 'italic 1000')
  for (const s of [-1, 1]) {
    const x = 1024 + s * 219
    type(c, 'PANEL DETACH', x, 1263, 84, 8, '#e8e9ef', '600')
    poly(c, RED, [
      [x, 1184],
      [x + 13, 1212],
      [x + 6, 1212],
      [x + 6, 1242],
      [x - 6, 1242],
      [x - 6, 1212],
      [x - 13, 1212],
    ])
  }
}
function hood(mode: Style) {
  return tex(2048, 1536, (c) => {
    base(c, mode === 'krypto' ? '#343641' : WHITE)
    if (mode === 'plain') {
      oat(c)
      return
    }
    if (mode === 'heritage') {
      for (let i = 0; i < 4; i++) {
        const x = 132 + i * 96
        poly(c, colours[i], [
          [x, 0],
          [x + 96, 0],
          [x + 296, 740],
          [x + 398, 1536],
          [x + 304, 1536],
          [x + 196, 740],
        ])
      }
      type(c, 'PEUGEOT', 1161, 306, 712, 85, BLUE, 'italic 900')
      type(c, 'TALBOT  SPORT', 1133, 416, 633, 45, BLUE)
      circle(c, 1076, 817, 271, '#0a2444')
      circle(c, 1076, 817, 257, WHITE)
      type(c, '3', 1074, 816, 271, 350, '#0b1321', 'italic 900')
      type(c, 'TOTAL', 1074, 1233, 403, 72, RED, 'italic 900')
    } else {
      for (let i = 0; i < 19; i++) {
        const a = 58 * i - 132
        poly(c, i % 3 === 1 ? '#535962' : i % 3 === 2 ? '#20232b' : '#0f1018', [
          [0, a + 20],
          [2048, a + 420],
          [2048, a + 462],
          [0, a + 107],
        ])
      }
      for (let i = 0; i < 3; i++) {
        const a = 170 + i * 162
        poly(c, LIME, [
          [a, 0],
          [a + 106, 0],
          [a + 362, 843],
          [a + 385, 1156],
          [a + 276, 903],
        ])
      }
      type(c, '93', 1294, 576, 494, 321, WHITE, 'italic 900')
      type(c, 'PEUGEOT', 1268, 849, 472, 59, LIME, 'italic 900')
      type(c, 'S P O R T', 1268, 916, 462, 38, WHITE)
      for (let i = 0; i < 3; i++)
        poly(c, LIME, [
          [912 + i * 104, 1260],
          [980 + i * 104, 1260],
          [994 + i * 104, 1473],
          [979 + i * 104, 1473],
        ])
    }
  })
}
// A continuous lion running across the flank, carried from shoulder to sill.
// These outline coordinates remain independent of screen-space camera position.
const LION =
  'M 10 172 L 33 148 L 48 146 L 70 119 Q 92 70 147 41 L 200 7 Q 245 -3 297 31 L 333 38 L 394 75 L 446 90 L 484 113 Q 539 108 508 82 Q 457 36 505 19 L 535 12 L 561 -3 Q 593 31 550 53 L 531 60 Q 579 100 548 126 L 524 141 L 560 174 L 591 184 L 610 205 L 618 226 L 607 228 L 593 213 L 597 231 L 577 229 L 561 215 L 556 224 L 531 222 L 510 207 L 466 195 Q 413 205 382 178 L 349 177 L 309 217 L 282 221 L 226 206 L 205 190 L 182 200 L 146 193 L 113 197 L 81 191 L 48 205 L 18 200 L 33 180 Z'
// Keep the same front-to-back UV coordinates on each flank. Only the glyphs
// change orientation when viewed from the other side of the car.
function flank(mode: Style, direction: 1 | -1) {
  return tex(2560, 768, (c) => {
    base(c, mode === 'krypto' ? '#2a2f33' : WHITE)
    const road = (x: number) => ((x + 2.25) * 2560) / 4.5
    const stripe = (x: number, w: number, a: number, col: string) =>
      poly(c, col, [
        [road(x), 0],
        [road(x + w), 0],
        [road(x + w + a), 768],
        [road(x + a), 768],
      ])
    if (mode === 'plain') {
      stripe(0.473, 0.282, 0.923, '#122966')
      stripe(0.754, 0.087, 0.923, RED)
      stripe(0.142, 0.005, 0.838, RED)
      c.save()
      c.translate(road(-0.82), 182)
      c.scale(1.286, 1.559)
      c.fillStyle = 'rgba(70,79,99,.205)'
      c.strokeStyle = 'rgba(255,255,255,1)'
      c.lineWidth = 4.1
      c.lineJoin = 'round'
      const path = new Path2D(LION)
      c.fill(path)
      c.save()
      c.lineWidth = 9
      c.strokeStyle = 'rgba(19,28,45,.95)'
      c.stroke(path)
      c.restore()
      c.lineWidth = 5.2
      c.stroke(path)
      c.lineWidth = 3.2
      c.stroke(
        new Path2D(
          'M99 149Q111 126 131 153 M189 91Q189 63 203 62 M166 172L215 175 203 194 M230 205L245 177 280 183 290 161 347 176 M398 147Q403 179 447 179 L504 192 M519 143L499 180 540 194 555 212 M44 181L71 163 M74 184L104 167',
        ),
      )
      c.restore()
    } else if (mode === 'heritage') {
      for (let i = 0; i < 4; i++) {
        stripe(0.375 + i * 0.128, 0.129, 0.94, colours[i])
        stripe(-1.985 + i * 0.044, 0.045, 0.921, colours[i])
      }
      poly(c, BLUE, [
        [0, 579],
        [2450, 618],
        [2560, 591],
        [2560, 768],
        [0, 768],
      ])
      circle(c, road(-0.421), 405, 162, '#122647')
      circle(c, road(-0.421), 405, 152, WHITE)
      type(c, '3', road(-0.421), 411, direction * 142, 186, '#171c2e', 'italic 900')
      type(c, 'PEUGEOT', road(0.184), 392, direction * 314, 54, BLUE, 'italic 900')
      type(c, 'TALBOT SPORT', road(0.197), 454, direction * 284, 31, '#1e3b5c')
    } else {
      for (let k = 0; k < 34; k++) {
        let a = k * 0.14 - 2.9
        stripe(
          a,
          0.038 + 0.048 * Math.sin(k * 2.4) ** 2,
          k % 2 ? 1.138 : 0.713,
          k % 4 < 2 ? '#141820' : '#595e65',
        )
      }
      for (let i = 0; i < 3; i++) stripe(0.375 + i * 0.171, 0.103, 0.913, LIME)
      stripe(-1.578, 0.057, 0.858, LIME)
      type(c, '93', road(-0.245), 391, direction * 376, 187, WHITE, 'italic 900')
      type(c, 'P E U G E O T    S P O R T', road(-0.235), 547, direction * 343, 26, LIME)
    }
  })
}
export function createGraphics(f: Finish) {
  const face = f.paint.clone(),
    panel = f.paint.clone(),
    opposite = f.paint.clone()
  const maps = new Map<Style, [T.Texture, T.Texture, T.Texture]>()
  const skin = (
    g: T.Group,
    which: 'wing' | 'hood',
    s: number,
    nu: number,
    nv: number,
    fn: Field,
  ) => {
    const uv: number[] = []
    const part = patch(
      g,
      'Livery',
      which === 'hood' ? face : s > 0 ? panel : opposite,
      nu,
      nv,
      (u, v) => {
        const p = fn(u, v)
        if (which === 'hood') uv.push(0.5 + p.z / 2.24, (p.x - NOSE) / (SCREEN - NOSE))
        else uv.push((p.x + 2.25) / 4.5, p.y)
        return p
      },
      s > 0,
    )
    part.geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    return part
  }
  const setStyle = (style: Style) => {
    if (!maps.has(style)) {
      const left = flank(style, 1)
      maps.set(style, [hood(style), left, style === 'plain' ? left : flank(style, -1)])
    }
    for (const [i, mat] of [face, panel, opposite].entries()) {
      mat.copy(f.paint)
      if (style === 'krypto') mat.color.setHex(0xffffff)
      mat.map = maps.get(style)![i]
      mat.name = ['L750R • bonnet ', 'L750R • side ', 'L750R • opposite '][i] + style
      mat.needsUpdate = true
    }
  }
  return { skin, setStyle }
}
export type Graphics = ReturnType<typeof createGraphics>
