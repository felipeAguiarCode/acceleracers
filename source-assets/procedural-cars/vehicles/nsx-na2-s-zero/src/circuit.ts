import * as T from 'three'
import { skin } from './body'
import { roof, windshield } from './canopy'
import { panel } from './front'
import { mat, mix, patch, tex, V } from './geometry'

// A removable, non-factory race kit. Its decals follow the same parametric
// panels as the paint, so the number on each door travels with its hinge.
export function installCircuitKit(car: T.Group) {
  const panels: T.Object3D[] = []
  const stripe = mat(0x151921, 0.38, 0.25)
  const accent = mat(0xff5906, 0.19, 0.29)
  stripe.name = 'Circuit • graphite'
  accent.name = 'Circuit • Imola'
  const sheet = mat(0xffffff, 0.17, 0.38)
  sheet.name = 'Circuit • number 97'
  sheet.alphaTest = 0.48
  sheet.map = tex(1024, 1024, (c) => {
    c.beginPath()
    c.arc(512, 512, 503, 0, Math.PI * 2)
    c.fillStyle = '#131820'
    c.fill()
    c.lineWidth = 8
    c.strokeStyle = '#fff'
    c.stroke()
    c.beginPath()
    c.arc(512, 512, 470, 0, Math.PI * 2)
    c.lineWidth = 7
    c.strokeStyle = '#ff7921'
    c.stroke()
    c.textAlign = 'center'
    c.fillStyle = '#ffffff'
    c.font = 'italic 900 570px Arial'
    c.fillText('97', 476, 692, 738)
    c.font = 'bold 74px Arial'
    c.fillText('H O N D A', 512, 272)
    c.fillStyle = '#ff7921'
    c.fillRect(339, 757, 346, 18)
    c.font = 'italic bold 62px Arial'
    c.fillText('S • ZERO', 507, 865)
  })
  const banner = mat(0xffffff, 0.14, 0.37)
  banner.name = 'Circuit • sunstrip'
  banner.map = tex(2048, 160, (c) => {
    c.fillStyle = '#11141a'
    c.fillRect(0, 0, 2048, 160)
    c.fillStyle = '#ff620a'
    c.fillRect(0, 147, 2048, 13)
    c.fillStyle = '#fff'
    c.font = '900 144px Georgia,serif'
    c.textAlign = 'center'
    c.save()
    c.scale(1.4, 1)
    c.fillText('HONDA', 1024 / 1.4, 123)
    c.restore()
  })
  panels.push(
    patch(car, 'Sunstrip', banner, 48, 6, (u, v) => {
      const p = windshield(mix(-0.94, 0.94, u), mix(0.818, 0.952, v))
      return p.add(V(-0.002, 0.002, 0))
    }),
  )
  for (const [z0, z1, m] of [
    [-0.33, -0.306, accent],
    [-0.284, -0.11, stripe],
    [-0.089, -0.075, accent],
  ] as const) {
    panels.push(
      patch(car, 'Hood stripe', m, 8, 38, (u, v) => {
        const z = mix(z0, z1, u)
        const x = mix(-1.967 + 0.076 * (z / 0.725) ** 2, windshield(z / 0.758, 0).x, v)
        return panel(x, z).add(V(0, 0.0021, 0))
      }),
    )
    panels.push(
      patch(car, 'Roof stripe', m, 8, 32, (u, v) =>
        roof(mix(-0.046, 0.45, v), mix(z0, z1, u) / 0.578).add(V(0, 0.0018, 0)),
      ),
    )
  }
  for (const s of [-1, 1]) {
    const door = car.getObjectByName(s === 1 ? 'Door_L' : 'Door_R')!.children[0]
    panels.push(
      patch(
        door,
        'Door roundel',
        sheet,
        28,
        42,
        (u, v) => skin(-0.342 + 0.411 * s * (u - 0.5), 0.301 + 0.411 * v, s, 0.002),
        false,
      ),
    )
    for (const [base, h, m] of [
      [0.159, 0.029, stripe],
      [0.194, 0.009, accent],
    ] as const) {
      panels.push(
        patch(
          car,
          'Sill stripe',
          m,
          60,
          5,
          (u, v) => skin(mix(-0.934, 0.916, u), base + h * v, s, 0.0019),
          s < 0,
        ),
      )
    }
  }
  for (const m of [accent, stripe, banner, sheet]) {
    m.polygonOffset = true
    m.polygonOffsetFactor = -2
    m.polygonOffsetUnits = -2
  }
  function setLivery(on: boolean) {
    for (const obj of panels) obj.visible = on
  }
  setLivery(false)
  return setLivery
}
