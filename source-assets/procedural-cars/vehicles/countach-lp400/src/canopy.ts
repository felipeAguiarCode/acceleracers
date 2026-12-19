import * as T from 'three'
import { add, bell, Finish, mat, mix, oval, patch, PI, smooth, sweep, trace, V } from './geometry'
import { BACK, FRONT, createInlet, doorPoint, hood, leading, rail, trailing } from './body'
import { deckSide, QUARTER, REAR_GLASS } from './deck'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const windowTop = (r: number) => V(-0.388 + 0.031 * r * r, 1.054 - 0.018 * r * r, 0.545 * r)
function windshield(r: number, t: number) {
  const base = hood(-1.148 + 0.093 * Math.abs(r) ** 3, 0.79 * r)
  const p = base.lerp(windowTop(r), t)
  p.y += 0.011 * Math.sin(PI * t) * (1 - 0.3 * r * r)
  p.z += 0.009 * r * Math.sin(PI * t)
  return p
}
const roof = (u: number, r: number) => {
  const p = windowTop(r).lerp(V(REAR_GLASS, 1.04 - 0.019 * r * r, 0.557 * r), u)
  p.y += 0.022 * Math.sin(PI * u) ** 0.88
  p.z += 0.009 * r * Math.sin(PI * u)
  const channel = 1 - smooth(0.303 + 0.157 * u, 0.341 + 0.161 * u, Math.abs(r))
  p.y -= 0.023 * channel * smooth(0.234, 0.273, u)
  return p
}
const divider = 0.622
function sideGlass(u: number, v: number, s: number) {
  const p = rail(mix(FRONT, BACK, u), s).lerp(roof(divider * u, s), v)
  const front = windshield(s, v)
  const linear = rail(FRONT, s).lerp(roof(0, s), v)
  p.addScaledVector(front.sub(linear), 1 - u)
  p.z += 0.013 * s * u * Math.sin(PI * v)
  return p
}
function rearPane(u: number, v: number, s: number) {
  const p = rail(mix(BACK, QUARTER, u), s).lerp(roof(mix(divider, 1, u), s), v)
  const back = deckSide(0, 1 - v, s)
  const linear = rail(QUARTER, s).lerp(roof(1, s), v)
  const dp = sideGlass(1, v, s).sub(rail(BACK, s).lerp(roof(divider, s), v))
  return p.addScaledVector(dp, 1 - u).addScaledVector(back.sub(linear), u)
}
function buildRoof(body: T.Group, f: Finish) {
  const { paint, dark, seal, chrome } = f
  const screen = f.glass.clone()
  screen.name = 'Windshield'
  screen.opacity = 0.816
  screen.color.setHex(0x091a20)
  patch(body, 'Windscreen', screen, 68, 31, (u, v) => windshield(2 * u - 1, v))
  for (const v of [0, 1]) sweep(body, 'Screen gasket', seal, 0.011, (t) => windshield(t * 2 - 1, v), 62)
  patch(body, 'Periscopio', paint, 81, 103, (u, v) => roof(u, 2 * v - 1), true)
  patch(body, 'Headlining', dark, 28, 35, (u, v) => roof(u, 2 * v - 1).add(V(0, -0.012, 0)))
  const slit = (u: number, v: number) => roof(0.238 + 0.034 * v, (u - 0.5) * 0.677).add(V(0, 0.002, 0))
  patch(body, 'Roof periscope', seal, 32, 5, slit)
  sweep(body, 'Periscope lip', paint, 0.004, (t) => slit(t, 0), 32)
  for (const s of [-1, 1]) {
    const through = (u: number, v: number) => rearPane(u, v, s)
    patch(body, 'Quarter light', f.glass, 32, 17, through, s < 0)
    // The rake of the A-pillar follows the leading edge of the moving glass.
    sweep(body, 'Windscreen post', seal, 0.018, (t) => windshield(s, t), 56)
    sweep(body, 'A pillar', paint, 0.013, (t) => windshield(s, t).add(V(-0.006, 0.006, s * 0.009)), 42)
    sweep(body, 'Roof channel', paint, 0.011, (t) => roof(t, s), 55)
    sweep(body, 'Drip rail', dark, 0.006, (t) => roof(t, s).add(V(0, -0.008, s * 0.001)), 48)
    sweep(body, 'B pillar', seal, 0.018, (t) => through(0, t), 25)
    patch(
      body,
      'B-pillar fairing',
      paint,
      4,
      25,
      (u, v) => through(0.133 * u, v).add(V(0, 0.003, s * 0.012)),
      s < 0,
    )
    sweep(body, 'Fixed glass seal', seal, 0.007, (t) => through(0.137, t), 22)
    sweep(body, 'Intake jamb', seal, 0.008, (t) => through(1, t), 22)
    sweep(body, 'Rear seal', dark, 0.007, (t) => through(t, 0.023), 24)
    for (let i = 0; i < 5; i++) {
      patch(
        body,
        'Roof slot',
        seal,
        9,
        2,
        (u, v) => roof(0.875 + 0.071 * u, s * (0.576 + 0.054 * i + v * 0.018)).add(V(0, 0.002, 0)),
        s > 0,
      )
    }
    // Close off the ledges between the quarter glass, cabin bulkhead and side inlet.
    patch(
      body,
      'Quarter trim',
      dark,
      23,
      3,
      (u, v) => {
        const p = through(u, 0)
        return p.lerp(V(p.x, 0.785, s * 0.62), v)
      },
      s > 0,
    )
    patch(
      body,
      'Rear trim',
      dark,
      24,
      19,
      (u, v) => {
        const p = trailing(v, s)
        return V(mix(p.x, 0.568, u), mix(p.y, 0.344 + 0.449 * v, u), 0.675 * s)
      },
      s < 0,
    )
  }
  patch(
    body,
    'Felt scuttle',
    dark,
    47,
    9,
    (u, v) => {
      const p = windshield(2 * u - 1, 0)
      return p.lerp(V(-0.784, 0.693, (2 * u - 1) * 0.66), v)
    },
    true,
  )
  for (const s of [-1, 1]) {
    patch(body, 'Front inner fender', seal, 21, 2, (u, v) => {
      const p = leading(u, s)
      return V(p.x, mix(0.197, p.y, v), s * 0.682)
    })
    patch(body, 'Heel board', dark, 2, 1, (u, v) =>
      V(mix(-1.042, -0.772, u), mix(0.2, 0.68, v), s * 0.652),
    )
  }
  const blade = (t: number) => windshield(-0.794 + 1.158 * t, 0.054 + 0.044 * t).add(V(-0.006, 0.008, 0))
  const w = windshield(0.459, 0)
  trace(body, 'Pantograph', dark, 0.005, [w, blade(0.89).add(V(0, 0.013, 0)), blade(0.51)])
  trace(body, 'Pantograph link', seal, 0.004, [
    windshield(0.505, 0),
    blade(0.878).add(V(0, 0.018, 0)),
    blade(0.58).add(V(0, 0.011, 0)),
  ])
  sweep(body, 'Wiper', seal, 0.007, blade, 49)
  oval(body, 'Wiper pivot', chrome, w, 0.014, 0.007, 0.012, 12)
  const mirror = add(
    body,
    'Rear view mirror',
    new RoundedBoxGeometry(0.025, 0.056, 0.201, 2, 0.014),
    dark,
    -0.421,
    0.965,
    0,
  )
  mirror.rotation.z = 0.15
  trace(body, 'Mirror stem', dark, 0.009, [V(-0.427, 0.956, 0), V(-0.442, 0.993, 0), V(-0.44, 1.012, 0)])
}
function buildDoor(body: T.Group, g: T.Group, f: Finish, s: number) {
  const { paint, chrome, dark, seal } = f
  const leather = mat(0xcf9157, 0.055, 0.57)
  leather.name = 'Door leather'
  const shade = mat(0x633515, 0.13, 0.65)
  const outside = (u: number, v: number, h = 0) => doorPoint(u, v, s, h)
  const inside = (u: number, v: number) => {
    const p = outside(u, v)
    p.z = s * (0.69 + 0.026 * (v - 0.5) ** 2 - 0.012 * bell(u, 0.52, 0.26))
    return p
  }
  const glass = (u: number, v: number) => sideGlass(u, v, s)
  patch(g, 'Door skin', paint, 117, 71, outside, s < 0)
  createInlet(g, f, s, true)
  patch(g, 'Door card', leather, 32, 19, inside, s > 0)
  const frame = (k: number, u: number, v: number, mode: number) => {
    const a = k === 2 ? outside(u, 0) : outside(k, u)
    const b = k === 2 ? inside(u, 0) : inside(k, u)
    const p = a.lerp(b, v)
    p.y -= mode * 0.005 * (k === 2 ? 1 : 0)
    p.x += mode * 0.006 * (k === 2 ? 0 : k === 0 ? -1 : 1)
    return p
  }
  for (const k of [0, 1, 2]) {
    patch(g, 'Door return', paint, 54, 3, (u, v) => frame(k, u, v, 0))
    patch(body, 'Door jamb', paint, 54, 3, (u, v) => frame(k, u, v, 1))
    sweep(body, 'Door weatherstrip', seal, 0.009, (t) => frame(k, t, 0.836, 1), 44)
    sweep(g, 'Shut line', seal, 0.0026, (t) => frame(k, t, 0, 0), 56)
    sweep(g, 'Card piping', shade, 0.004, (t) => frame(k, t, 0.975, 0), 34)
  }
  patch(g, 'Top pad', dark, 43, 6, (u, v) => outside(u, 1).lerp(inside(u, 1), v), s > 0)
  patch(body, 'Sill lining', dark, 25, 2, (u, v) => {
    const p = inside(u, 0)
    return V(p.x, mix(0.196, 0.343, v), s * mix(0.644, 0.686, v))
  })
  patch(body, 'Bulkhead lining', dark, 20, 9, (u, v) => {
    const p = inside(0, v)
    return V(mix(p.x, -0.776, u), p.y, s * mix(0.69, 0.645, u))
  })
  patch(
    body,
    'Sill plate',
    chrome,
    22,
    1,
    (u, v) => frame(2, 0.152 + 0.696 * u, 0.284 + 0.18 * v, 1).add(V(0, 0.003, 0)),
    s > 0,
  )
  // Slim leather pocket and chrome handle, visible from the cabin and when raised.
  patch(
    g,
    'Handle recess',
    shade,
    13,
    4,
    (u, v) => inside(0.415 + 0.309 * u, 0.437 + 0.167 * v).add(V(0, 0, -s * 0.002)),
    s > 0,
  )
  patch(
    g,
    'Finger pull',
    seal,
    16,
    4,
    (u, v) => inside(0.436 + 0.262 * u, 0.486 + 0.084 * v).add(V(0, 0, -s * 0.004)),
    s > 0,
  )
  sweep(
    g,
    'Arm rest',
    leather,
    0.014,
    (t) => inside(0.391 + 0.371 * t, 0.42).add(V(0, 0, -s * 0.006)),
    28,
  )
  sweep(
    g,
    'Stitching',
    shade,
    0.0016,
    (t) => inside(0.035 + 0.93 * t, 0.217).add(V(0, 0, -s * 0.003)),
    38,
  )
  const crank = inside(0.226, 0.541)
  oval(g, 'Winder', chrome, crank, 0.024, 0.024, 0.011, 22)
  trace(g, 'Window crank', chrome, 0.006, [
    crank,
    crank.clone().add(V(0.018, 0.015, -s * 0.017)),
    crank.clone().add(V(0.063, 0.067, -s * 0.021)),
  ])
  oval(g, 'Handle', dark, crank.clone().add(V(0.067, 0.071, -s * 0.031)), 0.014, 0.014, 0.021, 14)
  const strike = trailing(0.236, s).add(V(0.005, 0, -s * 0.055))
  add(
    body,
    'Latch mounting',
    new RoundedBoxGeometry(0.012, 0.082, 0.045, 2, 0.005),
    chrome,
    ...strike.toArray(),
  ).rotation.z = -0.57
  oval(body, 'Door catch', dark, strike.add(V(-0.014, 0, 0)), 0.019, 0.012, 0.012, 12)
  const windowMat = f.glass.clone()
  windowMat.name = 'Door window'
  windowMat.opacity = 0.799
  windowMat.side = T.DoubleSide
  windowMat.forceSinglePass = true
  patch(g, 'Side glazing', windowMat, 43, 21, glass, s < 0)
  for (const k of [0, 1]) {
    sweep(g, 'Glass seal', seal, 0.009, (t) => glass(k, t), 34)
    sweep(g, 'Frame', dark, 0.009, (t) => glass(t, k), 39)
  }
  // Split glass with a diagonal vent pane and narrow operable lower section.
  const post = (t: number) => glass(0.358 - 0.321 * t, t)
  sweep(g, 'Fixed quarter divider', seal, 0.013, post, 37)
  sweep(g, 'Window brace', dark, 0.007, (t) => post(t).add(V(0, 0, s * 0.009)), 31)
  sweep(g, 'Sliding window runner', seal, 0.007, (t) => glass(0.205 + 0.794 * t, 0.475), 38)
  sweep(
    g,
    'Runner highlight',
    dark,
    0.003,
    (t) => glass(0.205 + 0.794 * t, 0.475).add(V(0, 0.004, s * 0.006)),
    41,
  )
  const base = glass(0.146, 0.015)
  const pivot = V(-0.836, 0.78, s * 0.878)
  trace(g, 'Mirror stalk', paint, 0.021, [base, base.clone().add(V(0.012, -0.009, s * 0.054)), pivot])
  oval(g, 'Mirror base', seal, base, 0.057, 0.01, 0.021, 22)
  const housing = oval(g, 'Torpedo mirror', paint, V(-0.841, 0.801, s * 0.899), 0.07, 0.05, 0.067, 29)
  housing.rotation.y = -s * 0.31
  const rim = oval(g, 'Mirror trim', dark, V(-0.784, 0.803, s * 0.917), 0.012, 0.043, 0.057, 25)
  rim.rotation.y = -s * 0.31
  const silver = oval(g, 'Convex glass', chrome, V(-0.774, 0.803, s * 0.919), 0.009, 0.039, 0.051, 28)
  silver.rotation.y = -s * 0.31
  const hinge = leading(0.957, s).add(V(0.007, 0, -0.034 * s))
  oval(body, 'Hinge', dark, hinge, 0.032, 0.023, 0.025, 18)
}

export function createCanopy(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  buildRoof(body, f)
  const hinges: T.Group[] = []
  for (const s of [1, -1]) {
    const group = new T.Group()
    buildDoor(body, group, f, s)
    merge(group)
    const axle = new T.Group()
    axle.name = 'Door_' + (s > 0 ? 'L' : 'R')
    axle.position.copy(V(-1.034, 0.738, s * 0.791))
    group.name = 'Door assembly ' + (s > 0 ? 'L' : 'R')
    group.position.copy(axle.position).negate()
    axle.add(group)
    car.add(axle)
    hinges.push(axle)
  }
  return (u: number) => {
    hinges.forEach((axle, i) => {
      const s = i === 0 ? 1 : -1
      // Tilt the hinge away from the body so the glass clears the roof rail.
      axle.rotation.set(s * 0.178 * u, -s * 0.046 * u, 1.077 * u, 'XYZ')
      axle.position.z = s * (0.791 + 0.053 * smooth(0, 0.39, u))
    })
  }
}
