import * as T from 'three'
import { tex, mat, PI } from './geometry'
import type { Style } from './car'

type Ctx = CanvasRenderingContext2D
const INK = '#eff6ff'
const COLORS = { plain: '#ffb564', arancio: '#ff7126', corsa: '#cdf732' }
const MODES = { plain: 'STRADA', arancio: 'SPORT', corsa: 'CORSA' }

export function lettering(text: string) {
  const m = mat(0xffffff, 0.14, 0.39)
  m.name = 'Embroidery • ' + text
  m.alphaTest = 0.414
  const width = text.length === 1 ? 128 : 512
  m.map = tex(width, 128, (c) => {
    c.fillStyle = '#fff'
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    c.font = text === 'Lamborghini' ? 'italic bold 87px Georgia,serif' : 'italic bold 81px Arial'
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

// A laminated projection, spaced above the steering hub to keep the windscreen clear.
function projection(s: Style) {
  return tex(1024, 256, (c) => {
    c.scale(0.5, 0.5)
    const { line, label } = tools(c)
    const accent = COLORS[s]
    const rail = (r: number, a: number) => [1024 + Math.sin(a) * r, 3900 - Math.cos(a) * r] as const
    c.shadowColor = 'rgba(0,0,0,0.8)'
    c.shadowBlur = 6
    c.beginPath()
    c.moveTo(40, 448)
    c.lineTo(105, 208)
    c.quadraticCurveTo(1010, -40, 1943, 208)
    c.lineTo(2008, 448)
    c.lineTo(1940, 498)
    c.lineTo(108, 498)
    c.closePath()
    const tint = c.createLinearGradient(0, 15, 0, 512)
    tint.addColorStop(0, '#07101840')
    tint.addColorStop(1, '#091822bc')
    c.fillStyle = tint
    c.fill()
    for (let i = 0; i <= 90; i++) {
      const alpha = -0.244 + (0.488 * i) / 90
      const hot = i > 74
      line(...rail(3830, alpha), ...rail(3830, alpha + 0.00538), hot ? '#ff282c' : '#bddeff7f', 14)
      if (i % 10 === 0) label(String(i / 10), ...rail(3758, alpha), 42, hot ? '#ff6161' : INK, true)
      line(
        ...rail(3892, alpha),
        ...rail(i % 5 === 0 ? 3839 : 3863, alpha),
        hot ? '#ff5959' : INK,
        i % 5 === 0 ? 5 : 3,
      )
    }
    label('N', 1024, 286, 217, accent, true)
    label('000', 1523, 322, 150, INK, true)
    label('km/h', 1793, 348, 51)
    label('GEAR', 1024, 432, 34)

    label(MODES[s], 608, 322, 63, accent, true)
    label('RPM', 319, 427, 37)
    for (let k = 0; k < 12; k++) {
      line(1393 + 27 * k, 435, 1413 + 27 * k, 435, k < 9 ? '#74eed5' : '#3b4852', 13)
    }
    label('ERS', 1327, 437, 34, '#74eed5')
    line(169, 486, 871, 486, accent, 4)
    line(1177, 486, 1879, 486, accent, 4)
  })
}

function screenMap(s: Style) {
  return tex(1024, 768, (c) => {
    const { line, label } = tools(c)
    const accent = COLORS[s]
    const grad = c.createRadialGradient(512, 343, 115, 512, 343, 575)
    grad.addColorStop(0, '#1c2631')
    grad.addColorStop(1, '#03060b')
    c.fillStyle = grad
    c.fillRect(0, 0, 1024, 768)
    for (let i = 0; i < 36; i++)
      for (let j = 0; j < 24; j++) {
        c.fillStyle = '#7594a42d'
        c.fillRect(i * 30 + 15 * (j % 2), j * 36, 2, 2)
      }
    for (const sign of [1, -1]) {
      const x = (n: number) => 512 + sign * n
      line(x(20), 55, x(368), 77, '#617789', 4)
      line(x(390), 97, x(310), 436, '#617789', 3)
      line(x(310), 436, x(183), 663, '#617789', 3)
      for (let j = 0; j < 19; j++) {
        const r = 389 - j * 7.5
        const y = 114 + 19 * j
        line(x(r), y, x(r - 28), y, j > 5 ? accent : '#384556', 8)
      }
      for (let j = 0; j < 7; j++)
        line(x(219 - j * 7), 515 + 9 * j, x(206 - j * 7), 515 + 9 * j, INK, 4)
    }
    label('L A M B O R G H I N I', 512, 113, 44, INK, true)
    for (let j = 0; j < 98; j++) {
      const angle = PI * (0.758 + (1.484 * j) / 97)
      const p = (r: number) => [512 + Math.cos(angle) * r, 358 + Math.sin(angle) * r] as const
      line(
        ...p(j % 7 === 0 ? 176 : 193),
        ...p(204),
        j > 83 ? '#ff4646' : j < 10 ? accent : '#8ea1aa',
        j % 7 === 0 ? 7 : 3,
      )
    }
    c.beginPath()
    c.moveTo(512, 230)
    c.quadraticCurveTo(595, 230, 634, 269)
    c.bezierCurveTo(632, 358, 595, 445, 512, 483)
    c.bezierCurveTo(429, 445, 392, 358, 390, 269)
    c.quadraticCurveTo(429, 230, 512, 230)
    c.closePath()
    c.lineWidth = 5
    c.strokeStyle = '#efd88f'
    c.fillStyle = '#0d1116'
    c.fill()
    c.stroke()
    c.fillStyle = '#ecc776'
    const bull = new Path2D(
      'M 434 349 Q 444 312 466 326 C 493 338 501 307 531 309 L 553 321 572 307 566 330 590 329 Q 596 348 571 347 L 560 366 547 374 541 355 530 366 542 391 532 393 512 373 503 399 493 400 496 367 476 357 457 381 444 380 456 365 460 343 Q 446 330 437 361 L 425 370 Z',
    )
    c.fill(bull)
    c.beginPath()
    c.moveTo(447, 335)
    c.bezierCurveTo(419, 339, 419, 290, 466, 310)
    c.moveTo(570, 329)
    c.quadraticCurveTo(590, 330, 595, 302)
    c.lineWidth = 5
    c.strokeStyle = '#ecc776'
    c.stroke()
    label(MODES[s], 512, 550, 53, accent, true)
    label('V I S I O N    G T', 512, 628, 27)
    line(417, 684, 480, 684, '#00a855', 8)
    line(480, 684, 544, 684, INK, 8)
    line(544, 684, 607, 684, '#f02a27', 8)
  })
}

export function telemetry() {
  const screen = mat(0x27303c, 0.21, 0.21)
  screen.name = 'V12 • steering display'
  screen.emissive.setHex(0xffffff)
  const hud = mat(0x151f21, 0.074, 0.61)
  hud.name = 'V12 • tachometer projection'
  hud.emissive.setHex(0xffffff)
  hud.emissiveIntensity = 1.46
  hud.transparent = true
  hud.side = T.FrontSide
  hud.depthWrite = false
  const cache = new Map<Style, [T.Texture, T.Texture]>()
  const status = tex(1024, 256, () => {})
  const ctx = (status.image as HTMLCanvasElement).getContext('2d')!
  let bg: T.Texture
  const shift = Array.from({ length: 8 }, (_, i) => {
    const m = mat(0x37424d, 0.23, 0.266)
    m.name = 'Rev indicator ' + i
    m.emissive.setHex(i >= 6 ? 0xff1709 : i >= 3 ? 0xff9906 : 0x19fb99)
    return m
  })
  let last = 850,
    pedal = 0,
    lastUpdate = -1
  let paint = COLORS.plain
  const { line, label } = tools(ctx)
  function setRPM(rpm: number, load: number) {
    const n = Math.round(Math.max(0, Math.min(9000, rpm)))
    const pressure = Math.round(30 * load)
    if (n === lastUpdate && pressure === pedal) return
    pedal = pressure
    lastUpdate = n
    last = n
    const rail = (a: number) => [1024 + Math.sin(a) * 3830, 3900 - Math.cos(a) * 3830] as const
    ctx.clearRect(0, 0, 1024, 256)
    ctx.drawImage(bg.image as HTMLCanvasElement, 0, 0)
    ctx.save()
    ctx.scale(0.5, 0.5)
    label(n.toString().padStart(4, '0'), 318, 328, 93, INK, true)
    for (let j = 0; j < n / 100; j++) {
      const a = -0.244 + (0.488 * j) / 90
      line(...rail(a), ...rail(a + 0.0048), j < 75 ? paint : '#ff2f17', 22)
    }
    if (pressure > 0) line(462, 414, 462 + pressure * 9, 414, paint, 9)
    ctx.restore()
    for (let i = 0; i < shift.length; i++)
      shift[i].emissiveIntensity = n > (i * 0.111 + 0.05) * 9000 ? 2.1 : 0.018
    status.needsUpdate = true
  }
  function set(s: Style) {
    if (!cache.has(s)) cache.set(s, [screenMap(s), projection(s)])
    const [a, b] = cache.get(s)!
    screen.map = screen.emissiveMap = a
    hud.map = hud.emissiveMap = status
    bg = b
    paint = COLORS[s]
    lastUpdate = -1
    setRPM(last, pedal / 30)
  }
  set('plain')
  return { screen, hud, set, shift, setRPM }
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
