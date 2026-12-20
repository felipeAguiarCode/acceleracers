import * as T from 'three'
import type { Style } from './car'
import { windshield } from './canopy'
import { patch, V, type Finish } from './geometry'
import { setupRallyKit } from './rallyKit'
import { sideGraphic, upperGraphic, stripGraphic } from './graphics'

const SIDE = new Set([
  'Quarter panel',
  'Door skin',
  'Overfender',
  'Door surround',
  'Lower sill',
  'Sill moulding',
  'Waistline',
  'Bumper skin',
  'Rear bumper',
  'Taillight panel',
  'Front wing',
  'Tail corner',
])
const panel = (name: string, z: number) => {
  if (SIDE.has(name)) return z >= 0 ? 'Left' : 'Right'
  if (name === 'Sedan roof') return 'Roof'
  if (name.startsWith('Hood')) return 'Hood'
  return ''
}

export function installLivery(car: T.Group, f: Finish) {
  const kit = setupRallyKit(car, f)
  const layers = new Map<string, T.MeshPhysicalMaterial>()
  const texture = new Map<string, T.Texture>()
  const strip = new T.Group()
  strip.name = 'Sun strip'
  const vinyl = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.39, side: T.DoubleSide })
  vinyl.name = 'Screen print'
  patch(strip, 'Windscreen strip', vinyl, 72, 6, (u, v) =>
    windshield(1.89 * (u - 0.5), 0.787 + 0.145 * v).add(V(-0.005, 0.004, 0)),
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
      han = style === 'han'
    const name = stock ? 'GDB' : han ? 'Han' : 'Rally'
    const base = stock ? rgb : han ? 0xff5b07 : 0x0345c9
    const paint = f.paint
    paint.color.setHex(base)
    paint.name = name + ' • body'
    paint.metalness = stock ? metal : han ? 0.25 : 0.136
    paint.roughness = stock ? 0.216 : han ? 0.231 : 0.284
    paint.clearcoat = stock ? 0.523 : han ? 0.487 : 0.38
    // Subtle pearl tint in the standard World Rally Blue finish.
    paint.iridescence = stock && rgb === 0x064cd1 ? 0.105 : 0
    paint.iridescenceIOR = 1.34
    paint.iridescenceThicknessRange = [295, 375]
    paint.needsUpdate = true
    kit(style === 'rally')
    strip.visible = !stock && !han
    if (!stock && !texture.has(name)) texture.set(name, stripGraphic(han))
    vinyl.map = stock ? null : texture.get(name)!
    vinyl.needsUpdate = true
    for (const [key, m] of layers) {
      const id = name + ' • ' + key
      const side = key === 'Left' || key === 'Right'
      const vinylPaint = !stock
      if (vinylPaint && !texture.has(id))
        texture.set(
          id,
          side ? sideGraphic(han, key === 'Left' ? 1 : -1) : upperGraphic(key === 'Roof', han),
        )
      m.copy(paint)
      m.name = id
      m.map = vinylPaint ? texture.get(id)! : null
      m.color.setHex(vinylPaint ? 0xffffff : base)
      if (vinylPaint && !side) {
        m.roughness = han ? 0.224 : 0.28
        m.clearcoat = han ? 0.55 : 0.29
        m.metalness = han ? 0.328 : 0.12
      }
      m.needsUpdate = true
    }
  }
  return { apply }
}
