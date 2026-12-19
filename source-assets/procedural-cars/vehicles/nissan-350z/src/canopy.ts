import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, add, mat, mix, patch, sweep, smooth, spline, trace, type Finish } from './geometry'
import { crown, topY, topZ, hood, hoodWidth, fender, REAR } from './shape'
import { buildDoor, doorSurface } from './body'

const A = -0.515,
  B = 0.806,
  C = 1.131,
  ROOF = 0.077,
  HATCH = 0.703,
  GLASS_END = 1.564
// roof station, centre height, half-width across the header and pillar spread
const ROOFLINE = [
  [A, 0.914, 0.71, -0.077],
  [-0.326, 1.054, 0.688, -0.071],
  [-0.134, 1.177, 0.643, -0.054],
  [ROOF, 1.286, 0.592, -0.023],
  [0.231, 1.313, 0.582, -0.001],
  [0.347, 1.318, 0.582, 0],
  [0.525, 1.309, 0.58, 0],
  [HATCH, 1.278, 0.574, 0],
  [1, 1.208, 0.555, 0.003],
  [1.228, 1.137, 0.537, 0.009],
  [1.44, 1.071, 0.519, 0.018],
  [GLASS_END, 1.034, 0.509, 0.023],
  [REAR, 0.995, 0.535, 0],
]
const SASH = [
  [A, 0.883],
  [-0.35, 0.984],
  [-0.182, 1.079],
  [-0.059, 1.147],
  [0.066, 1.206],
  [0.188, 1.238],
  [0.32, 1.246],
  [0.463, 1.238],
  [0.621, 1.217],
  [0.766, 1.19],
  [0.946, 1.146],
  [1.071, 1.108],
  [C, 1.087],
  [1.323, 1.015],
  [1.422, 0.981],
  [1.514, 0.964],
  [1.61, 0.961],
  [REAR, 0.957],
]
function skin(x: number, q: number) {
  const y = spline(ROOFLINE, x)
  const width = spline(ROOFLINE, x, 2)
  const offset = spline(ROOFLINE, x, 3)
  const fore = smooth(ROOF, A, x),
    after = smooth(HATCH, REAR, x)
  const X =
    x + offset - (0.018 + 0.045 * fore + 0.022 * after) * (1 - q * q) * (1 - smooth(GLASS_END, REAR, x))
  const drop = mix(0.045 - 0.022 * fore, 0.038 * (width / topZ(x)) ** 2, after)
  return V(X, y - drop * q * q, q * width)
}
const sideAt = (x: number, y: number, s: number) => {
  const h = y - topY(x)
  return V(x, y, s * (topZ(x) - 0.362 * h - 0.344 * h * h))
}
const rail = (x: number, s: number) => sideAt(x, spline(SASH, x), s)
const seam = (v: number) => mix(B, 0.746, v)
const sideGlass = (u: number, v: number, s: number) => {
  const x = mix(A, seam(v), u)
  return sideAt(x, mix(topY(x), spline(SASH, x), v), s)
}
const windshield = (u: number, v: number) => skin(mix(A, ROOF, v), u)
const hatch = (u: number, v: number) => skin(mix(HATCH, GLASS_END, v), u)
const lowerPillar = (x: number, s: number) => (x < 1.514 ? rail(x, s) : crown(x, s))
function pillar(x: number, t: number, s: number) {
  const outer = lowerPillar(x, s),
    inner = skin(x, s)
  const h = inner.y - outer.y,
    w = Math.abs(inner.z - outer.z)
  const r = smooth(A, -0.259, x) * (1 - smooth(1.255, REAR, x))
  const p = outer.clone().lerp(inner, t)
  p.y += t * (1 - t) * Math.max(0.016, h * 0.608) * r
  p.z += t * (1 - t) * s * w * 0.534 * r
  // At the rear edge the left and right buttresses close onto the hatch deck.
  const q = smooth(GLASS_END, REAR, x)
  p.y += q * 0.038 * t * (1 - t) * (w / topZ(x)) ** 2
  return p
}
function glazing(body: T.Group, f: Finish) {
  const rubber = f.seal,
    edge = f.dark
  const front = f.glass.clone(),
    rear = f.glass.clone()
  front.name = 'Windscreen'
  front.opacity = 0.485
  rear.name = 'Hatch glass'
  rear.opacity = 0.59
  patch(body, 'Windscreen', front, 86, 46, (u, v) => windshield(2 * u - 1, v)).renderOrder = 3
  patch(body, 'Rear screen', rear, 90, 50, (u, v) => hatch(2 * u - 1, v)).renderOrder = 3
  patch(body, 'Roof pressing', f.paint, 69, 44, (u, v) => skin(mix(ROOF, HATCH, v), u * 2 - 1))
  patch(body, 'Headliner', edge, 40, 21, (u, v) =>
    skin(mix(ROOF, HATCH, v), u * 2 - 1).add(V(0, -0.022, 0)),
  )
  patch(body, 'Hatch lid', f.paint, 82, 16, (u, v) => skin(mix(GLASS_END, REAR, v), u * 2 - 1))
  for (const fn of [windshield, hatch]) {
    for (const side of [-1, 1]) {
      const ledge = (v: number) => fn(side, v)
      sweep(body, 'Window channel', rubber, 0.01, ledge, 75)
      patch(body, 'Ceramic border', rubber, 7, 58, (u, v) =>
        fn(side * (1 - 0.033 * u), v).add(V(0, -0.002, 0)),
      )
    }
    for (const j of [0, 1]) {
      sweep(body, 'Screen seal', rubber, 0.007, (u) => fn(2 * u - 1, j), 88)
      patch(body, 'Screen border', rubber, 73, 5, (u, v) =>
        fn(2 * u - 1, j ? 1 - 0.032 * v : 0.032 * v).add(V(0, -0.002, 0)),
      )
    }
  }
  // Heated window traces follow the convex glass.
  const heater = mat(0x6d4b3a, 0.32, 0.579)
  heater.name = 'Heated window'
  for (let i = 0; i < 13; i++)
    sweep(
      body,
      'Defroster',
      heater,
      0.00069,
      (t) => hatch((2 * t - 1) * 0.948, 0.185 + 0.053 * i).add(V(0, -0.002, 0)),
      49,
    )
  trace(body, 'Rear wiper arm', edge, 0.009, [
    hatch(-0.065, 0.99),
    hatch(-0.086, 0.958).add(V(0, 0.036, 0)),
    hatch(0.463, 0.875).add(V(0, 0.018, 0)),
  ])
  sweep(body, 'Rear blade', rubber, 0.0071, (t) =>
    hatch(0.043 + 0.844 * t, 0.901 - 0.056 * t).add(V(0, 0.013, 0)),
  )
  for (const j of [0, 1]) {
    const x = j ? 0.058 : -0.881
    const blade = (u: number) =>
      windshield(x + u * 0.847, 0.063 + 0.029 * u + 0.006 * j).add(V(0, 0.009, 0))
    trace(body, 'Wiper bracket', edge, 0.007, [
      windshield(x + 0.086, 0.008),
      blade(0.114).add(V(0, 0.011, 0)),
      blade(0.513).add(V(0, 0.012, 0)),
    ])
    sweep(body, 'Wiper blade', rubber, 0.0065, blade)
  }
  const cowl = (u: number, v: number) => {
    const q = u * 2 - 1
    return hood(-0.66, q * hoodWidth(-0.66)).lerp(windshield(q, 0), v)
  }
  patch(body, 'Cowl', edge, 69, 5, cowl)
  patch(body, 'Cowl underside', rubber, 57, 10, (u, v) => {
    const a = cowl(u, 1)
    return a.lerp(V(-0.55, 0.854, (2 * u - 1) * 0.718), v)
  })
  patch(body, 'Dash seal', edge, 57, 6, (u, v) => V(-0.584, mix(0.567, 0.863, v), (u * 2 - 1) * 0.757))
  const housing = add(
    body,
    'Mirror housing',
    new RoundedBoxGeometry(0.031, 0.071, 0.248, 4, 0.014),
    f.dark,
    -0.002,
    1.17,
    0,
  )
  housing.rotation.y = 0.138
  const silver = mat(0x8d9aa7, 0.961, 0.067)
  silver.name = 'Inside mirror'
  const mirror = add(
    body,
    'Mirror glass',
    new RoundedBoxGeometry(0.005, 0.058, 0.229, 3, 0.002),
    silver,
    0.014,
    1.17,
    -0.002,
  )
  mirror.rotation.y = 0.138
  trace(body, 'Mirror stalk', f.dark, 0.01, [
    windshield(0, 0.875).add(V(0, -0.013, 0)),
    V(-0.042, 1.196, 0),
    V(-0.016, 1.17, 0),
  ])
  const lamp = mat(0x9d0404, 0.27, 0.21)
  lamp.name = 'High mount stop light'
  lamp.emissive.setHex(0xff0801)
  lamp.emissiveIntensity = 0.038
  patch(body, 'Stop light housing', edge, 26, 4, (u, v) =>
    hatch((u - 0.5) * 0.54, 0.014 + 0.071 * v).add(V(0, -0.015, 0)),
  )
  patch(body, 'Stop light lens', lamp, 26, 4, (u, v) =>
    hatch((u - 0.5) * 0.447, 0.044 + 0.019 * v).add(V(0, -0.004, 0)),
  )
  return (on: boolean) => {
    lamp.emissiveIntensity = on ? 2.9 : 0.038
  }
}
function addPillars(body: T.Group, f: Finish, s: number) {
  patch(body, 'Cant rail', f.paint, 133, 24, (u, v) => pillar(mix(A, REAR, u), v, s), s < 0)
  patch(
    body,
    'Rear pillar',
    f.paint,
    36,
    15,
    (u, v) => {
      const x = mix(C, 1.514, u)
      return crown(x, s).lerp(lowerPillar(x, s), v)
    },
    s < 0,
  )
  patch(
    body,
    'Scuttle shoulder',
    f.paint,
    24,
    10,
    (u, v) => fender(-0.66, 1 - u, s).lerp(pillar(A, u, s), v),
    s > 0,
  )
  patch(body, 'A-pillar base', f.paint, 24, 5, (u, v) =>
    crown(mix(-0.66, A, u), s).lerp(fender(-0.66, 1, s).lerp(pillar(A, 0, s), u), v),
  )
  sweep(body, 'Roof joint', f.seal, 0.004, (t) => pillar(mix(ROOF, HATCH, t), 0.883, s), 64)
  sweep(body, 'Rear lid seam', f.seal, 0.0024, (t) => pillar(mix(HATCH, REAR, t), 0.87, s), 64)
  sweep(
    body,
    'Roof lining',
    f.dark,
    0.026,
    (t) => pillar(mix(A, 1.26, t), 0.658, s).add(V(0.015, -0.032, -s * 0.009)),
    92,
  )
  sweep(body, 'A-pillar trim', f.dark, 0.021, (t) => windshield(s, t).add(V(0.014, -0.018, 0)), 56)
  const pane = (u: number, v: number) => {
    const x = mix(seam(v) + 0.062, C, u)
    return sideAt(x, mix(topY(x), spline(SASH, x), v), s)
  }
  const quarter = f.glass.clone()
  quarter.name = 'Quarter window'
  quarter.opacity = 0.708
  patch(body, 'Quarter glass', quarter, 35, 29, pane, s < 0).renderOrder = 3
  const post = (u: number, v: number) => sideGlass(1, v, s).lerp(pane(0, v), u)
  patch(body, 'B pillar', f.dark, 8, 32, post, s < 0)
  patch(body, 'Interior B pillar', f.seal, 12, 34, (u, v) => post(u, v).add(V(0, 0, -s * 0.04)))
  for (const n of [0, 1]) {
    sweep(body, 'Pillar seal', f.seal, 0.011, (v) => post(n, v))
    sweep(body, 'Quarter seal', f.seal, 0.009, (u) => pane(u, n))
  }
  sweep(body, 'Trailing seal', f.seal, 0.009, (v) => pane(1, v))
  patch(body, 'Lower inner jamb', f.dark, 34, 20, (u, v) => {
    const x = mix(0.742, 1.22, u)
    return V(x, 0.236 + v * (topY(x) - 0.26), s * (0.731 + 0.026 * v))
  })
  patch(body, 'Quarter reinforcement', f.dark, 38, 16, (u, v) => {
    const x = mix(C, 1.518, u)
    return crown(x, s)
      .lerp(lowerPillar(x, s), v)
      .add(V(0, -0.001, -0.018 * s))
  })
  patch(body, 'Interior quarter trim', f.dark, 40, 12, (u, v) => {
    const x = mix(B, 1.573, u)
    return crown(x, s).lerp(V(x, 0.64, s * 0.72), v)
  })
}

export function createCanopy(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const brakeLight = glazing(body, f)
  const pivots: T.Group[] = []
  const sliders: ((v: number) => void)[] = []
  for (const s of [1, -1]) {
    addPillars(body, f, s)
    const door = new T.Group()
    door.name = 'Door panel'
    buildDoor(door, f, s)
    const glass = f.glass.clone()
    glass.name = 'Door glass'
    glass.opacity = 0.507
    const pane = (u: number, v: number) => sideGlass(u, v, s)
    const runner = new T.Group()
    runner.name = s > 0 ? 'Glass_L' : 'Glass_R'
    const win = patch(runner, 'Side window', glass, 53, 38, pane, s < 0)
    win.renderOrder = 3
    const geo = win.geometry
    sliders.push((t) => {
      runner.visible = t < 0.987
      if (!runner.visible) return
      const pos = geo.getAttribute('position')
      for (let row = 0; row <= 38; row++)
        for (let col = 0; col <= 53; col++) {
          const p = pane(col / 53, (row * (1 - t)) / 38)
          pos.setXYZ(row * 54 + col, p.x, p.y, p.z)
        }
      pos.needsUpdate = true
      geo.computeVertexNormals()
      geo.computeBoundingSphere()
    })

    sweep(body, 'Roof seal', f.seal, 0.009, (t) => pane(t, 1), 90)
    sweep(door, 'Window base', f.seal, 0.007, (u) => doorSurface(u, 1, s).add(V(0, 0.002, s * 0.003)))
    merge(door)
    const pivot = new T.Group()
    pivot.name = s === 1 ? 'Door_L' : 'Door_R'
    pivot.position.set(-0.609, 0.531, 0.833 * s)
    door.position.copy(pivot.position).negate()
    runner.position.copy(door.position)
    pivot.add(door, runner)
    car.add(pivot)
    pivots.push(pivot)
  }
  return {
    brakeLight,
    setWindows: (t: number) => sliders.forEach((slide) => slide(t)),
    openDoors: (t: number) =>
      pivots.forEach((g, i) => {
        g.rotation.y = (i === 0 ? -1 : 1) * 1.117 * t
      }),
  }
}
