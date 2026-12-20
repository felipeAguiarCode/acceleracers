import { installLivery } from './livery'
export type Style = 'plain' | 'brian' | 'ralliart'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createBody, buildSkirts } from './body'
import { createCanopy } from './canopy'
import { createAudioDeck } from './audioDeck'
import { createTail } from './tail'
import { createWing } from './wing'
import { createEngine } from './engine'
import { createWheels } from './wheels'
import { createNose } from './front'
import { createBumper } from './bumper'
import { createCabin } from './cabin'

import { createFinish } from './geometry'

export function buildEclipse() {
  const car = new T.Group(),
    body = new T.Group()
  car.name = 'Mitsubishi Eclipse • GS-T 1995'
  body.name = 'Body'
  car.add(body)
  const f = createFinish()
  createBody(body, f)
  const setEngineStyle = createEngine(body, f)
  const setSkirts = buildSkirts(car, f)
  const cabin = createCabin(body, f)
  const { openDoors, setWindows, openTrunk, lid } = createCanopy(body, car, f, () => {})
  const openHood = createNose(body, car, f, () => {})
  const bumper = createBumper(body, f)
  const tail = createTail(body, f)
  const wing = new T.Group()
  wing.name = 'Rear spoiler'
  wing.userData.dynamic = true
  lid.add(wing)
  const { highStop, setWingStyle } = createWing(wing, f)
  const setWing = (visible: boolean) => {
    wing.visible = visible
  }
  const setCargo = createAudioDeck(body, f)
  const pins = car.getObjectByName('Bonnet pins')
  if (pins) pins.userData.dynamic = true

  const livery = installLivery(car, f)
  reduceBatches(body)
  reduceBatches(lid)
  for (const name of ['Hood skin', 'Left door', 'Right door']) {
    const group = car.getObjectByName(name)
    if (group instanceof T.Group) reduceBatches(group)
  }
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
    bumper.lights(low, high, fog)
    tail.lights(brake, low || high || fog)
    highStop(brake)
  }
  function steer(amount: number) {
    wheels.steer(amount)
    cabin.steer(amount)
  }
  function setPaint(rgb: number, metal: number, style: Style) {
    livery.apply(rgb, metal, style)
    setWingStyle(style)
    bumper.setStyle(style)
    tail.setStyle(style)
    setCargo(style)
    setEngineStyle(style)
    setSkirts(style !== 'plain')
    if (pins) pins.visible = style !== 'plain'
    cabin.setStyle(style, rgb)
    wheels.setStyle(style)
  }
  lights(false)

  openHood(0)
  openTrunk(0)
  setPaint(0xd41620, 0.274, 'plain')
  return {
    car,
    body,
    wheels,
    finish: f,
    lights,

    setWing,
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
