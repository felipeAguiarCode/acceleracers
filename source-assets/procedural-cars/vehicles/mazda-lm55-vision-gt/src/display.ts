import * as T from 'three'
import { tex, mat, PI } from './geometry'
import type { Style } from './car'

type Ctx = CanvasRenderingContext2D
const INK = '#eff6ff'
const COLORS = { plain: '#57f8ff', renown: '#ffac43', soul: '#ff826a' }
const MODES = { plain: 'LM55', renown: 'RENOWN', soul: 'SOUL RED' }

export function lettering(text: string) {
  const m = mat(0xffffff, 0.14, 0.39)
  m.name = 'Embroidery • ' + text
  m.alphaTest = 0.414
  const width = text.length === 1 ? 128 : 512
  m.map = tex(width, 128, (c) => {
    c.fillStyle = '#fff'
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    c.font = text === 'mazda' ? 'italic 900 118px Arial' : 'italic bold 81px Arial'
    c.fillText(text, width / 2, 65, width - 14)
  })
  return m
}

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

// The head-up display projects three compact fields. Alpha outside the
// illuminated elements keeps the forward sight line open.
function projection(s: Style) {
  return tex(1024, 256, (c) => {
    const hue = COLORS[s]
    const { line, label } = tools(c)
    const stripe = c.createLinearGradient(0, 0, 1024, 0)
    stripe.addColorStop(0, '#08101700')
    stripe.addColorStop(0.25, '#081017ad')
    stripe.addColorStop(0.75, '#081017ad')
    stripe.addColorStop(1, '#08101700')
    c.fillStyle = stripe
    c.fillRect(0, 12, 1024, 234)
    const mist = c.createLinearGradient(0, 0, 0, 256)
    mist.addColorStop(0, '#02040895')
    mist.addColorStop(1, '#10212a29')
    c.fillStyle = mist
    c.fillRect(0, 3, 1024, 245)
    const vignette = c.createRadialGradient(0, 0, 0.2, 0, 0, 1)
    vignette.addColorStop(0, '#ffffffff')
    vignette.addColorStop(0.6, '#ffffffea')
    vignette.addColorStop(1, '#ffffff00')
    c.save()
    c.globalCompositeOperation = 'destination-in'
    c.translate(512, 128)
    c.scale(530, 137)
    c.fillStyle = vignette
    c.fillRect(-1, -1, 2, 2)
    c.restore()
    c.shadowColor = hue + '40'
    c.shadowBlur = 5
    line(17, 225, 61, 73, hue, 5)
    line(62, 72, 328, 72, hue, 4)
    line(18, 225, 288, 225, hue, 4)
    line(301, 220, 331, 95, hue, 2)
    label('000', 152, 152, 108, hue, true)
    label('km/h', 262, 175, 27, hue, true)
    label('N', 448, 153, 163, hue, true)
    label('GEAR', 447, 227, 17, hue, true)
    label('RPM', 811, 151, 26, hue, true)
    label(MODES[s], 910, 149, 23, INK, true)
    label('THR', 599, 205, 20, INK, true)
    for (let j = 0; j < 100; j++) {
      const x = 66 + j * 9.03
      const y = 48 - 21 * Math.sin((PI * j) / 100)
      const col = j > 86 ? '#fa484b' : '#8bc9d6'
      line(x, y - (j % 10 === 0 ? 19 : j % 5 === 0 ? 10 : 6), x - 1.3, y - 2, col, 2.6)
      line(x - 2.8, y + 4, x - 4, y + 15, col + '42', 6)
    }
    for (let i = 0; i < 25; i++) {
      const x = 638 + i * 12
      line(x, 197, x - 4, 212, hue + '42', 7)
    }
    line(539, 229, 967, 229, hue, 3)
    line(985, 94, 947, 215, hue, 3)
  })
}
function screenMap(style: Style) {
  return tex(512, 128, (c) => {
    const accent = COLORS[style]
    const { line, label } = tools(c)
    c.fillStyle = '#060908'
    c.fillRect(0, 0, 512, 128)
    label('MAP', 64, 41, 20)
    label('02', 63, 89, 39, accent, true)
    label('LM55', 255, 57, 68, INK, true)
    label('M A Z D A', 258, 102, 19, accent, true)
    label('TC', 441, 41, 20)
    label('04', 440, 89, 39, accent, true)
    for (const x of [127, 386]) line(x, 28, x, 99, '#5a7a81', 2)
  })
}
export function telemetry() {
  const screen = mat(0x1d2327, 0.091, 0.24)
  screen.name = 'LM55 • steering display'
  screen.emissive.setHex(0xe9f0ff)
  const hud = mat(0x101a1c, 0.054, 0.91)
  hud.name = 'LM55 • tachometer projection'
  hud.emissive.setHex(0xffffff)
  hud.emissiveIntensity = 1.418
  hud.depthWrite = false
  hud.transparent = true
  hud.side = T.FrontSide
  const cache = new Map<Style, [T.Texture, T.Texture]>()
  const status = tex(1024, 256, () => {})
  status.generateMipmaps = false
  status.minFilter = T.LinearFilter
  const c = (status.image as HTMLCanvasElement).getContext('2d')!
  const { label, line } = tools(c)
  let current: T.Texture
  const shift = Array.from({ length: 12 }, (_, i) => {
    const m = mat(0x1f272b, 0.153, 0.302)
    m.name = 'Sequential light ' + (i + 1)
    m.emissive.setHex(i >= 10 ? 0x46acff : i >= 8 ? 0xff0e01 : i >= 5 ? 0xffd007 : 0x9affef)
    return m
  })
  let last = 1000,
    loadLevel = 0,
    stored = -1
  let hue = COLORS.plain
  function setRPM(rpm: number, load: number) {
    const n = Math.round(Math.max(0, Math.min(10000, rpm)))
    const demand = Math.round(25 * Math.min(1, Math.max(0, load)))
    if (n === stored && demand === loadLevel) return
    last = stored = n
    loadLevel = demand
    c.clearRect(0, 0, 1024, 256)
    c.drawImage(current.image as HTMLCanvasElement, 0, 0)
    label(
      n.toString().padStart(4, '0'),
      674,
      132,
      n > 9999 ? 73 : 91,
      n > 8400 ? '#ff4851' : hue,
      true,
    )
    for (let i = 0; i < demand; i++) {
      const x = 638 + i * 12
      line(x, 197, x - 4, 212, hue, 8)
    }
    for (let j = 0; j < n / 100; j++) {
      const x = 66 + j * 9.03,
        y = 48 - 21 * Math.sin((PI * j) / 100)
      line(x - 2.8, y + 4, x - 5.1, y + 17, j > 84 ? '#ff3e24' : hue, 7.5)
    }
    for (let i = 0; i < shift.length; i++)
      shift[i].emissiveIntensity = n > 550 + i * 770 ? 2.37 : 0.032
    status.needsUpdate = true
  }
  function set(style: Style) {
    if (!cache.has(style)) cache.set(style, [screenMap(style), projection(style)])
    const [a, b] = cache.get(style)!
    screen.map = screen.emissiveMap = a
    hud.map = hud.emissiveMap = status
    current = b
    hue = COLORS[style]
    stored = -1
    setRPM(last, loadLevel / 25)
  }
  set('plain')
  return { screen, hud, set, setRPM, shift }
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
