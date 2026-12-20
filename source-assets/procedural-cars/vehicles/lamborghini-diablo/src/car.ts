import { installLivery } from './livery'
export type Style = 'plain' | 'jota' | 'corsa'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createBody } from './body'
import { createCanopy } from './canopy'
import { createCovers } from './covers'
import { createEngine } from './engine'
import { createWheels } from './wheels'
import { createNose } from './nose'
import { createTail } from './tail'
import { createCabin } from './cabin'
import { createLuggage } from './luggage'
import { createFinish } from './geometry'

export function buildDiablo() {
  const car = new T.Group(),
    body = new T.Group()
  car.name = 'Lamborghini Diablo • 5.7'
  body.name = 'Body'
  car.add(body)
  const f = createFinish()
  createBody(body, f)
  createEngine(body, f)
  const cabin = createCabin(body, f)
  const { openDoors, setWindows } = createCanopy(body, car, f)
  const { openHood, openTrunk, deckPanel, trunkPanel, setThirdBrake } = createCovers(body, car, f)
  const { frontLights, openLamps } = createNose(body, car, f, trunkPanel)
  const { tailLights } = createTail(body, f)
  createLuggage(body, f)
  const applyLivery = installLivery(car, f)
  for (const name of ['Popup_L', 'Popup_R']) reduceBatches(car.getObjectByName(name) as T.Group)
  reduceBatches(body)
  reduceBatches(deckPanel)
  reduceBatches(trunkPanel)
  for (const name of ['Left door', 'Right door'])
    reduceBatches(car.getObjectByName(name) as T.Group)
  const wheels = createWheels(car)
  car.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const material = o.material as T.Material
    if (!material.name) material.name = o.name || 'Trim'
    // Collapsed ends of parametric strips can have coincident vertices.
    const a = o.geometry.getAttribute('normal')
    const n = new T.Vector3()
    for (let i = 0; i < a.count; i++) {
      n.fromBufferAttribute(a, i)
      if (n.lengthSq() < 1e-9) {
        if (i > 0) n.fromBufferAttribute(a, i - 1)
        if (n.lengthSq() < 1e-9) n.set(0, 1, 0)
        n.normalize()
        a.setXYZ(i, n.x, n.y, n.z)
      }
    }
  })
  function lights(low: boolean, brake = false, high = false, fog = false) {
    frontLights(low, high, fog)
    setThirdBrake(brake)
    tailLights(brake, low || high || fog)
  }
  function steer(amount: number) {
    wheels.steer(amount)
    cabin.steer(amount)
  }
  function setPaint(rgb: number, metal: number, style: Style) {
    const accent = style === 'jota' ? 0xc5a7ff : style === 'corsa' ? 0xff6415 : rgb
    applyLivery(rgb, metal, style)
    cabin.setStyle(style, rgb)
    wheels.calipers.color.setHex(style === 'corsa' ? 0xff7c17 : 0x222329)
    wheels.setGold(false)
    wheels.setAccent(accent)
  }
  lights(false)

  openHood(0)
  openTrunk(0)
  setPaint(0xe10a11, 0.17, 'plain')
  return {
    car,
    body,
    wheels,
    finish: f,
    lights,

    openLamps,
    openHood,
    openDoors,

    openTrunk,
    setWindows,
    setPaint,
    steer,
    setSportWheels: wheels.setSport,
    setDisplay: cabin.setDisplay,
  }
}
// Merge fixed parts only. Wheel pivots, lenses, sprites and glass retain their transforms.
function reduceBatches(body: T.Group) {
  const groups = new Map<T.Material, T.Mesh[]>()
  body.updateWorldMatrix(true, true)
  const inverse = body.matrixWorld.clone().invert()
  body.traverse((o) => {
    if (
      !(o instanceof T.Mesh) ||
      o.material.transparent ||
      o.children.length ||
      o.name === 'Tachometer_needle'
    )
      return
    for (let node: T.Object3D | null = o; node; node = node.parent) {
      if (node.userData.dynamic) return
    }
    const current = groups.get(o.material) ?? []
    current.push(o)
    groups.set(o.material, current)
  })
  for (const [material, items] of groups) {
    if (items.length < 2) continue
    const parts = items.map((o) => {
      const g = o.geometry.clone() as T.BufferGeometry
      if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
      if (!g.attributes.uv)
        g.setAttribute(
          'uv',
          new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2),
        )
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld))
      return g
    })
    const merged = mergeGeometries(parts)
    if (merged) {
      const obj = new T.Mesh(merged, material)
      obj.name = material.name || items[0].name
      body.add(obj)
      items.forEach((o) => {
        o.removeFromParent()
        o.geometry.dispose()
      })
    }
    parts.forEach((g) => g.dispose())
  }
  const empty: T.Group[] = []
  body.traverse((o) => {
    if (o instanceof T.Group && !o.children.length) empty.push(o)
  })
  empty.forEach((o) => o.removeFromParent())
}
