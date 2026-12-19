import * as T from 'three'
import { V, mat, sweep, trace, patch, mix, clamp, type Finish, oval, smooth } from './geometry'

const halfRoof = 0.51
const strip = 0.154
const span = (z: number) => -0.487 + 0.073 * (z / halfRoof) ** 4
const roof = (u: number, z: number) => {
  const x = mix(span(z), 0.55, u),
    y = 1.101 + 0.045 * Math.sin((Math.PI * (u + 0.077)) / 1.077)
  return V(x, y - 0.018 * (z / halfRoof) ** 2, z)
}
export const glassRail = (u: number) =>
  V(
    mix(-0.815, 0.55, u),
    0.748 + 0.049 * u - 0.01 * Math.sin(Math.PI * u),
    0.714 + 0.032 * Math.sin(2.25 * u),
  )
const wind = (u: number, v: number) => {
  const b = Math.abs(u)
  const a = V(
    -1.273 + (0.458 * (1 - Math.sqrt(1 - 0.97 * b * b))) / (1 - Math.sqrt(0.03)),
    0.724 + 0.024 * b ** 4,
    u * 0.714,
  )
  const c = roof(0, u * halfRoof)
  return a
    .lerp(c, v)
    .add(
      V(
        -0.058 * (1 - b ** 4) * Math.sin(Math.PI * v),
        0.028 * Math.sin(Math.PI * v),
        u * 0.025 * Math.sin(Math.PI * v),
      ),
    )
}
const side = (u: number, v: number) =>
  glassRail(u)
    .lerp(roof(u, halfRoof), v)
    .add(V(0, 0.028 * (1 - u) * Math.sin(v * Math.PI), 0.025 * Math.sin(Math.PI * v)))
const end = (v: number) => 0.641 + 0.207 * (1 - Math.exp(-7.9 * v)) + 0.108 * v
const divider = (v: number) => 0.273 - 0.105 * v
export const mirror = (s: number) => (p: T.Vector3) => {
  p.z *= s
  return p
}

export function canopy(body: T.Group, f: Finish) {
  const glass = f.glass.clone()
  glass.name = 'Windscreen'
  glass.opacity = 0.65
  glass.side = T.DoubleSide
  const frame = mat(0x090a0f, 0.215, 0.235)
  frame.name = 'Enzo • ceramic frit'
  patch(body, 'Windshield', glass, 82, 36, (u, v) => wind(2 * u - 1, v), true).renderOrder = 3
  for (const t of [0, 1]) {
    patch(body, 'Windscreen margin', frame, 84, 3, (u, v) => {
      const p = wind(2 * u - 1, t === 0 ? v * 0.047 : 1 - v * 0.041)
      return p.add(V(-0.001, 0.001, 0))
    })
    sweep(body, 'Rubber seal', f.seal, 0.007, (t0) => wind(2 * t0 - 1, t), 82)
  }
  for (const s of [-1, 1]) {
    const m = mirror(s)
    sweep(body, 'A post', f.seal, 0.019, (v) => wind(s, v))
    sweep(body, 'Rain seal', frame, 0.008, (v) => wind(s, v).add(V(-0.005, 0.006, s * 0.012)))
    patch(body, 'Windshield side border', frame, 8, 48, (u, v) =>
      wind(s * (1 - u * 0.055), v).add(V(-0.001, 0.001, 0)),
    )
    patch(body, 'Dashboard edge', f.dark, 56, 5, (u, v) => {
      const p = wind(s * u, 0)
      return p.lerp(V(-0.858, 0.656, s * u * 0.721), v)
    })
    patch(body, 'Cowl fairing', f.paint, 42, 6, (u, v) => {
      const p = wind(s * u, 0)
      return p.lerp(V(p.x - 0.014 - 0.012 * u, 0.696 + 0.025 * u * u, p.z * 1.046), v)
    })
    sweep(body, 'Roof seal', f.seal, 0.009, (u) => m(roof(u, strip)).add(V(0, -0.008, 0)))
    sweep(body, 'Rear seal', f.seal, 0.013, (u) => m(roof(1, u * halfRoof)).add(V(0, -0.009, 0)))
    patch(body, 'Rear headliner', f.dark, 4, 10, (u, v) =>
      m(roof(1, u * halfRoof)).add(V(-0.028 * v, -0.019, 0)),
    )
  }
  patch(body, 'Roof bridge', f.paint, 44, 18, (u, v) => roof(u, mix(-strip, strip, v)), true)
  patch(body, 'Roof lining', f.dark, 28, 10, (u, v) =>
    roof(u, mix(-strip, strip, v)).add(V(0, -0.022, 0)),
  )
  const panel = f.glass.clone()
  panel.name = 'Rear cabin bulkhead'
  panel.side = T.DoubleSide
  panel.opacity = 0.47
  patch(body, 'Cabin divider', panel, 44, 10, (u, v) =>
    V(0.55, mix(0.735, 1.09 - 0.018 * (2 * u - 1) ** 2, v), mix(0.731, 0.51, v) * (2 * u - 1)),
  ).renderOrder = 1
  for (const s of [1, -1])
    sweep(body, 'Rear pillar', f.dark, 0.023, (t) =>
      V(0.55, mix(0.741, 1.075, t), s * mix(0.731, 0.51, t)),
    )
  // Cover the painted front bulkhead with the black dash pad.
  patch(body, 'Scuttle trim', f.dark, 74, 16, (u, v) => {
    const w = wind(2 * u - 1, 0)
    const p = pointOnDash(w, v)
    return p
  })
  function pointOnDash(w: T.Vector3, t: number) {
    const p = w.clone().lerp(V(-0.725, 0.666, w.z * 0.952), t)
    p.y =
      mix(w.y - 0.002, 0.744 - 0.02 * (w.z / 0.714) ** 2, smooth(0, 0.37, t)) -
      smooth(0.784, 0.991, t) * 0.074
    return p
  }
  const wiper = (t: number) =>
    wind(mix(-0.69, 0.562, t), 0.088 + 0.029 * Math.sin(Math.PI * t)).add(V(-0.008, 0.011, 0))
  sweep(body, 'Wiper blade', f.seal, 0.007, wiper)
  sweep(body, 'Wiper spine', f.dark, 0.006, (t) =>
    wiper(0.14 + 0.72 * t).add(V(-0.004, 0.006 * Math.sin(t * Math.PI), 0)),
  )
  trace(body, 'Wiper arm', f.dark, 0.008, [
    wind(0.714, 0),
    wind(0.515, 0.035).add(V(-0.003, 0.012, 0)),
    wiper(0.53).add(V(-0.003, 0.013, 0)),
  ])
  oval(body, 'Wiper mount', f.dark, wind(0.716, 0), 0.018, 0.015, 0.018, 14)
}

export function createGlazing(door: T.Group, f: Finish, s: number) {
  const m = mirror(s)
  const frame = mat(0x0a0c10, 0.21, 0.25)
  frame.name = 'Gloss black frame'
  const glass = f.glass.clone()
  glass.name = 'Door window'
  glass.opacity = 0.519
  glass.side = T.DoubleSide
  const pane = (u: number, v: number) => m(side(mix(divider(v), end(v), u), v))
  const fixed = glass.clone()
  fixed.name = 'Fixed quarter glass'
  patch(
    door,
    'Quarter glass',
    fixed,
    16,
    22,
    (u, v) => m(side(divider(v) * u, v)),
    s === -1,
  ).renderOrder = 2
  const guide = (u: number, v: number) => pane(u, v).add(V(0, 0.0003, 0.001 * s))
  patch(door, 'Upper carbon trim', frame, 36, 3, (u, v) =>
    m(side(u, 0.926 + 0.074 * v)).add(V(0, 0.001, 0.001 * s)),
  )
  patch(door, 'Frit', frame, 40, 4, (u, v) => m(side(u, 0.062 * v)).add(V(0, 0.001, 0.001 * s)))
  patch(door, 'Division trim', frame, 4, 28, (u, v) =>
    m(side(divider(v) - 0.026 * u, v)).add(V(0, 0.001, 0.001 * s)),
  )
  patch(door, 'Quarter surround', frame, 5, 28, (u, v) =>
    m(side(0.039 * u, v)).add(V(0, 0.001, 0.001 * s)),
  )
  patch(door, 'C post', f.paint, 22, 42, (u, v) => m(side(mix(end(v), 1, u), v)), s === -1)
  patch(door, 'Inner pillar', f.dark, 12, 26, (u, v) =>
    m(side(mix(end(v), 1, u), v)).add(V(0, -0.005, -s * 0.012)),
  )
  patch(door, 'Quarter return', frame, 4, 38, (u, v) =>
    m(side(mix(end(v), 1, 0.099 * u), v)).add(V(0, 0.001, 0.001 * s)),
  )
  for (const vert of [
    (v: number) => m(side(divider(v), v)),
    (v: number) => guide(1, v),
    (v: number) => m(side(0, v)),
  ]) {
    sweep(door, 'Window frame', frame, 0.011, vert)
  }
  sweep(door, 'B pillar seal', f.seal, 0.005, (v) => m(side(1, v)))
  sweep(door, 'Window sill', frame, 0.008, (u) => m(glassRail(0.7 * u)))
  patch(door, 'Roof door', f.paint, 38, 14, (u, v) => m(roof(u, mix(strip, halfRoof, v))), s === 1)
  patch(door, 'Headlining', f.dark, 28, 12, (u, v) =>
    m(roof(u, mix(strip, halfRoof, v))).add(V(0, -0.019, 0)),
  )
  for (const z of [strip, halfRoof]) {
    patch(door, 'Roof flange', z === strip ? f.dark : f.paint, 36, 2, (u, v) =>
      m(roof(u, z)).add(V(0, -v * 0.02, 0)),
    )
    sweep(door, 'Roof edge', z === strip ? f.seal : f.paint, z === strip ? 0.003 : 0.006, (u) =>
      m(roof(u, z)),
    )
  }
  for (const t of [0, 1])
    patch(door, 'Roof bevel', f.dark, 16, 2, (u, v) =>
      m(roof(t, mix(strip, halfRoof, u))).add(V(0, -0.018 * v, 0)),
    )
  const runner = new T.Group()
  runner.name = 'Glass_' + (s === 1 ? 'L' : 'R')
  door.add(runner)
  const sliding = patch(runner, 'Door pane', glass, 32, 22, pane, s === -1)
  sliding.renderOrder = 2
  const position = sliding.geometry.attributes.position as T.BufferAttribute
  position.setUsage(T.DynamicDrawUsage)
  return (value: number) => {
    const travel = clamp(value)
    runner.visible = travel < 0.982
    if (!runner.visible) return
    for (let i = 0; i <= 32; i++)
      for (let j = 0; j <= 22; j++) {
        const p = pane(i / 32, ((1 - travel) * j) / 22)
        position.setXYZ(j * 33 + i, p.x, p.y, p.z)
      }
    position.needsUpdate = true
    sliding.geometry.computeVertexNormals()
    sliding.geometry.computeBoundingSphere()
  }
}

export function mountDoor(car: T.Group, door: T.Group, s: number) {
  const pivot = new T.Group()
  pivot.name = 'Door_' + (s > 0 ? 'L' : 'R')
  const base = V(-0.84, 0.729, 0.72 * s)
  const crown = roof(0, strip * s)
  const axis = base.clone().sub(crown).normalize()
  pivot.position.copy(base)
  door.position.copy(base).multiplyScalar(-1)
  pivot.add(door)
  car.add(pivot)
  return (v: number) => {
    pivot.quaternion.setFromAxisAngle(axis, s * v * 1.277)
    pivot.position.y = base.y + 0.054 * smooth(0, 0.7, v)
    pivot.position.z = base.z + s * 0.065 * smooth(0, 0.55, v)
  }
}
