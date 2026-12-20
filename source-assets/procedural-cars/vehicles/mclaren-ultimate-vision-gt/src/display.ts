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

const COLORS = { plain: '#ffae37', gulf: '#58e7ff', noir: '#ff4a34' }
const RED = '#ff4e33'
const tachHeight = (tick: number) => 57 - 28 * Math.sin((PI * tick) / 90)

function ladder(style: Style) {
  return tex(1024, 384, (c) => {
    const { label, line } = tools(c)
    const hue = COLORS[style]
    c.fillStyle = '#091018'
    c.fillRect(0, 0, 1024, 384)
    const fade = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    fade.addColorStop(0, '#ffffffcd')
    fade.addColorStop(0.55, '#ffffff98')
    fade.addColorStop(0.79, '#ffffff5a')
    fade.addColorStop(1, '#ffffff00')
    c.save()
    c.translate(512, 192)
    c.scale(516, 188)
    c.globalCompositeOperation = 'destination-in'
    c.fillStyle = fade
    c.fillRect(-1, -1, 2, 2)
    c.restore()
    c.shadowColor = '#010409ae'
    c.shadowBlur = 3
    for (let i = 0; i <= 90; i++) {
      const x = 62 + 10 * i,
        y = tachHeight(i)
      const color = i >= 80 ? RED : INK
      if (i % 10 === 0) {
        label(String(i / 10), x, y + 70, 36, color)
        line(x, y + 1, x, y + 46, color, 3)
      } else {
        line(x, y + 21, x, y + 36, color + '74', 8)
        line(x, y + 2, x, y + 14, color + '5a', 8)
      }
    }
    line(388, 145, 250, 154, '#d2f8ff94', 2)
    line(636, 145, 780, 154, '#d2f8ff94', 2)
    label('N', 503, 213, 125, hue, true)
    label('M', 574, 244, 32, hue, true)
    label('0', 515, 313, 49)
    label('km/h', 517, 358, 23)
    label('S1', 194, 215, 25)
    label('0:00.000', 265, 267, 47)
    label('LAP TIME', 270, 324, 22)
    label('rpm', 867, 214, 23)
    label('RPM', 723, 168, 22, hue)
    label('+00.000', 767, 277, 42, RED)
    label('DELTA', 764, 326, 22)
    for (let i = 0; i < 20; i++) {
      const y = 292 - i * 7
      line(103, y, 119, y, '#48eccf', 5)
      line(907, y, 923, y, '#ffffff5b', 5)
    }
    label('ERS', 112, 318, 18)
    label('THR', 917, 318, 18)
  })
}

export function telemetry() {
  const hud = mat(0x15191b, 0.03, 0.8)
  hud.name = 'McLaren • HUD'
  hud.emissive.setHex(0xffffff)
  hud.emissiveIntensity = 1.44
  hud.depthWrite = false
  hud.transparent = true
  hud.side = T.FrontSide
  const status = tex(1024, 384, () => {})
  status.generateMipmaps = false
  status.minFilter = T.LinearFilter
  hud.map = hud.emissiveMap = status
  const c = (status.image as HTMLCanvasElement).getContext('2d')!
  const { line, label } = tools(c)
  const cache = new Map<Style, T.Texture>()
  let style: Style = 'plain'
  let previous = -1,
    loadLevel = 0
  function setRPM(rpm: number, load: number) {
    const n = Math.max(0, Math.min(9000, Math.round(rpm)))
    const demand = Math.max(0, Math.min(20, Math.round(load * 20)))
    if (n === previous && demand === loadLevel) return
    previous = n
    loadLevel = demand
    const hue = COLORS[style]
    c.clearRect(0, 0, 1024, 384)
    c.drawImage(cache.get(style)!.image, 0, 0)
    const max = n / 100
    for (let j = 0; j < max; j++) {
      const x = 62 + j * 10,
        y = tachHeight(j)
      const shade = j >= 80 ? RED : j >= 62 ? '#88ff5c' : hue
      line(x, y + 4, x, y + 14, shade, 10.2)
      line(x, y + 23, x, y + 35, shade, 8)
    }
    line(62 + 10 * max, tachHeight(max) - 7, 62 + 10 * max, tachHeight(max) + 52, INK, 5)
    label(String(n), 756, 213, 55, n > 8000 ? RED : INK, true)
    for (let j = 0; j < demand; j++) line(907, 292 - j * 7, 923, 292 - j * 7, hue, 5)
    status.needsUpdate = true
  }
  function set(mode: Style) {
    if (!cache.has(mode)) cache.set(mode, ladder(mode))
    style = mode
    const rpm = previous < 0 ? 900 : previous
    previous = -1
    setRPM(rpm, loadLevel / 20)
  }
  set('plain')
  return { hud, setRPM, set }
}

// The rotary selectors have raised metal rims that sit above the printed scale.
export function yokeMap() {
  const m = mat(0xb9c1ca, 0.16, 0.355)
  m.name = 'McLaren • yoke'
  m.alphaTest = 0.45
  m.map = tex(1024, 1024, (c) => {
    c.scale(4, 4)
    c.translate(128, 128)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const name = (word: string, x: number, y: number, size = 5) => {
      c.fillStyle = '#0c1018'
      const w = 3.6 * word.length + 6
      c.fillRect(x - w / 2, y - 4.5, w, 9)
      c.strokeStyle = '#b5c8d4'
      c.lineWidth = 0.55
      c.strokeRect(x - w / 2, y - 4.5, w, 9)
      c.fillStyle = '#fcfdff'
      c.font = '700 ' + size + 'px Arial'
      c.fillText(word, x, y + 0.3)
    }
    name('DRS', -91, -58)
    name('FLASH', -85, -29)
    name('RAIN', -82, 21)
    name('PIT', 91, -58)
    name('NEXT', 85, -29)
    name('ERS', 82, 21)
    c.fillStyle = '#fff'
    c.font = 'italic 900 13px Arial'
    c.fillText('McLaren', -2, 36)
    c.beginPath()
    c.moveTo(20, 32)
    c.quadraticCurveTo(50, 20, 34, 36)
    c.quadraticCurveTo(38, 29, 20, 32)
    c.fill()
    c.font = 'italic 900 33px Arial'
    c.fillText('GT', 0, 61)
    c.fillStyle = '#f6f8ff'
    c.font = 'bold 6px Arial'
    for (const [x, w] of [
      [-30, 'H'],
      [30, 'P'],
    ] as const) {
      c.fillText(w, x, -48)
      for (const [a, t] of [
        [-0.55, 'N'],
        [0, 'S'],
        [0.55, 'T'],
      ] as const)
        c.fillText(t, x + 15 * Math.sin(2 * a), -26 + 11 * Math.cos(2 * a))
    }
  })
  return m
}
