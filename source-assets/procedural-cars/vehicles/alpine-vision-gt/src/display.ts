import * as T from 'three'
import { mat, tex } from './geometry'
import type { Style } from './car'

type Context = CanvasRenderingContext2D
function font(g: Context, size: number, weight = 700, family = 'Arial') {
  g.font = weight + ' ' + size + 'px ' + family
}
function bar(g: Context, x: number, y: number, w: number, h: number, fg: string) {
  g.fillStyle = fg
  g.fillRect(x, y, w, h)
}
function lettering(
  g: Context,
  text: string,
  x: number,
  y: number,
  h: number,
  fg: string,
  mono = false,
) {
  font(g, h, 700, mono ? 'monospace' : 'Arial')
  g.fillStyle = fg
  g.fillText(text, x, y)
}
const WHITE = '#f4f9ff'
const WARNING = '#ff6333'
function gauge(light: string, number: string) {
  return tex(1024, 352, (g) => {
    g.textAlign = 'center'
    const background = g.createLinearGradient(0, 0, 0, 352)
    background.addColorStop(0, '#12202c')
    background.addColorStop(1, '#05070d')
    g.fillStyle = background
    g.fillRect(0, 0, 1024, 352)
    // A short speed tape over a central gear indicator, with tyre status at right.
    for (let i = 0; i < 81; i++) {
      const color = i >= 73 ? WARNING : i < 11 ? light : '#283039'
      bar(g, 27 + i * 12, 31 - 13 * (i / 81), 9, 23 + 13 * (i / 81), color)
      if (i % 10 === 0)
        lettering(g, (i / 10).toString(), 31 + i * 12, 79, 19, i >= 70 ? WARNING : '#8799af', true)
    }
    g.strokeStyle = '#495063'
    g.lineWidth = 2
    g.beginPath()
    g.moveTo(371, 96)
    g.lineTo(416, 297)
    g.lineTo(608, 297)
    g.lineTo(653, 96)
    g.stroke()
    lettering(g, 'N', 512, 260, 197, WHITE)
    lettering(g, '0', 206, 231, 156, WHITE, true)
    lettering(g, 'km/h', 206, 279, 31, light)
    lettering(g, '1 100', 813, 219, 91, WHITE, true)
    lettering(g, 'RPM', 813, 271, 31, light)
    bar(g, 25, 296, 343, 2, '#364058')
    bar(g, 656, 296, 343, 2, '#364058')
    const labels = [
      'FUEL    82 L',
      'OIL   4.3 BAR',
      'VGT  /  ' + number,
      'WATER   74°C',
      'LAP   00',
    ]
    labels.forEach((s, i) =>
      lettering(g, s, i * 194 + 124, 331, 22, i === 2 ? light : '#b8c2cf', true),
    )
  })
}
export function telemetry() {
  const screen = mat(0x222222, 0.11, 0.34)
  screen.name = 'Driver • telemetry'
  screen.emissive.set(0xffffff)
  screen.emissiveIntensity = 1.19
  const variants = {
    plain: gauge('#00c9ff', '05'),
    gulf: gauge('#ff7b29', '36'),
    noir: gauge('#ffca78', '75'),
  }
  const set = (style: Style) => {
    screen.map = screen.emissiveMap = variants[style]
  }
  set('plain')
  return { screen, set }
}
export function monitor() {
  const m = mat(0x292929, 0.15, 0.32)
  m.name = 'Left diagnostics'
  m.emissive.set(0xffffff)
  m.emissiveIntensity = 0.783
  m.map = m.emissiveMap = tex(512, 256, (g) => {
    g.fillStyle = '#0b151a'
    g.fillRect(0, 0, 512, 256)
    g.textAlign = 'left'
    lettering(g, 'TYRE PRESSURE', 23, 39, 25, WHITE)
    bar(g, 23, 52, 467, 2, '#557987')
    g.fillStyle = '#303f4b'
    g.beginPath()
    g.ellipse(255, 160, 39, 79, 0, 0, 2 * Math.PI)
    g.fill()
    for (const s of [-1, 1])
      for (const side of [-1, 1]) {
        bar(g, 238 + side * 48, 127 + 56 * s, 34, 56, '#4ab3cc')
        const x = side < 0 ? 42 : 339
        lettering(g, s < 0 ? '1.91' : '1.87', x, 168 + 54 * s, 37, WHITE, true)
        lettering(g, 'bar', x + 97, 168 + 54 * s, 18, '#92d9ee')
      }
  })
  return m
}
export function letteringMap(text: string, warning = false) {
  const m = mat(0xffffff, 0.04, 0.53)
  m.alphaTest = 0.25
  m.name = 'Cockpit • ' + text
  m.map = tex(768, 104, (g) => {
    g.textAlign = 'center'
    if (warning) {
      for (const s of [-1, 1]) {
        for (let j = 0; j < 8; j++) {
          const x = 384 + s * (166 + 24 * j)
          g.fillStyle = '#ff752a'
          g.beginPath()
          g.moveTo(x - 6, 30)
          g.lineTo(x + 8, 30)
          g.lineTo(x + 19, 74)
          g.lineTo(x + 5, 74)
          g.fill()
        }
      }
      lettering(g, text, 384, 68, 40, WHITE)
    } else lettering(g, text, 384, 87, 93, WHITE)
  })
  return m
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
  m.map = t
  return m
}
export function webbing() {
  const m = mat(0xffffff, 0.025, 0.7)
  const t = tex(128, 128, (g) => {
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, 128, 128)
    for (let j = 0; j < 128; j += 3) bar(g, 0, j, 128, 1, '#b7b0aa')
    for (let i = 0; i < 128; i += 6) bar(g, i, 0, 1, 128, '#bcae9b')
    for (let j = 0; j < 128; j += 12) for (const i of [7, 119]) bar(g, i, j, 2, 7, '#efd7c4')
  })
  t.wrapT = T.RepeatWrapping
  t.repeat.y = 4
  m.map = t
  m.name = 'Six point harness'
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
        bar(g, i, j, 1, 1, 'rgb(' + v + ',' + v + ',' + v + ')')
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
