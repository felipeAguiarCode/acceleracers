import * as T from 'three'
import { tex, mat, PI } from './geometry'
import type { Style } from './car'

type Ctx = CanvasRenderingContext2D
const INK = '#eff6ff'
function tools(c: Ctx) {
  function line(x: number, y: number, a: number, b: number, color: string, w = 3) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(a, b)
    c.strokeStyle = color
    c.lineWidth = w
    c.stroke()
  }
  function label(text: string, x: number, y: number, size: number, color = INK, bold = false) {
    c.font = (bold ? 'italic 900 ' : '500 ') + size + 'px Arial'
    c.fillStyle = color
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(text, x, y)
  }
  return { line, label }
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

export function perforated() {
  const m = mat(0x5a5a5a, 0.094, 0.64)
  m.name = 'Hex perforation'
  const t = tex(256, 256, (c) => {
    c.fillStyle = '#d1d3d4'
    c.fillRect(0, 0, 256, 256)
    for (let j = -1; j < 9; j++)
      for (let i = -1; i < 9; i++) {
        const a = i * 32 + 16 * (j % 2),
          b = j * 32
        c.beginPath()
        for (let k = 0; k < 6; k++)
          c.lineTo(a + 6 * Math.sin((k * PI) / 3), b + 6 * Math.cos((k * PI) / 3))
        c.closePath()
        c.fillStyle = '#050709'
        c.fill()
        c.lineWidth = 1.2
        c.strokeStyle = '#ffffff'
        c.stroke()
      }
  })
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.set(6, 17)
  m.map = t
  return m
}

const COLORS = { plain: '#ff2842', heritage: '#65ceff', krypto: '#d0ff35' }
export function lettering(word: string) {
  const m = mat(0xffffff, 0.25, 0.32)
  m.name = 'Peugeot • embroidered ' + word
  m.alphaTest = 0.39
  m.map = tex(512, 116, (c) => {
    c.font = '800 90px Arial'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#fff'
    c.translate(256, 58)
    c.scale(483 / c.measureText(word).width, 0.91)
    c.fillText(word, 0, 0)
  })
  return m
}
function arc(t: number) {
  const x = 2 * t - 1
  return 91 + 118 * Math.abs(x) ** 2.42
}
function scale(style: Style) {
  return tex(1024, 384, (c) => {
    const { line, label } = tools(c)
    const hue = COLORS[style]
    const grad = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    grad.addColorStop(0, '#050a10e8')
    grad.addColorStop(0.61, '#050a10c7')
    grad.addColorStop(0.89, '#050a1076')
    grad.addColorStop(1, '#050a1000')
    c.save()
    c.translate(512, 221)
    c.scale(571, 207)
    c.fillStyle = grad
    c.fillRect(-1, -1, 2, 2)
    c.restore()
    c.shadowColor = '#000b'
    c.shadowBlur = 5
    for (let j = 0; j <= 100; j++) {
      const x = 62 + 9 * j,
        y = arc(j / 100),
        ink = j < 90 ? INK : '#ff231f'
      line(x, y - 4, x, y + 16, ink + '69', 6.4)
      if (j % 10 === 0) {
        line(x, y - 9, x, y - 19, ink, 3)
        label(String(j / 10), x, y - 42, 36, ink)
      }
    }
    label('N', 504, 196, 116, hue, true)
    label('0', 509, 291, 60)
    label('km/h', 514, 345, 27)
    label('RPM', 266, 254, 24, INK)
    label('0:00.000', 756, 207, 44, INK, true)
    label('LAP TIME', 756, 254, 23, INK)
    for (const s of [-1, 1]) {
      line(512 + s * 83, 175, 512 + s * 104, 267, hue, 3)
      line(512 + s * 104, 267, 512 + s * 293, 277, hue, 3)
      for (let j = 0; j < 15; j++) {
        const x = 512 + s * (130 + j * 12)
        line(x, 296, x, 308, s < 0 ? hue : '#ffffff50', 8)
      }
    }
    label('HYBRID', 299, 337, 22)
    label('LOAD', 726, 337, 22)
  })
}

// Optical guides above the two collimators.
export function projection() {
  const m = mat(0x08090a)
  m.name = 'Peugeot • guidance'
  m.side = T.FrontSide
  m.transparent = true
  m.depthWrite = false
  m.emissiveIntensity = 1.05
  m.map = m.emissiveMap = tex(128, 256, (c) => {
    const ink = c.createLinearGradient(0, 0, 0, 256)
    ink.addColorStop(0, '#fffffff3')
    ink.addColorStop(0.28, '#ffffffac')
    ink.addColorStop(0.68, '#ffffff47')
    ink.addColorStop(1, '#ffffff00')
    c.beginPath()
    for (const [x, y] of [
      [64, 5],
      [117, 86],
      [88, 86],
      [68, 248],
      [60, 248],
      [40, 86],
      [11, 86],
    ])
      c.lineTo(x, y)
    c.closePath()
    c.fillStyle = ink
    c.shadowBlur = 10
    c.shadowColor = '#ffffff7f'
    c.fill()
    c.strokeStyle = ink
    c.lineWidth = 2
    c.stroke()
  })
  return m
}

export function telemetry() {
  const hud = mat(0x131a27, 0.06, 0.68)
  hud.name = 'Peugeot • HUD'
  hud.emissive.setHex(0xffffff)
  hud.emissiveIntensity = 1.36
  hud.side = T.FrontSide
  hud.transparent = true
  hud.depthWrite = false
  const texture = tex(1024, 384, () => {})
  texture.minFilter = T.LinearFilter
  texture.generateMipmaps = false
  hud.emissiveMap = hud.map = texture
  const c = (texture.image as HTMLCanvasElement).getContext('2d')!
  const { line, label } = tools(c)
  const cache = new Map<Style, T.Texture>()
  let style: Style = 'plain',
    last = -1,
    position = 0
  function setRPM(rpm: number, load: number) {
    const value = Math.max(0, Math.min(10000, Math.round(rpm)))
    const step = Math.max(0, Math.min(15, Math.round(load * 15)))
    if (last === value && step === position) return
    position = step
    last = value
    c.clearRect(0, 0, 1024, 384)
    c.drawImage(cache.get(style)!.image, 0, 0)
    const hue = COLORS[style]
    const max = value / 100
    for (let j = 0; j <= max; j++) {
      const x = 62 + j * 9,
        y = arc(j / 100)
      line(x, y - 4, x, y + 16, j >= 90 ? '#ff141f' : j > 72 ? '#ffae03' : hue, 7.3)
    }
    const key = 62 + 9 * max
    line(key, arc(max / 100) - 10, key, arc(max / 100) + 24, INK, 4)
    for (let i = 0; i < step; i++) line(642 + 12 * i, 296, 642 + 12 * i, 308, hue, 8)
    label(String(value), 267, 205, 57, value > 9000 ? '#ff193d' : INK, true)
    texture.needsUpdate = true
  }
  function set(mode: Style) {
    if (!cache.has(mode)) cache.set(mode, scale(mode))
    style = mode
    const n = last < 0 ? 1050 : last
    last = -1
    setRPM(n, position / 15)
  }
  set('plain')
  return { hud, setRPM, set }
}
