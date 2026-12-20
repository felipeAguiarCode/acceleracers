import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { V, PI, mat, haloTexture, add } from './geometry'

const SIDES = [-1, 1]
const BAR_X = 0.084
const AXIS_Y = 1.183
const PULSE_HZ = 1.47

// A shallow, octagonal lightbar shell. The four bevels line up with the
// corner reflectors, so a bank remains visible from oblique angles.
function shell(dx: number, dz: number, cut: number, h: number) {
  const shape = new T.Shape()
  shape.moveTo(-dx, -dz + cut)
  shape.lineTo(-dx, dz - cut)
  shape.lineTo(-dx + cut, dz)
  shape.lineTo(dx - cut, dz)
  shape.lineTo(dx, dz - cut)
  shape.lineTo(dx, -dz + cut)
  shape.lineTo(dx - cut, -dz)
  shape.lineTo(-dx + cut, -dz)
  shape.closePath()
  const bevel = Math.min(0.002, h * 0.24)
  return new T.ExtrudeGeometry(shape, {
    depth: h - 2 * bevel,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
  })
    .rotateX(-PI / 2)
    .translate(0, -h / 2 + bevel, 0)
}

export function createBeacons(car: T.Group) {
  const unit = new T.Group()
  unit.name = 'Polizia • roof equipment'
  unit.userData.dynamic = true
  unit.position.set(BAR_X, AXIS_Y, 0)
  unit.visible = false
  car.add(unit)
  const batches = new Map<T.Material, T.BufferGeometry[]>()
  function part(m: T.Material, g: T.BufferGeometry, x: number, y: number, z: number) {
    const list = batches.get(m) ?? []
    const geo = g.index ? g.toNonIndexed() : g
    if (geo !== g) g.dispose()
    list.push(geo.translate(x, y, z))
    batches.set(m, list)
  }
  function finish(name: string, color: number, metal: number, rough: number) {
    const m = mat(color, metal, rough)
    m.name = 'Polizia • ' + name
    return m
  }
  const base = finish('die-cast frame', 0x1b2027, 0.57, 0.32)
  const seal = finish('weather seals', 0x080a0d, 0.073, 0.59)
  const satin = finish('aluminium bezels', 0x737d8a, 0.77, 0.23)
  const mirror = finish('LED reflectors', 0xd6e4ff, 0.87, 0.21)
  const cover = finish('blue polycarbonate', 0x042880, 0.19, 0.133)
  cover.transparent = true
  cover.opacity = 0.315
  cover.side = T.FrontSide
  cover.depthWrite = false
  const top = finish('indigo cap', 0x13284c, 0.34, 0.213)

  for (const s of SIDES) {
    const z = 0.243 * s
    part(seal, new T.BoxGeometry(0.128, 0.011, 0.061).rotateX(s * 0.04), 0, -0.051, z)
    part(base, new T.BoxGeometry(0.092, 0.019, 0.041), 0, -0.04, z)
    part(satin, new T.BoxGeometry(0.113, 0.004, 0.047), 0, -0.034, z)
    for (const d of SIDES) {
      part(satin, new T.CylinderGeometry(0.0056, 0.0056, 0.0021, 8), 0.069 * d, 0.037, z)
      part(seal, new T.CylinderGeometry(0.0026, 0.0026, 0.0023, 6), 0.069 * d, 0.037, z)
    }
  }
  part(base, shell(0.103, 0.329, 0.053, 0.011), 0, -0.03, 0)
  part(seal, shell(0.101, 0.327, 0.053, 0.003), 0, -0.0234, 0)
  part(cover, shell(0.102, 0.328, 0.053, 0.048), 0, 0.0006, 0)
  part(base, shell(0.102, 0.329, 0.053, 0.006), 0, 0.027, 0)
  part(top, shell(0.098, 0.324, 0.052, 0.006), 0, 0.033, 0)
  part(base, shell(0.066, 0.302, 0.039, 0.039), 0, 0, 0)
  // Centre grille and finned heat sink.
  for (const s of SIDES) {
    part(seal, new T.BoxGeometry(0.036, 0.042, 0.087), s * 0.084, 0, 0)
    for (let j = -2; j <= 2; j++) {
      part(satin, new T.BoxGeometry(0.004, 0.002, 0.077), s * 0.101, j * 0.007, 0)
    }
  }
  for (let j = -2; j <= 2; j++) {
    part(base, new T.BoxGeometry(0.004, 0.0019, 0.354), j * 0.016, 0.0364, 0)
  }

  const glow = haloTexture()
  function createBank(side: number) {
    const id = side > 0 ? 'L' : 'R'
    const core = finish('LED ' + id, 0xb8d9ff, 0.29, 0.28)
    const lens = finish('optics ' + id, 0x0a42ae, 0.32, 0.167)
    core.toneMapped = false
    lens.toneMapped = false
    core.emissive.setHex(0x74cfff)
    lens.emissive.setHex(0x003bff)
    const bloom = new T.SpriteMaterial({
      map: glow,
      color: 0x0064ff,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
    bloom.name = 'Polizia • blue spill ' + id
    const flare = bloom.clone()
    flare.name = 'Polizia • blue flare ' + id
    flare.color.setHex(0x479dff)
    const sprites: T.Sprite[] = []
    function halo(m: T.SpriteMaterial, x: number, z: number, w: number, h: number) {
      const sprite = new T.Sprite(m)
      sprite.name = m.name
      sprite.position.set(x, 0, z)
      sprite.scale.set(w, h, 1)
      sprite.renderOrder = 8
      unit.add(sprite)
      sprites.push(sprite)
    }
    // Each cartridge faces outward along its own local X axis.
    function pod(x: number, z: number, nx: number, nz: number, width: number, count: number) {
      const yaw = Math.atan2(-nz, nx)
      function insert(m: T.Material, g: T.BufferGeometry, depth: number, offset = 0) {
        part(m, g.rotateY(yaw), x + nx * depth - nz * offset, 0, z + nz * depth + nx * offset)
      }
      insert(base, new T.BoxGeometry(0.016, 0.044, width), -0.011)
      insert(satin, new T.BoxGeometry(0.004, 0.037, width - 0.004), -0.003)
      insert(lens, new T.BoxGeometry(0.003, 0.031, width - 0.008), 0)
      for (let i = 0; i < count; i++) {
        const v = ((i + 0.5) / count - 0.5) * (width - 0.009)
        insert(mirror, new T.CylinderGeometry(0.0067, 0.0104, 0.0042, 8).rotateZ(PI / 2), 0.003, v)
        insert(core, new T.BoxGeometry(0.002, 0.011, 0.009), 0.005, v)
      }
    }
    for (const x of SIDES) {
      for (const z of [0.083, 0.159, 0.235]) pod(x * 0.094, z * side, x, 0, 0.073, 4)
      pod(0.0705 * x, 0.2965 * side, x * Math.SQRT1_2, side * Math.SQRT1_2, 0.071, 4)
      halo(bloom, x * 0.126, 0.124 * side, 0.566, 0.362)
      halo(bloom, x * 0.118, 0.242 * side, 0.381, 0.337)
      halo(flare, x * 0.116, 0.213 * side, 0.581, 0.092)
      halo(flare, x * 0.085, 0.31 * side, 0.229, 0.156)
    }
    pod(0, 0.32 * side, 0, side, 0.09, 5)
    halo(bloom, 0, side * 0.355, 0.407, 0.359)
    halo(flare, 0, side * 0.344, 0.267, 0.09)
    return (pulse: number) => {
      lens.emissiveIntensity = 3.02 * pulse
      core.emissiveIntensity = 6.35 * pulse
      bloom.opacity = 0.904 * pulse
      flare.opacity = 0.59 * pulse
      for (const sprite of sprites) sprite.visible = pulse > 0
    }
  }
  const left = createBank(1)
  const right = createBank(-1)

  // Whip antenna, threaded ferrule and an inclined rubber plinth.
  const foot = V(0.531 - BAR_X, 1.101 - AXIS_Y, 0.18)
  const place = (m: T.Material, g: T.BufferGeometry, at: T.Vector3) => part(m, g, at.x, at.y, at.z)
  place(seal, new T.CylinderGeometry(0.014, 0.021, 0.017, 18).rotateZ(-0.124), foot)
  place(
    base,
    new T.CylinderGeometry(0.007, 0.011, 0.017, 16).rotateZ(-0.281),
    foot.clone().add(V(0.003, 0.015, 0)),
  )
  const stem = (v: number) =>
    foot.clone().add(V(0.005 + 0.095 * v - 0.02 * v * v, 0.021 + 0.197 * v, 0))
  for (let j = 0; j < 4; j++) {
    place(seal, new T.CylinderGeometry(0.0054, 0.006, 0.003, 10).rotateZ(-0.423), stem(0.021 * j))
  }
  const a = stem(0.034),
    b = stem(1)
  const span = a.distanceTo(b)
  const direction = b.clone().sub(a).normalize()
  const mast = new T.CylinderGeometry(0.00108, 0.00225, span, 8)
  mast.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), direction))
  place(seal, mast, a.lerp(b, 0.5))
  place(seal, new T.SphereGeometry(0.0027, 8, 6), b)

  for (const [m, parts] of batches) {
    const merged = mergeGeometries(parts)
    if (!merged) throw new Error('Could not assemble ' + m.name)
    add(unit, m.name, merged, m)
    for (const geo of parts) geo.dispose()
  }
  batches.clear()
  let enabled = false
  function updateBeacons(seconds: number) {
    if (!enabled || !unit.visible) return
    const phase = Math.cos(seconds * 2 * PI * PULSE_HZ)
    left(0.596 + 0.404 * phase)
    right(0.596 - 0.404 * phase)
  }
  function setBeacons(on: boolean) {
    enabled = on && unit.visible
    if (enabled) updateBeacons(0)
    else {
      left(0)
      right(0)
    }
  }
  function setPolice(active: boolean) {
    unit.visible = active
    if (!active) setBeacons(false)
  }
  setBeacons(false)
  return { setPolice, setBeacons, updateBeacons }
}
