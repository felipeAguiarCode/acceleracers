import * as T from 'three'
import type { Style } from './car'
import { windshield } from './canopy'
import { patch, V, type Finish } from './geometry'
import { sideGraphic, upperGraphic, stripGraphic } from './graphics'

const SIDE = new Set([
  'FD body shell',
  'Sill',
  'Fortune rocker',
  'Door return',
  'Fuel filler lid',
  'Fortune fender',
  'Fortune nacelle',
  'Fortune bumper',
  'Rounded intake surround',
  'Rear bumper and tail',
  'Quarter lip',
  'Radiused inlet',
  'Rolled lip',
  'Lower rim',
])
function panel(name: string, z: number) {
  if (SIDE.has(name)) return z >= 0 ? 'Left' : 'Right'
  if (name === 'Fortune roof') return 'Roof'
  if (['Quarter panel', 'Sail rail', 'Rear header', 'Rear glass gutter'].includes(name))
    return 'Sail'
  if (name === 'Fortune hood') return 'Hood'
  if (['Hem flange', 'Hood edge', 'Reinforcement', 'Inner pressing', 'Brace'].includes(name))
    return 'Liner'
  return ''
}
export function installLivery(car: T.Group, f: Finish) {
  const layers = new Map<string, T.MeshPhysicalMaterial>()
  const texture = new Map<string, T.Texture>()
  const strip = new T.Group()
  strip.name = 'Sun strip'
  const vinyl = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.39, side: T.DoubleSide })
  vinyl.name = 'Screen print'
  patch(strip, 'Windscreen strip', vinyl, 72, 6, (u, v) =>
    windshield(1.89 * (u - 0.5), 0.798 + 0.139 * v).add(V(-0.005, 0.004, 0)),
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
      else uv.setXY(i, 0.5 + p.z / 1.536, 1 - ((key === 'Roof' ? 1.175 : -0.533) - p.x) / 1.536)
    }
  })

  function apply(rgb: number, metal: number, style: Style) {
    const stock = style === 'plain',
      han = style === 'han'
    const name = stock ? 'Fortune' : han ? 'Han' : 'Renown'
    const base = stock ? rgb : han ? 0xff5e08 : 0xff571b
    const paint = f.paint
    paint.color.setHex(base)
    paint.name = name + ' • body'
    paint.metalness = stock ? metal : han ? 0.29 : 0.18
    paint.roughness = stock ? 0.219 : han ? 0.225 : 0.267
    paint.clearcoat = stock ? 0.535 : han ? 0.573 : 0.38
    paint.iridescence = stock && rgb === 0xe5e4e0 ? 0.088 : 0
    paint.iridescenceIOR = 1.37
    paint.iridescenceThicknessRange = [210, 277]
    paint.needsUpdate = true
    f.lower.color.setHex(0x0c0e11)
    f.lower.metalness = 0.298
    f.lower.clearcoat = 0.35
    f.lower.roughness = 0.31
    strip.visible = style === 'renown'
    if (strip.visible && !vinyl.map) {
      vinyl.map = stripGraphic()
      vinyl.needsUpdate = true
    }
    for (const [key, m] of layers) {
      const id = name + ' • ' + key
      const side = key === 'Left' || key === 'Right'
      const race = style === 'renown'
      const mapped = !stock && (side || key === 'Hood' || (key === 'Roof' && race))
      const black = (han && !side) || key === 'Sail'
      if (mapped && !texture.has(id))
        texture.set(
          id,
          side ? sideGraphic(han, key === 'Left' ? 1 : -1) : upperGraphic(han, key === 'Roof'),
        )
      m.copy(paint)
      m.name = id
      m.map = mapped ? texture.get(id)! : null
      m.color.setHex(mapped ? 0xffffff : black ? 0x101114 : base)
      if (!side && (black || mapped)) {
        m.roughness = race ? 0.305 : 0.239
        m.clearcoat = race ? 0.133 : 0.36
        m.metalness = race ? 0.095 : 0.29
      }
      m.needsUpdate = true
    }
  }
  return { apply }
}
