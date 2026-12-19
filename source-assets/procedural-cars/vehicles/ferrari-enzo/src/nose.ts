import * as T from 'three'
import { V, mix, spline, smooth, PI, mat, patch, sweep, tex, haloTexture, Finish } from './geometry'
import { badge, shield } from './badges'
import { joinFront, sideFront } from './join'

type Point = T.Vector3
type Line = (u: number) => Point
type Face = (u: number, v: number) => Point
type Shell = (name: string, m: T.Material, nx: number, ny: number, fn: Face, reverse?: boolean) => T.Mesh
type Stroke = (name: string, m: T.Material, radius: number, fn: Line, steps?: number) => void

// Longitudinal sections. The central spine flares out behind the nose, with
// the two radiator exits cut out of the troughs beside it.
const section = [
  // t, half-width, spine, bottom of trough, fender crown, outboard edge
  [0, 0.223, 0.466, 0.434, 0.439, 0.431],
  [0.1, 0.275, 0.522, 0.471, 0.522, 0.483],
  [0.22, 0.342, 0.581, 0.52, 0.595, 0.55],
  [0.35, 0.412, 0.636, 0.559, 0.664, 0.616],
  [0.55, 0.5, 0.686, 0.657, 0.726, 0.68],
  [0.72, 0.557, 0.709, 0.696, 0.759, 0.719],
  [0.83, 0.598, 0.722, 0.71, 0.758, 0.721],
  [1, 0.645, 0.731, 0.718, 0.741, 0.7],
]
const OUTER_SECTION = [
  [-2.29, 0.845],
  [-2.24, 0.869],
  [-2.1, 0.908],
  [-1.87, 0.956],
  [-1.63, 0.976],
  [-1.36, 0.979],
  [-1.15, 0.975],
  [-1.02, 0.963],
  [-0.89, 0.942],
]
const SIDE_X = -2.29
const FRONT_AXLE = -1.325
const FRONT_CLEARANCE = 0.36
const BOTTOM = 0.125
const END = -0.89

function sideT(x: number) {
  return (x - SIDE_X) / (END - SIDE_X)
}
function outerZ(x: number) {
  return spline(OUTER_SECTION, x)
}
const bodyX = (t: number) => mix(SIDE_X, END, t)
const crownX = (t: number) => mix(-2.385, END, t)
const gutterZ = (t: number) => mix(0.606, 0.698, t)
function crownEnd(t: number) {
  return spline(section, t)
}
function atCowl(p: Point, t: number) {
  const amount = smooth(0.803, 1, t)
  if (amount > 0) p.y = mix(p.y, joinFront(p.z / 0.942).y, amount)
  return p
}
export function spine(t: number, v: number) {
  return atCowl(innerSpine(t, v), t)
}
function innerSpine(t: number, v: number) {
  const roll = 0.032 - 0.013 * t
  return V(
    crownX(t) + 0.018 * v * v * (1 - t),
    spline(section, t, 2) - roll * (0.23 * v * v + 0.77 * v ** 8),
    crownEnd(t) * v,
  )
}
function channel(t: number, v: number) {
  return atCowl(innerChannel(t, v), t)
}
function innerChannel(t: number, v: number) {
  const base = innerSpine(t, 1)
  const cut = smooth(0.02, 0.67, t) * (1 - smooth(0.57, 1, t))
  const y =
    mix(base.y, spline(section, t, 3), smooth(0, 0.91, v)) -
    0.0045 * cut * Math.sin(PI * v) +
    0.009 * Math.exp(-(((t - 0.693) / 0.146) ** 2)) * v
  const z = mix(base.z, gutterZ(t), v)
  return V(base.x + 0.046 * v * (1 - t), y, z)
}
function fender(t: number, v: number) {
  const q = innerChannel(t, 1)
  const x = bodyX(t)
  const top = spline(section, t, 4)
  const bottom = spline(section, t, 5)
  const y =
    v < 0.478
      ? mix(q.y, top, 1 - (1 - v / 0.478) ** 2.55)
      : mix(top, bottom, 1 - Math.sqrt(Math.max(0, 1 - ((v - 0.478) / 0.522) ** 2)))
  // Give the last millimetres of the shoulder a finite tangent.
  const joinT = mix(q.z, 0.942, v) / 0.942
  const endY = joinFront(joinT).y
  return V(mix(q.x, x, v), mix(y, endY, smooth(0.803, 1, t)), mix(q.z, outerZ(x), v))
}
function wall(x: number, t: number) {
  const u = sideT(x)
  const y = mix(spline(section, u, 5), BOTTOM, t)
  const blend = smooth(-1.14, END, x)
  const middle = outerZ(x) + 0.014 * Math.sin(PI * Math.max(0, Math.min(1, t * 1.47))) ** 0.55
  const shape = 0.011 * (smooth(0.055, 0.33, t) - smooth(0.61, 0.92, t)) - 0.012 * smooth(0.6, 1, t)
  const z = mix(middle + shape, sideFront(t).z + outerZ(x) - 0.942, blend)
  return V(x, y, z)
}
function sideAt(x: number, y: number) {
  return wall(x, (spline(section, sideT(x), 5) - y) / (spline(section, sideT(x), 5) - BOTTOM))
}
function archBottomOffset(y: number) {
  return 0.011 * (1 - smooth(BOTTOM, 0.32, y))
}
function arch(t: number) {
  const a = PI * (1 - t)
  return sideAt(FRONT_AXLE + FRONT_CLEARANCE * Math.cos(a), 0.32705 + FRONT_CLEARANCE * Math.sin(a))
}
// Side panels meet the wheel liner on a circular lip. Use the same samples
// on lip and liner so the details hold together even at steering lock.
function wheelWell(surface: Shell, stroke: Stroke, f: Finish) {
  const axle = FRONT_AXLE
  for (const front of [true, false]) {
    const sign = front ? -1 : 1
    surface(
      'Lower wing',
      f.paint,
      38,
      24,
      (u, v) => {
        const y = mix(BOTTOM, 0.32705, v)
        const start = axle + sign * (FRONT_CLEARANCE - archBottomOffset(y))
        const end = front ? SIDE_X : END
        return sideAt(mix(start, end, u), y)
      },
      front,
    )
    surface(
      'Upper wing',
      f.paint,
      44,
      30,
      (u, v) => {
        const x = mix(axle + sign * FRONT_CLEARANCE, front ? SIDE_X : END, u)
        return sideAt(x, mix(0.32705, spline(section, sideT(x), 5), v))
      },
      front,
    )
    const lip = (t: number) => {
      const y = mix(BOTTOM, 0.32705, t)
      return sideAt(axle + sign * (FRONT_CLEARANCE - archBottomOffset(y)), y)
    }
    surface('Lower wing flange', f.paint, 16, 2, (u, v) => lip(u).add(V(0, 0, -0.018 * v)))
    surface('Wheel liner', f.seal, 16, 6, (u, v) => lip(u).add(V(sign * 0.001, 0, -0.015 - 0.366 * v)))
    stroke('Wheel lip', f.paint, 0.0039, lip, 16)
    const floor = (u: number) =>
      sideAt(
        mix(axle + sign * (FRONT_CLEARANCE - archBottomOffset(BOTTOM)), front ? SIDE_X : END, u),
        BOTTOM,
      )
    surface('Black sill', f.dark, 40, 3, (u, v) => floor(u).add(V(0, -0.031 * v, -0.006 * v)))
    surface('Floor', f.dark, 40, 4, (u, v) => {
      const p = floor(u)
      return V(p.x, 0.094, p.z * (1 - v) - 0.006 * (1 - v))
    })
    if (front)
      stroke(
        'Spoiler step',
        f.seal,
        0.0017,
        (t) => sideAt(mix(SIDE_X, -1.686, t), mix(0.176, 0.185, t)),
        32,
      )
  }
  surface('Front wheel arch', f.paint, 86, 15, (u, v) => {
    const p = arch(u)
    const side = sideAt(p.x, mix(p.y, spline(section, sideT(p.x), 5), v))
    return side
  })
  surface('Lip return', f.paint, 86, 3, (u, v) => arch(u).add(V(0, 0, -0.018 * v)))
  surface('Wheel liner', f.seal, 86, 6, (u, v) =>
    arch(u).add(V(0, 0.0005 - 0.011 * v, -0.015 - 0.355 * v)),
  )
  surface('Inner arch', f.seal, 64, 3, (u, v) =>
    V(axle + 0.359 * Math.cos(PI * u), 0.32705 + v * 0.351 * Math.sin(PI * u), 0.633),
  )
  surface('Plinth', f.seal, 12, 2, (u, v) =>
    V(mix(axle - 0.36, axle + 0.36, u), mix(0.094, 0.342, v), 0.633),
  )
  surface('Wind tray', f.dark, 10, 2, (u, v) => V(mix(axle - 0.363, axle + 0.363, u), 0.094, 0.635 * v))
  stroke('Wheel arch bead', f.paint, 0.004, arch, 86)
}

const VENT_START = 0.219
const VENT_END = 0.478
function ventedChannel(surface: Shell, stroke: Stroke, f: Finish) {
  surface('Bonnet ridge', f.paint, 54, 24, spine, true)
  surface('Nose shoulders', f.paint, 19, 24, (u, v) => channel(VENT_START * u, v), true)
  surface('Outlet trailing edge', f.paint, 36, 24, (u, v) => channel(mix(VENT_END, 1, u), v), true)
  const split = (u: number, v: number) => channel(mix(VENT_START, VENT_END, u), v)
  surface('Inner ledge', f.paint, 20, 4, (u, v) => split(u, 0.055 * v), true)
  surface('Outer ledge', f.paint, 20, 4, (u, v) => split(u, 0.936 + 0.064 * v), true)
  // Duct front face, and the curved painted ramp that runs up into the cowl.
  const ramp = (u: number, v: number) =>
    split(u, mix(0.055, 0.936, v)).add(V(0, -0.132 * (1 - u) ** 1.83, 0))
  surface('Radiator exit', f.seal, 25, 5, (u, v) => ramp(0, u).lerp(split(0, mix(0.055, 0.936, u)), v))
  surface('Recessed ramp', f.paint, 20, 24, (u, v) => ramp(0.19 + 0.81 * u, v), true)
  surface('Radiator vanes', f.dark, 9, 24, (u, v) => ramp(0.19 * u, v), true)
  for (const edge of [0, 1]) {
    surface('Inner air director', f.paint, 20, 8, (u, v) => {
      const a = ramp(u, edge)
      const top = split(u, edge ? 0.936 : 0.055)
      return a.lerp(top, v).add(V(0, 0, (edge ? -0.016 : 0.008) * (1 - v) * (1 - u)))
    })
    surface('Shoulder radius', f.paint, 20, 4, (u, v) =>
      ramp(u, edge).add(V(0, 0, (edge ? -0.016 : 0.008) * v * (1 - u))),
    )
  }
  stroke('Bonnet shut line', f.seal, 0.0025, (u) => spine(u, 1), 42)
  stroke('Front joint', f.seal, 0.00215, (u) => spine(0, u), 20)
  stroke('Front joint', f.seal, 0.00215, (u) => channel(0, u), 20)
  stroke('Front joint', f.seal, 0.00215, (u) => fender(0, u), 28)
  stroke('Wing joint', f.seal, 0.0018, (u) => wall(SIDE_X, 0.87 * u), 20)
}

// The front fascia is modelled around three real apertures. This also allows
// sight lines into the two radiator ducts from low, three-quarter angles.
function prow(u: number, v: number) {
  const start = spine(0, u)
  const end = V(-2.577 + 0.078 * u ** 2, 0.346 - 0.009 * u ** 3, 0.17 * u)
  return start.lerp(end, v).add(V(-0.005 * Math.sin(PI * v), 0.011 * Math.sin(PI * v), 0))
}
const throat = (u: number, v: number) => {
  const r = 0.15 + 0.106 * (1 - v) + 0.011 * v ** 8
  const x = mix(-2.476, -2.57, v) + 0.074 * u * u
  const y = mix(0.135, 0.32, v) + 0.002 * u * u
  return V(x, y, u * r)
}
function aperture(u: number, v: number) {
  // Contract the corners onto a soft squircle. The outer upper corner of
  // the duct is broader than the other three.
  const radius = u > 0.5 ? (v > 0.5 ? 0.066 : 0.028) : v > 0.5 ? 0.015 : 0.045
  const a = Math.max(0, radius - Math.min(u, 1 - u) * 0.536)
  const b = Math.max(0, radius - Math.min(v, 1 - v) * 0.171)
  const factor = 1 / Math.max(1, Math.hypot(a, b) / radius) - 1
  const s = u + (Math.sign(u - 0.5) * a * factor) / 0.536
  const t = v + (Math.sign(v - 0.5) * b * factor) / 0.171
  const z = mix(0.315 - 0.121 * t, 0.79 - 0.014 * t, s)
  return V(
    -2.441 + 0.11 * s ** 1.35 - 0.04 * t + 0.008 * Math.sin(PI * t),
    mix(0.174 - 0.009 * s, 0.352 + 0.011 * s, t),
    z,
  )
}
function wingHeader(u: number) {
  return u < 0.61 ? channel(0, u / 0.61) : fender(0, (u - 0.61) / 0.39)
}
function returnEdge(v: number) {
  return wall(SIDE_X, 1 - v)
}
function radiators(surface: Shell, stroke: Stroke, f: Finish, mesh: T.Material) {
  const carbon = f.seal
  surface('Front tip', f.paint, 28, 20, prow, true)
  surface('Tip radius', f.paint, 28, 10, (u, v) => {
    const p = prow(u, 1).lerp(throat(u, 1), v)
    p.x -= 0.004 * Math.sin(PI * v)
    return p
  })
  surface('Central throat ceiling', carbon, 32, 4, (u, v) => throat(u, 1).add(V(0.176 * v, 0, 0)))
  surface('Central throat walls', carbon, 16, 6, (u, v) => throat(1, u).add(V(0.176 * v, 0, 0)))
  surface('Central mesh', mesh, 26, 9, (u, v) => throat(u, v).add(V(0.176, 0, 0)))
  surface('Air dam floor', carbon, 28, 6, (u, v) => throat(u, 0).add(V(0.176 * v, 0, 0)))
  surface('Front radius', f.paint, 10, 32, (u, v) => {
    const a = throat(1, v).lerp(aperture(0, v), u)
    a.x -= 0.013 * Math.sin(PI * u)
    return a
  })
  const leading = (u: number) => prow(1, 1).lerp(aperture(0, 1), u)
  surface('Pillar crown', f.paint, 12, 10, (u, v) => {
    return prow(1, 1)
      .lerp(throat(1, 1), v)
      .lerp(aperture(0, 1), u)
      .add(V(-0.013 * Math.sin(PI * u) * v - 0.004 * Math.sin(PI * v) * (1 - u), 0, 0))
  })
  const endSide = (v: number) => returnEdge((0.165 + 0.198 * v - BOTTOM) / (0.431 - BOTTOM))
  const upperWing = (u: number, v: number) => {
    const p = wingHeader(u).lerp(aperture(u, 1), v)
    const taper = smooth(0.66, 1, u)
    const rise = Math.sin(PI * v)
    p.y += 0.011 * rise
    p.x -= 0.019 * rise
    p.z += 0.014 * taper * rise
    const lateral = prow(1, v).add(leading(v).sub(prow(1, 1)))
    const ref = wingHeader(0)
      .lerp(aperture(0, 1), v)
      .add(V(-0.019 * rise, 0.011 * rise, 0))
    return p.addScaledVector(lateral.sub(ref), 1 - smooth(0, 0.135, u))
  }
  surface('Snout cheeks', f.paint, 16, 16, (u, v) => prow(1, v).lerp(upperWing(0, v), u))
  surface('Overhanging fascia', f.paint, 100, 16, upperWing)
  surface('Outboard fascia corner', f.paint, 14, 16, (u, v) => {
    const p = upperWing(1, v).lerp(wall(SIDE_X, (v * (0.431 - 0.363)) / (0.431 - BOTTOM)), u)
    return p.add(V(-0.015 * Math.sin(PI * u) * v, 0, 0.015 * Math.sin(PI * u) * v))
  })
  const outer = (u: number, v: number) =>
    aperture(1, v)
      .lerp(endSide(v), u)
      .add(V(-0.015 * Math.sin(PI * u), 0, 0.015 * Math.sin(PI * u)))
  surface('Outer bumper corner', f.paint, 14, 28, outer)
  const lower = (u: number) => V(-2.437 + 0.144 * u ** 2, BOTTOM, mix(0.291, wall(SIDE_X, 1).z, u))
  const curb = (u: number) => lower(u).add(V(0.003 * u ** 4, 0, 0))
  const lowInside = (u: number) => V(-2.475 + 0.038 * u * u, BOTTOM, 0.291 * u)
  surface('Splitter edge', carbon, 40, 4, (u, v) => curb(u).add(V(0.006 * v, -0.031 * v, -0.006 * v)))
  surface('Splitter', carbon, 40, 8, (u, v) =>
    curb(u)
      .add(V(0.006, -0.031, -0.006))
      .lerp(V(SIDE_X, 0.094, curb(u).z - 0.006), v),
  )
  surface('Undertray', carbon, 12, 8, (u, v) =>
    lowInside(u)
      .add(V(0, -0.031, 0))
      .lerp(V(SIDE_X, 0.094, 0.291 * u), v),
  )
  surface('Central splitter', carbon, 16, 4, (u, v) => lowInside(u).add(V(0, -0.031 * v, 0)))
  surface('Splitter bridge', carbon, 16, 4, (u, v) => lowInside(u).lerp(throat(u, 0), v))
  const lowCross = (u: number) =>
    u < 0.13
      ? throat(1, 0)
          .lerp(aperture(0, 0), u / 0.13)
          .add(V(-0.013 * Math.sin((PI * u) / 0.13), 0, 0))
      : u < 0.86
        ? aperture((u - 0.13) / 0.73, 0)
        : outer((u - 0.86) / 0.14, 0)
  surface('Painted lower blade', f.paint, 100, 8, (u, v) => {
    const p = curb(u).lerp(lowCross(u), v)
    const end = wall(SIDE_X, 1 - ((0.165 - BOTTOM) * v) / (0.431 - BOTTOM)).sub(
      curb(1).lerp(lowCross(1), v),
    )
    p.addScaledVector(end, u)
    return p.add(V(-0.012 * Math.sin(PI * v) * (1 - u ** 6), -0.006 * Math.sin(PI * v), 0))
  })
  surface('Splitter tip', f.paint, 4, 8, (u, v) =>
    curb(0)
      .lerp(throat(1, 0), v)
      .add(V(-0.012 * Math.sin(PI * v) * u, -0.006 * Math.sin(PI * v) * u, 0)),
  )
  const panel = (u: number, v: number) =>
    aperture(u, v).add(V(0.153 - 0.074 * u, -0.013 + 0.003 * v, -0.03 * u))
  const ring = (u: number, v: number) => aperture(u, v).lerp(panel(u, v), 0.065)
  for (const h of [0, 1]) {
    surface('Duct fillet', f.paint, 56, 4, (u, v) => aperture(u, h).lerp(ring(u, h), v))
    const transition = (u: number) => ring(u, h).lerp(panel(u, h), 0.41)
    surface('Duct return', h === 1 ? carbon : f.paint, 56, 4, (u, v) =>
      ring(u, h).lerp(transition(u), v),
    )
    surface('Duct base', carbon, 56, 4, (u, v) => transition(u).lerp(panel(u, h), v))
    surface('Duct fillet', f.paint, 26, 4, (u, v) => aperture(h, u).lerp(ring(h, u), v))
    surface('Duct inside', h === 1 ? f.paint : carbon, 26, 4, (u, v) => ring(h, u).lerp(panel(h, u), v))
  }
  surface('Radiator screens', mesh, 60, 24, panel)
  surface('Lower air deflector', carbon, 6, 9, (u, v) => {
    const a = mix(0.273, 0.07, v)
    const p = aperture(a, v).lerp(panel(a, v), 0.465)
    return p.lerp(panel(mix(0.378, 0.13, v), v), u)
  })
  stroke('Wing contour', f.paint, 0.0024, (u) => aperture(u, 1), 60)
}

function lampPoint(u: number, v: number, dy = 0) {
  const t = mix(0.049, 0.358, u)
  const vx = mix(0.295 - 0.122 * u, 0.663 + 0.118 * u, v)
  const p = fender(t, vx)
  p.y += dy
  return p
}
function roundedLamp(u: number, v: number, dy: number) {
  const d = 0.039
  const a = Math.max(0, d - Math.min(u, 1 - u) * 0.421)
  const b = Math.max(0, d - Math.min(v, 1 - v) * 0.176)
  const factor = 1 / Math.max(1, Math.hypot(a, b) / d) - 1
  return lampPoint(
    u + (Math.sign(u - 0.5) * a * factor) / 0.421,
    v + (Math.sign(v - 0.5) * b * factor) / 0.176,
    dy,
  )
}
function lampFinish() {
  const surround = mat(0x0f1216, 0.156, 0.36)
  surround.name = 'Anodised headlight surround'
  const bulbs = mat(0x486288, 0.67, 0.125)
  bulbs.name = 'Xenon bulb'
  const glass = mat(0xb8e4f5, 0.295, 0.108)
  glass.name = 'Headlight cover'
  glass.transparent = true
  glass.depthWrite = false
  glass.opacity = 0.19
  glass.map = tex(384, 224, (c) => {
    const iridescence = c.createLinearGradient(0, 0, 139, 217)
    for (const [i, color] of [
      '#88a7be',
      '#91b8dd',
      '#c3bdf5',
      '#b7e8fc',
      '#c2d9e8',
      '#a3d1df',
      '#7f9dce',
      '#aaceff',
      '#adc8da',
    ].entries())
      iridescence.addColorStop(i / 8, color)
    c.fillStyle = iridescence
    c.fillRect(0, 0, 384, 224)
  })
  glass.side = T.FrontSide
  const lens = mat(0x1a2435, 0.47, 0.19)
  lens.name = 'Xenon projector'
  const prism = mat(0x687989, 0.44, 0.28)
  prism.name = 'Fresnel lens'
  prism.map = tex(256, 128, (c) => {
    c.fillStyle = '#d1ddff'
    c.fillRect(0, 0, 256, 128)
    for (let i = 0; i < 256; i += 5) {
      c.fillStyle = '#667382'
      c.fillRect(i, 0, 2, 128)
      c.fillStyle = '#fff'
      c.fillRect(i + 2, 0, 2, 128)
    }
    const g = c.createRadialGradient(128, 70, 5, 128, 70, 124)
    g.addColorStop(0, '#ffa253cd')
    g.addColorStop(0.42, '#f1841630')
    g.addColorStop(0.87, '#65758744')
    g.addColorStop(1, '#16162730')
    c.fillStyle = g
    c.fillRect(0, 0, 256, 128)
  })
  const trim = mat(0x576170, 0.82, 0.215)
  trim.name = 'Projector trim'
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xd8ecff,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const orange = mat(0xff8509, 0.12, 0.224)
  orange.name = 'Amber repeater'
  const grille = mat(0x5e646f, 0.205, 0.504)
  grille.name = 'Radiator grille'
  grille.map = tex(1024, 256, (c) => {
    c.fillStyle = '#292b30'
    c.fillRect(0, 0, 1024, 256)
    for (const s of [-1, 1])
      for (let i = -256; i <= 1280; i += 13) {
        c.beginPath()
        c.moveTo(i, 0)
        c.lineTo(i + 256 * s, 256)
        c.lineWidth = 2.9
        c.strokeStyle = s < 0 ? '#b5bac7' : '#888781'
        c.stroke()
      }
  })
  return { surround, bulbs, lens, glass, prism, trim, glow, orange, grille }
}
function headlight(surface: Shell, stroke: Stroke, f: Finish, m: ReturnType<typeof lampFinish>) {
  // A pocket in the wing gives the glass and the reflector physical depth.
  surface(
    'Outer wing',
    f.paint,
    108,
    48,
    (t, v) => {
      const p = fender(t, v)
      const u = (t - 0.049) / 0.309
      const w = (v - 0.295 + 0.122 * u) / (0.368 + 0.24 * u)
      const longitudinal = smooth(0.175, 0.335, u) * (1 - smooth(0.775, 0.92, u))
      const lateral = smooth(0.018, 0.131, w) * (1 - smooth(0.869, 0.982, w))
      p.y -= 0.068 * longitudinal * lateral
      return p
    },
    true,
  )
  surface(
    'Black projector bucket',
    m.surround,
    56,
    28,
    (u, v) => {
      const bowl =
        smooth(0.256, 0.404, u) *
        (1 - smooth(0.766, 0.88, u)) *
        smooth(0.067, 0.19, v) *
        (1 - smooth(0.81, 0.933, v))
      return roundedLamp(u, v, 0.0035 - 0.051 * bowl)
    },
    true,
  )
  for (const side of [0, 1]) {
    stroke('Lens seal', f.seal, 0.003, (t) => roundedLamp(t, side, 0.0055), 48)
    stroke('Lens seal', f.seal, 0.003, (t) => roundedLamp(side, t, 0.0055), 30)
    stroke('Lens rim', m.trim, 0.001, (t) => roundedLamp(t, side, 0.008), 46)
  }
  // Map the recessed face into lamp coordinates. The taper seen in plan view
  // leaves room for the indicator at the tip and a large reflector above it.
  function projector(
    name: string,
    material: T.Material,
    umin: number,
    umax: number,
    depth: number,
    height: number,
    steps = 36,
  ) {
    surface(name, material, steps, 5, (u, v) => {
      const a = 2 * PI * u
      const r = mix(umin, umax, v)
      const s = 0.575 + 0.203 * Math.cos(a) * r
      const z = 0.5 + 0.364 * Math.sin(a) * r
      const curve = name === 'Xenon' ? 1 - Math.sqrt(Math.max(0, 1 - v * v)) : v
      const y = mix(depth, height, curve) + Math.cos(a) * Math.min(0.666, r) * 0.009
      return lampPoint(s, z, y)
    })
  }
  projector('Lens seat', f.seal, 0.76, 1.044, -0.024, 0.004)
  projector('Reflector rim', f.chrome, 0.915, 1, -0.008, 0.003)
  projector('Dark inner ring', m.trim, 0.774, 0.915, -0.019, -0.008)
  projector('Focusing mirror', f.chrome, 0.634, 0.774, -0.01, -0.019)
  projector('Lamp mask', m.surround, 0.57, 0.637, -0.011, -0.01)
  projector('Quartz outline', m.lens, 0.441, 0.57, -0.005, -0.011)
  projector('Xenon', m.bulbs, 0.001, 0.442, 0.01, -0.005)
  for (const k of [0, 1]) {
    surface('Headlamp reflector', m.trim, 8, 12, (u, v) => {
      const a = mix(0.342, 0.786, u)
      const b = 0.059 + 0.034 * v
      return lampPoint(a, k ? 1 - b : b, 0.005)
    })
  }
  for (let j = 0; j < 3; j++)
    projector(
      'Optic',
      m.trim,
      0.68 + j * 0.056,
      0.689 + j * 0.056,
      -0.0122 - j * 0.003,
      -0.0124 - j * 0.003,
    )
  surface(
    'Indicator optic',
    m.prism,
    17,
    22,
    (u, v) => roundedLamp(mix(0.034, 0.254, u), mix(0.048, 0.95, v), 0.006),
    true,
  )
  stroke('Light divider', m.trim, 0.003, (u) => lampPoint(0.264, u, 0.008), 14)
  for (let j = 0; j < 5; j++)
    stroke(
      'Parking lamp prism',
      m.trim,
      0.00074,
      (u) => lampPoint(0.875 + j * 0.018, mix(0.082, 0.912, u), 0.008),
      18,
    )
  surface(
    'Clear fairing',
    m.glass,
    48,
    28,
    (u, v) => {
      const pt = roundedLamp(u, v, 0.0076)
      pt.y += 0.0115 * Math.sin(PI * u) * Math.sin(PI * v)
      return pt
    },
    true,
  ).renderOrder = 5
}
export function createNose(body: T.Group, f: Finish) {
  const finish = lampFinish()
  const panel = shield()
  const glow: T.Sprite[] = []
  for (const side of [1, -1]) {
    const mirror = (p: Point) => {
      p.z *= side
      return p
    }
    const surface: Shell = (name, m, nx, ny, fn, reverse = false) =>
      patch(body, name, m, nx, ny, (u, v) => mirror(fn(u, v)), reverse !== side < 0)
    const stroke: Stroke = (name, m, radius, fn, n = 48) =>
      sweep(body, name, m, radius, (t) => mirror(fn(t)), n)
    wheelWell(surface, stroke, f)
    ventedChannel(surface, stroke, f)
    headlight(surface, stroke, f, finish)
    radiators(surface, stroke, f, finish.grille)
    const item = new T.Sprite(finish.glow)
    item.name = 'HID glare'
    item.position.copy(mirror(lampPoint(0.596, 0.5, 0.048)))
    item.scale.setScalar(0.434)
    item.visible = false
    glow.push(item)
    body.add(item)

    surface('Scuderia Ferrari', panel, 24, 20, (u, v) => {
      const p = sideAt(-0.996 + 0.094 * (u - 0.5) * side, mix(0.568, 0.683, v))
      p.z += 0.003
      return p
    })
    const sideMarker = (u: number, v: number) => {
      const angle = u * PI * 2
      const p = sideAt(-1.835 + 0.017 * Math.cos(angle) * v, 0.472 + 0.014 * Math.sin(angle) * v)
      p.z += 0.003 + 0.007 * Math.sqrt(1 - v * v)
      return p
    }
    surface('Turn repeater', finish.orange, 28, 7, sideMarker)
    stroke('Repeater bezel', f.seal, 0.0022, (t) => sideMarker(t, 1), 30)
  }
  // This rectangular badge is centred on the nose. Its projection follows
  // the convex surface instead of intersecting the paint on either side.
  patch(body, 'Nose enamel', badge(), 20, 12, (u, v) => {
    const p = prow(0.102 * Math.abs(1 - 2 * u), mix(0.709, 0.305, v))
    p.z *= Math.sign(u - 0.5)
    return p.add(V(-0.0018, 0.0021, 0))
  })
  return (lit: boolean) => {
    finish.bulbs.emissive.setHex(lit ? 0xe0f5ff : 0)
    finish.bulbs.emissiveIntensity = lit ? 6 : 1
    finish.lens.emissive.setHex(lit ? 0x839ecd : 0)
    finish.lens.emissiveIntensity = lit ? 2.24 : 1
    for (const o of glow) o.visible = lit
  }
}
