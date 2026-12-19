import * as T from 'three'
import { tex, PI, type Finish, V } from './geometry'
type Pen = CanvasRenderingContext2D
export type Style = 'plain' | 'gulf' | 'stripes'
const BLUE = '#71c4ea',
  ORANGE = '#ff5907',
  INK = '#080e1a',
  WHITE = '#fcfcfa'
function circle(c: Pen, x: number, y: number, r: number, color: string) {
  c.beginPath()
  c.arc(x, y, r, 0, 2 * PI)
  c.fillStyle = color
  c.fill()
}
function six(c: Pen, x: number, y: number, r: number, rot = 0) {
  c.save()
  c.translate(x, y)
  c.rotate(rot)
  circle(c, 0, 0, r + 0.005, INK)
  circle(c, 0, 0, r, WHITE)
  c.scale(r * 0.8, r)
  c.fillStyle = '#0c0d11'
  c.font = '900 1.79px Arial'
  c.textAlign = 'center'
  c.textBaseline = 'alphabetic'
  c.fillText('6', 0, 0.635)
  c.restore()
}
function roundel(c: Pen, x: number, y: number, r: number) {
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  circle(c, 0, 0, 1, '#13285e')
  circle(c, 0, 0, 0.943, 'white')
  circle(c, 0, 0, 0.885, ORANGE)
  c.beginPath()
  c.roundRect(-1.2, -0.403, 2.4, 0.815, 0.114)
  c.fillStyle = '#142960'
  c.fill()
  c.lineWidth = 0.087
  c.strokeStyle = 'white'
  c.stroke()
  c.fillStyle = 'white'
  c.font = 'bold .793px Arial'
  c.textAlign = 'center'
  c.fillText('Gulf', 0, 0.267, 2)
  c.restore()
}
function longitudinal(style: Style, base: string, color: string) {
  return tex(1792, 3840, (c) => {
    c.translate(896, 1920)
    c.scale(800, 800)
    c.fillStyle = base
    c.fillRect(-1.2, -2.5, 2.4, 5)
    if (style === 'stripes') {
      c.fillStyle = color
      for (const z of [-0.199, 0.017]) c.fillRect(z, -2.5, 0.182, 5)
    } else {
      for (const s of [1, -1]) {
        c.save()
        c.scale(s, 1)
        for (const [extra, tint] of [
          [0.007, INK],
          [0, ORANGE],
        ] as const) {
          c.beginPath()
          c.moveTo(-0.002, -2.5)
          c.lineTo(0.19 + extra, -2.5)
          c.lineTo(0.19 + extra, 1.819)
          c.bezierCurveTo(0.195 + extra, 2.24 - extra, 0.324, 2.269 - extra, 0.605, 2.225 - extra)
          c.bezierCurveTo(0.81, 2.195 - extra, 0.853, 2.056 - extra, 1.111, 1.82 - extra)
          c.lineTo(1.3, 2.5)
          c.lineTo(-0.002, 2.5)
          c.closePath()
          c.fillStyle = tint
          c.fill()
        }
        c.restore()
      }
      six(c, 0, 1.488, 0.212)
      six(c, 0.529, -1.783, 0.198, -PI / 2)
    }
  })
}
function sideMap(s: number, style: Style, base: string, color: string) {
  return tex(2560, 1280, (c) => {
    c.translate(1280, 1280)
    c.scale(1200, 1200)
    c.fillStyle = base
    c.fillRect(-1.1, -1.09, 2.2, 1.1)
    c.save()
    c.translate(-0.56 * s, -0.298)
    if (style === 'stripes') {
      c.fillStyle = color
      for (const y of [-0.05, 0.036]) c.fillRect(-1.68, y, 3.36, 0.014)
      c.fillRect(-1.68, -0.025, 1.422, 0.05)
      c.fillRect(0.258, -0.025, 1.422, 0.05)
    }
    c.fillStyle = style === 'gulf' ? INK : color
    c.transform(1, 0, -0.145, 0.762, 0, 0)
    c.font = 'bold .087px Arial'
    c.textAlign = 'center'
    c.scale(1.24, 1)
    c.fillText('FORD GT', 0, 0.031, 0.39)
    c.restore()
    if (style === 'gulf') {
      six(c, -0.159 * s, -0.458, 0.207)
      roundel(c, 0.638 * s, -0.302, 0.058)
    }
  })
}
// Project paint in vehicle space while every panel is latched. Local UVs then
// move with their panels, including both doors and their cut-away roof sections.
export function paintShop(car: T.Group, f: Finish) {
  const mats = [f.paint, f.paint.clone(), f.paint.clone(), f.paint.clone(), f.paint.clone()]
  const labels = ['paint', 'GT • left', 'GT • right', 'GT • Heritage nose', 'GT • bumper']
  car.updateMatrixWorld(true)
  car.traverse((o) => {
    if (!(o instanceof T.Mesh) || o.material !== f.paint) return
    const g = o.geometry as T.BufferGeometry,
      p = g.getAttribute('position')
    const uv = new T.Float32BufferAttribute(new Float32Array(p.count * 2), 2)
    const pt = V(0, 0, 0)
    const isSide = ['GT flank', 'Rocker'].includes(o.name)
    const isNose = [
      'Front apron',
      'Fascia',
      'Bumper',
      'Inboard fairing',
      'Outboard fairing',
      'Fender foot',
      'Grille return',
      'Brake duct lip',
      'Brake duct wall',
      'Duct edge',
    ].includes(o.name)
    let index = isNose ? 3 : 0
    for (let i = 0; i < p.count; i++) {
      pt.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)
      if (isSide) {
        index = pt.z > 0 ? 1 : 2
        uv.setXY(i, 0.5 + (pt.x * Math.sign(pt.z) * 1200) / 2560, (pt.y * 1200) / 1280)
      } else uv.setXY(i, 0.5 + pt.z / 2.24, 0.5 + pt.x / 4.8)
    }
    g.setAttribute('uv', uv)
    o.material = mats[index]
  })
  let current: T.Texture[] = []
  return function setPaint(hex: number, metal: number, style: Style) {
    const base = style === 'gulf' ? BLUE : '#' + new T.Color(hex).getHexString()
    const tint = hex === 0xf0f0e9 || hex === 0xf6ad06 || hex === 0xb4b6b8 ? '#132c61' : WHITE
    current.forEach((m) => m.dispose())
    current =
      style === 'plain'
        ? []
        : [
            longitudinal(style, base, tint),
            sideMap(1, style, base, tint),
            sideMap(-1, style, base, tint),
          ]
    mats.forEach((m, i) => {
      const accent = style === 'gulf' && i > 2
      m.name =
        (style === 'gulf' ? 'Gulf 6 • ' : style === 'stripes' ? 'Twin stripes • ' : '') + labels[i]
      m.color.set(style === 'plain' ? hex : accent ? ORANGE : 0xffffff)
      m.metalness = style === 'gulf' ? 0.165 : metal
      m.map = accent ? null : (current[i > 2 ? 0 : i] ?? null)
      m.needsUpdate = true
    })
  }
}
