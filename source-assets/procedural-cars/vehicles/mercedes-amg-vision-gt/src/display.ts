import * as T from 'three'
import { mat, tex, PI } from './geometry'
import type { Style } from './car'

type Ctx = CanvasRenderingContext2D
export function signature(c: Ctx, x: number, y: number, width: number, ink: string) {
  c.save()
  c.translate(x, y)
  c.transform(width / 370, 0, (-0.39 * width) / 370, width / 370, 0, 0)
  c.fillStyle = ink
  for (let i = 0; i < 5; i++) c.fillRect(-181 + i * 17, -26, 13 - i * 1.83, 52)
  c.textAlign = 'left'
  c.font = 'italic 900 72px Arial'
  c.fillText('AMG', -104, 26, 276)
  c.restore()
}
export function lettering(text: string) {
  const m = mat(0xfff9ed, 0.22, 0.325)
  m.alphaTest = 0.3
  m.map = tex(512, 128, (c) => {
    c.fillStyle = '#ffffff'
    c.textAlign = 'center'
    c.font = 'bold 115px Arial'
    if (text === 'AMG') signature(c, 256, 64, 510, 'white')
    else c.fillText(text, 256, 104, 480)
  })
  m.name = 'Legend • ' + text
  return m
}

const WHITE = '#efffff'
function gauge(color: string, mode: string) {
  return tex(1536, 604, (c) => {
    c.textAlign = 'center'
    const line = (x: number, y: number, q: number, t: number, fg: string, w = 4) => {
      c.beginPath()
      c.strokeStyle = fg
      c.lineWidth = w
      c.moveTo(x, y)
      c.lineTo(q, t)
      c.stroke()
    }
    const label = (s: string, x: number, y: number, sz: number, fg = WHITE, limit = 600) => {
      c.fillStyle = fg
      c.font = 'italic bold ' + sz + 'px Arial'
      c.fillText(s, x, y, limit)
    }
    const bg = c.createLinearGradient(0, 0, 0, 604)
    bg.addColorStop(0, '#132c36')
    bg.addColorStop(0.48, '#0c1725')
    bg.addColorStop(1, '#080a11')
    const path = [
      [5, 302],
      [45, 202],
      [196, 23],
      [1340, 23],
      [1491, 202],
      [1531, 302],
      [1493, 361],
      [1275, 507],
      [972, 507],
      [894, 573],
      [642, 573],
      [564, 507],
      [261, 507],
      [43, 361],
    ]
    function outline(scale: number) {
      c.beginPath()
      for (const [a, b] of path) c.lineTo(768 + (a - 768) * scale, 302 + (b - 302) * scale)
      c.closePath()
    }
    outline(0.994)
    c.fillStyle = bg
    c.fill()
    c.strokeStyle = color
    c.lineWidth = 5
    c.stroke()
    outline(0.96)
    c.strokeStyle = '#66b7cc'
    c.lineWidth = 2
    c.stroke()
    for (let j = 0; j <= 40; j++) {
      const a = ((135 + (270 * j) / 40) * PI) / 180
      const p = Math.cos(a)
      const q = Math.sin(a)
      const x = 768 + p * 210,
        y = 303 + q * 210
      const d = j % 5 === 0 ? 27 : 13
      const fg = j >= 35 ? '#ff2922' : j <= 5 ? color : '#9fb7c4'
      line(x, y, x - p * d, y - q * d, fg, j % 5 === 0 ? 7 : 3)
      if (j % 5 === 0) label(String(j / 5), x - 55 * p, y - 55 * q + 14, 41, fg)
    }
    c.strokeStyle = '#3d6473'
    c.lineWidth = 4
    c.beginPath()
    c.arc(768, 303, 222, PI * 0.75, PI * 2.25)
    c.stroke()
    c.lineWidth = 10
    c.strokeStyle = color
    c.beginPath()
    c.arc(768, 303, 222, PI * 0.75, PI * 0.944)
    c.stroke()
    c.beginPath()
    c.moveTo(539, 340)
    c.lineTo(634, 311)
    c.lineTo(638, 326)
    c.closePath()
    c.fillStyle = '#ff5329'
    c.fill()
    label('N', 769, 352, 159)
    label('RPM × 1000', 768, 415, 27, color)
    signature(c, 772, 507, 176, WHITE)
    label('0', 352, 328, 205)
    label('km/h', 352, 391, 39, color)
    label(mode, 353, 171, 37, color)
    const figures = [
      ['OIL', '82°C'],
      ['WATER', '77°C'],
      ['BOOST', '0.0 bar'],
    ]
    figures.forEach(([key, val], i) => {
      const y = 170 + i * 92
      label(key, 1111, y, 30, color)
      label(val, 1285, y, 40)
      line(1053, y + 21, 1363, y + 21, '#325064', 3)
    })
    for (let i = 0; i < 20; i++)
      line(1071 + i * 14, 410, 1076 + i * 14, 386, i < 15 ? color : '#243948', 7)
    label('E', 1034, 412, 27)
    label('F', 1379, 412, 27)
    for (const s of [-1, 1]) {
      const x = 768 + s * 258
      line(x, 117, x, 448, '#315266', 3)
      for (let i = 0; i < 4; i++)
        line(768 + s * (620 + 19 * i), 275, 768 + s * (553 + 19 * i), 194, color, 8)
    }
  })
}
export function telemetry() {
  const screen = mat(0x111822, 0.25, 0.2)
  screen.emissive.set(0xffffff)
  screen.emissiveIntensity = 1.2
  screen.name = 'AMG • instrumentation'
  screen.alphaTest = 0.4
  const pages = {
    plain: gauge('#5cedff', 'SPORT +'),
    petrol: gauge('#1afee5', 'RACE'),
    red: gauge('#ffc77b', 'SPORT'),
  }
  const set = (style: Style) => {
    screen.map = screen.emissiveMap = pages[style]
  }
  set('plain')
  return { set, screen }
}
export function carbonTrim() {
  const m = mat(0xc9d3e5, 0.37, 0.407)
  m.name = 'Cockpit • 2x2 twill'
  const t = tex(256, 256, (g) => {
    for (let i = -1; i < 32; i++)
      for (let j = 0; j < 32; j++) {
        const x = i * 8,
          y = j * 8
        const row = (i + 2 * j) % 4
        const v = row === 0 || row === 1
        const grad = g.createLinearGradient(x, y, x + (v ? 8 : 0), y + (v ? 0 : 8))
        grad.addColorStop(0, v ? '#131519' : '#191b20')
        grad.addColorStop(0.55, v ? '#2d3137' : '#494d52')
        grad.addColorStop(1, v ? '#16191d' : '#202327')
        g.fillStyle = grad
        g.fillRect(x, y, 8, 8)
        g.fillStyle = '#0002'
        g.fillRect(x + 3, y + 3, v ? 1 : 7, v ? 7 : 1)
      }
  })
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.set(8, 7)
  m.map = t
  return m
}
export function quilt() {
  const m = mat(0x373b43, 0.009, 0.89)
  m.name = 'Quilted bucket'
  const t = tex(256, 256, (g) => {
    for (let i = 0; i < 256; i++) {
      for (let j = 0; j < 256; j++) {
        const factor = Math.sin(((i - j) / 128) * Math.PI) * Math.sin(((i + j) / 128) * Math.PI)
        const v = Math.floor(141 + 91 * Math.abs(factor) ** 0.3)
        g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'
        g.fillRect(i, j, 1, 1)
      }
    }
    g.strokeStyle = '#ffffff'
    g.setLineDash([7, 5])
    g.lineWidth = 1.75
    g.beginPath()
    for (const s of [-1, 1])
      for (let k = -2; k < 4; k++) {
        g.moveTo(128 * k, 0)
        g.lineTo(128 * k + 256 * s, 256)
      }
    g.stroke()
  })
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.set(1.85, 5.25)
  m.map = t
  return m
}
