import * as T from 'three'
import type { Style } from './car'
import { windshield, roof } from './canopy'
import { patch, V, mix, PI, sweep, mat, type Finish } from './geometry'
import { sideGraphic, upperGraphic, stripGraphic } from './graphics'

const SIDE = new Set([
  'Quarter panel',
  'Door skin',
  'Overfender',
  'Door surround',
  'Lower sill',
  'Sill moulding',
  'Blitz rocker',
  'Bumper skin',
  'Rear bumper',
  'Taillight panel',
  'Front wing',
  'Tail corner',
])
const panel = (name: string, z: number) => {
  if (SIDE.has(name)) return z >= 0 ? 'Left' : 'Right'
  if (name === 'DSM roof') return 'Roof'
  if (name.startsWith('Hood')) return 'Hood'
  return ''
}

export function installLivery(car: T.Group, f: Finish) {
  const kit = createBrianKit(car, f)
  const layers = new Map<string, T.MeshPhysicalMaterial>()
  const texture = new Map<string, T.Texture>()
  const strip = new T.Group()
  strip.name = 'Sun strip'
  const vinyl = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.39, side: T.DoubleSide })
  vinyl.name = 'Screen print'
  patch(strip, 'Windscreen strip', vinyl, 72, 6, (u, v) =>
    windshield(1.89 * (u - 0.5), 0.809 + 0.124 * v).add(V(-0.005, 0.004, 0)),
  )
  car.add(strip)
  car.updateMatrixWorld(true)
  const p = V(0, 0, 0)
  // Project in body coordinates, then retain the UVs when the panels open.
  car.traverse((o) => {
    if (!(o instanceof T.Mesh) || o.material !== f.paint) return
    const positions = o.geometry.getAttribute('position')
    const uv = o.geometry.getAttribute('uv')
    if (!uv) return
    new T.Box3().setFromBufferAttribute(positions).getCenter(p).applyMatrix4(o.matrixWorld)
    const key = panel(o.name, p.z)
    if (!key) return
    if (!layers.has(key)) layers.set(key, f.paint.clone())
    o.material = layers.get(key)!
    for (let i = 0; i < positions.count; i++) {
      p.fromBufferAttribute(positions, i).applyMatrix4(o.matrixWorld)
      if (key === 'Left' || key === 'Right')
        uv.setXY(i, 0.5 + ((key === 'Left' ? 1 : -1) * p.x) / 5.12, p.y / 1.28)
      else uv.setXY(i, 0.5 + p.z / 1.536, 1 - ((key === 'Roof' ? 1.111 : -0.712) - p.x) / 1.536)
    }
  })

  function apply(rgb: number, metal: number, style: Style) {
    const stock = style === 'plain',
      brian = style === 'brian'
    const name = stock ? 'GS-T' : brian ? 'Brian' : 'Ralliart'
    const base = stock ? rgb : brian ? 0x93ef14 : 0xf6f6f4
    const paint = f.paint
    paint.color.setHex(base)
    paint.name = name + ' • body'
    paint.metalness = stock ? metal : brian ? 0.25 : 0.136
    paint.roughness = stock ? 0.216 : brian ? 0.231 : 0.284
    paint.clearcoat = stock ? 0.523 : brian ? 0.487 : 0.38
    // Subtle pearl tint in the metallic blue finish.
    paint.iridescence = stock && rgb === 0x13569e ? 0.105 : 0
    paint.iridescenceIOR = 1.34
    paint.iridescenceThicknessRange = [295, 375]
    paint.needsUpdate = true
    kit(brian)
    strip.visible = !stock
    if (!stock && !texture.has(name)) texture.set(name, stripGraphic(brian))
    vinyl.map = stock ? null : texture.get(name)!
    vinyl.needsUpdate = true
    for (const [key, m] of layers) {
      const id = name + ' • ' + key
      const side = key === 'Left' || key === 'Right'
      const vinylPaint = !stock
      if (vinylPaint && !texture.has(id))
        texture.set(
          id,
          side ? sideGraphic(brian, key === 'Left' ? 1 : -1) : upperGraphic(key === 'Roof', brian),
        )
      m.copy(paint)
      m.name = id
      m.map = vinylPaint ? texture.get(id)! : null
      m.color.setHex(vinylPaint ? 0xffffff : base)
      if (vinylPaint && !side) {
        m.roughness = brian ? 0.224 : 0.28
        m.clearcoat = brian ? 0.55 : 0.29
        m.metalness = brian ? 0.328 : 0.12
      }
      m.needsUpdate = true
    }
  }
  return { apply }
}

function createBrianKit(car: T.Group, f: Finish) {
  const kit = new T.Group()
  kit.name = 'Brian • roof duct'
  car.add(kit)
  // The ramp starts above the windshield and merges with the arched roof.
  const point = (u: number, v: number) => {
    const x = mix(0.034 + 0.033 * u * u, 0.544 - 0.102 * u * u, v)
    const p = roof(x, u * (0.353 - 0.117 * v))
    p.y += 0.002 + 0.073 * (1 - v) ** 1.47 * (1 - 0.34 * u ** 4)
    return p
  }
  patch(kit, 'Air scoop', f.paint, 58, 41, (u, v) => point(2 * u - 1, v))
  for (const sign of [-1, 1]) {
    patch(kit, 'Intake wall', f.paint, 44, 10, (u, v) => {
      const p = point(sign, u)
      p.y -= v * (0.003 + 0.051 * (1 - u) ** 1.45)
      p.z += sign * v * 0.026
      return p
    })
    sweep(kit, 'Scoop seal', f.dark, 0.002, (t) =>
      point(sign, t).add(V(0, -0.002 - 0.048 * (1 - t) ** 1.45, sign * 0.025)),
    )
  }
  const duct = mat(0x080a0e, 0.095, 0.85)
  duct.name = 'Brian • intake mesh'
  patch(kit, 'Roof duct mouth', duct, 64, 12, (u, v) => {
    const a = 2 * u - 1
    const p = point(a, 0)
    p.y -= v * (0.077 - 0.023 * a ** 4)
    p.x += 0.002 * Math.sin(PI * v)
    return p
  })
  sweep(kit, 'Duct rim', f.paint, 0.006, (u) => point(2 * u - 1, 0))
  for (const sign of [-1, 1]) {
    sweep(kit, 'Roof pod rail', f.paint, 0.009, (t) => point(sign, 0).add(V(0, -0.052 * t, 0)))
  }
  return (on: boolean) => {
    kit.visible = on
  }
}
