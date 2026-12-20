import * as T from 'three'
import { wordmark } from './brand'
import { V, tex, mat, sweep, mix, patch, PI, clamp, type Finish } from './geometry'
import { top, deck } from './profile'
import type { Style } from './car'

const number = (style: Style) =>
  tex(1152, 816, (c) => {
    const ink = style === 'noir' ? '#ffcf94' : style === 'gulf' ? '#071c3c' : '#0c1019'
    const id = { plain: '05', gulf: '36', noir: '75' }[style]
    if (style === 'gulf') {
      c.fillStyle = '#fff7e7'
      c.beginPath()
      c.roundRect(107, 21, 938, 766, 333)
      c.fill()
      c.strokeStyle = ink
      c.lineWidth = 10
      c.stroke()
    }
    if (style === 'noir') {
      c.lineWidth = 4
      c.strokeStyle = ink
      c.beginPath()
      c.roundRect(87, 41, 978, 726, 108)
      c.stroke()
    }
    if (style !== 'gulf') {
      c.lineWidth = 38
      c.strokeStyle = ink
      for (const x of [-1, 1])
        for (const y of [-1, 1]) {
          c.save()
          c.translate(576, 408)
          c.scale(x, y)
          c.beginPath()
          c.moveTo(395, 377)
          c.lineTo(491, 377)
          c.arcTo(542, 377, 542, 326, 51)
          c.lineTo(542, 246)
          c.stroke()
          c.restore()
        }
    }
    c.strokeStyle = ink
    c.fillStyle = ink
    c.lineJoin = 'round'
    c.lineCap = 'square'
    c.lineWidth = 58
    for (let i = 0; i < 2; i++) {
      c.save()
      c.translate(222 + i * 386, 214)
      const n = id[i]
      c.beginPath()
      if (n === '0') {
        c.roundRect(0, 0, 317, 362, 59)
        c.moveTo(90, 253)
        c.lineTo(219, 98)
      } else if (n === '5') {
        c.moveTo(304, 0)
        c.lineTo(0, 0)
        c.lineTo(0, 166)
        c.lineTo(248, 166)
        c.arcTo(317, 166, 317, 238, 69)
        c.lineTo(317, 299)
        c.arcTo(317, 362, 248, 362, 63)
        c.lineTo(47, 362)
        c.arcTo(0, 362, 0, 316, 46)
      } else if (n === '7') {
        c.moveTo(0, 0)
        c.lineTo(317, 0)
        c.lineTo(109, 362)
      } else if (n === '3') {
        c.moveTo(0, 0)
        c.lineTo(228, 0)
        c.bezierCurveTo(341, 0, 341, 172, 247, 172)
        c.lineTo(102, 172)
        c.lineTo(252, 172)
        c.bezierCurveTo(342, 172, 342, 362, 240, 362)
        c.lineTo(0, 362)
      } else {
        c.moveTo(283, 0)
        c.lineTo(81, 0)
        c.arcTo(0, 0, 0, 82, 81)
        c.lineTo(0, 299)
        c.arcTo(0, 362, 64, 362, 63)
        c.lineTo(249, 362)
        c.arcTo(317, 362, 317, 294, 68)
        c.lineTo(317, 230)
        c.arcTo(317, 166, 253, 166, 64)
        c.lineTo(20, 166)
      }
      c.stroke()
      c.restore()
    }
    wordmark(c, 576, style === 'gulf' ? 670 : 687, style === 'gulf' ? 340 : 432, ink)
  })
export function stencil(name: string, map: T.Texture) {
  const m = mat(0xffffff, 0.107, 0.344)
  m.map = map
  m.alphaTest = 0.42
  m.name = name
  return m
}
function caps(g: T.Group, f: Finish) {
  const steel = mat(0x898b94, 0.82, 0.21)
  const pad = (u: number, v: number) => {
    const theta = u * 2 * PI
    const x = -0.532 + 0.198 * Math.sign(Math.cos(theta)) * Math.abs(Math.cos(theta)) ** 0.68 * v
    const z = 0.354 + 0.095 * Math.sign(Math.sin(theta)) * Math.abs(Math.sin(theta)) ** 0.68 * v
    return top(x, z).add(V(0, 0.0025, 0))
  }
  patch(g, 'Refuelling recess', f.carbon, 64, 9, pad)
  sweep(g, 'Fuel surround', f.dark, 0.004, (t) => pad(t, 1), 73)
  for (const x of [-0.622, -0.442]) {
    const z = 0.354
    const ring = (u: number, r: number, d: number) => {
      const pt = top(x + r * Math.cos(PI * 2 * u), z + r * Math.sin(PI * 2 * u))
      pt.y += d
      return pt
    }
    for (const [a, b, d, e, m] of [
      [0.082, 0.07, 0.003, 0.009, steel],
      [0.07, 0.066, 0.009, 0.011, f.chrome],
      [0.066, 0.054, 0.012, 0.005, f.dark],
      [0.054, 0.049, 0.005, 0.009, f.chrome],
      [0.049, 0.0001, 0.009, 0.007, steel],
    ] as const) {
      patch(g, 'Dry coupling', m, 44, 3, (u, v) => ring(u, mix(a, b, v), mix(d, e, v)))
    }
    for (let i = 0; i < 8; i++)
      sweep(g, 'Black bolt', f.dark, 0.003, (t) => ring(i / 8, 0.074, 0.009 + t * 0.001), 5)
  }
}
export function createGraphics(
  panel: T.Group,
  rear: T.Group,
  nose: T.Group,
  door: T.Group,
  f: Finish,
) {
  const fillets: T.Mesh[] = []
  const numbers = { plain: number('plain'), gulf: number('gulf'), noir: number('noir') }
  const raceNumber = stencil('Entry number', numbers.plain)
  patch(panel, 'Entry', raceNumber, 54, 36, (u, v) =>
    top(mix(-0.255, 0.249, v), mix(0.085, 0.759, u)).add(V(0, 0.0018, 0)),
  )
  caps(panel, f)
  const edge = mat(0x0b1a2e, 0.332, 0.331)

  const center = (x: number) => 0.028 + 0.165 * clamp((x - 0.693) / 0.945) ** 2.78
  for (const [owner, a, b] of [
    [nose, -1.805, -1.401],
    [panel, -1.401, 0.27],
    [rear, 0.27, 1.638],
  ] as const) {
    const stripe = (x: number, z: number) => V(x, deck(x, z) + 0.002, z)
    patch(owner, 'Centre blade', f.accent, 18, 82, (u, v) => {
      const x = mix(a, b, v)
      return stripe(x, center(x) * (2 * u - 1))
    })
    for (const s of [-1, 1]) {
      const pipe = (u: number, v: number) => {
        const x = mix(a, b, u)
        return stripe(x, (center(x) + 0.007 + 0.0045 * v) * s)
      }
      const strip = patch(owner, 'Coachline', edge, 78, 3, pipe)
      strip.userData.dynamic = true
      fillets.push(strip)
    }
  }
  const ribbon = (x: number, s: number) =>
    top(x, s * (0.646 + 0.045 * Math.sin((x + 0.828) * 2))).add(V(0, 0.0025, 0))
  for (const s of [-1, 1]) {
    const decal = patch(s === 1 ? panel : door, 'Endurance ribbon', f.accent, 46, 5, (u, v) => {
      const x = mix(-1.124, 0.007, u)
      const p = ribbon(x, s)
      const z = p.z + s * 0.033 * Math.sin((v * PI) / 2) * Math.sin(PI * u) ** 0.72
      return top(x, z).add(V(0, 0.0027, 0))
    })
    decal.userData.dynamic = true
    fillets.push(decal)
  }
  return (style: Style, rgb: number) => {
    for (const mesh of fillets) mesh.visible = style !== 'plain'
    const dark = style === 'plain' && new T.Color(rgb).g < 0.18
    edge.color.setHex(style === 'gulf' ? 0x102338 : 0xd49761)
    raceNumber.map = numbers[style]
    raceNumber.color.setHex(0xffffff)
    if (dark) raceNumber.map = numbers.noir
    raceNumber.needsUpdate = true
  }
}
