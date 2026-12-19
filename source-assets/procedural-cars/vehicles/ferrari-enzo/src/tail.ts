import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  add,
  mat,
  mix,
  spline,
  patch,
  PI,
  tex,
  sweep,
  oval,
  clamp,
  haloTexture,
  smooth,
  trace,
  type Finish,
} from './geometry'

import { deckEdge, joinRear, sideRear } from './join'
import { createDeck, crown } from './deck'
function shade(name: string, color: number, metal: number, roughness: number) {
  const m = mat(color, metal, roughness)
  m.name = name
  return m
}

function block(
  parent: T.Group,
  name: string,
  m: T.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  r = 0.002,
) {
  return add(parent, name, new RoundedBoxGeometry(d, h, w, 2, r), m, x, y, z)
}

// The Cavallino is a small, bevelled casting stood off the radiator grille.
function badge(root: T.Group) {
  const prancing = new T.Shape()
  prancing.moveTo(36, 19)
  prancing.lineTo(33, 7)
  prancing.lineTo(43, 14)
  prancing.lineTo(47, 5)
  prancing.lineTo(49, 15)
  prancing.quadraticCurveTo(64, 17, 71, 13)
  prancing.lineTo(64, 20)
  prancing.lineTo(80, 22)
  prancing.lineTo(70, 25)
  prancing.quadraticCurveTo(72, 30, 82, 34)
  prancing.lineTo(75, 35)
  prancing.lineTo(85, 46)
  prancing.lineTo(78, 44)
  prancing.quadraticCurveTo(79, 58, 88, 69)
  prancing.quadraticCurveTo(95, 79, 100, 97)
  prancing.quadraticCurveTo(116, 104, 120, 122)
  prancing.bezierCurveTo(137, 115, 111, 84, 125, 60)
  prancing.quadraticCurveTo(124, 75, 130, 79)
  prancing.quadraticCurveTo(133, 68, 138, 61)
  prancing.quadraticCurveTo(133, 75, 141, 92)
  prancing.lineTo(144, 85)
  prancing.quadraticCurveTo(152, 113, 122, 130)
  prancing.bezierCurveTo(130, 148, 108, 151, 112, 160)
  prancing.lineTo(124, 167)
  prancing.quadraticCurveTo(132, 170, 127, 178)
  prancing.lineTo(121, 184)
  prancing.lineTo(117, 194)
  prancing.lineTo(108, 192)
  prancing.lineTo(111, 185)
  prancing.lineTo(117, 182)
  prancing.lineTo(120, 174)
  prancing.lineTo(99, 166)
  prancing.quadraticCurveTo(98, 161, 101, 156)
  prancing.lineTo(91, 149)
  prancing.lineTo(82, 155)
  prancing.lineTo(89, 169)
  prancing.lineTo(78, 172)
  prancing.quadraticCurveTo(64, 169, 54, 174)
  prancing.lineTo(48, 183)
  prancing.lineTo(38, 182)
  prancing.lineTo(43, 173)
  prancing.lineTo(49, 173)
  prancing.lineTo(59, 165)
  prancing.lineTo(78, 163)
  prancing.lineTo(66, 151)
  prancing.lineTo(76, 138)
  prancing.quadraticCurveTo(74, 127, 79, 118)
  prancing.quadraticCurveTo(71, 106, 60, 100)
  prancing.lineTo(51, 94)
  prancing.lineTo(39, 114)
  prancing.quadraticCurveTo(36, 117, 31, 113)
  prancing.lineTo(19, 94)
  prancing.lineTo(12, 99)
  prancing.lineTo(5, 96)
  prancing.lineTo(11, 85)
  prancing.lineTo(24, 86)
  prancing.lineTo(36, 102)
  prancing.lineTo(43, 86)
  prancing.quadraticCurveTo(40, 82, 41, 78)
  prancing.lineTo(26, 81)
  prancing.lineTo(15, 66)
  prancing.lineTo(8, 70)
  prancing.lineTo(2, 67)
  prancing.lineTo(6, 58)
  prancing.lineTo(18, 57)
  prancing.lineTo(31, 70)
  prancing.lineTo(47, 64)
  prancing.quadraticCurveTo(53, 52, 49, 42)
  prancing.lineTo(36, 47)
  prancing.lineTo(29, 46)
  prancing.lineTo(19, 54)
  prancing.lineTo(11, 53)
  prancing.lineTo(7, 45)
  prancing.lineTo(16, 39)
  prancing.lineTo(22, 30)
  prancing.lineTo(31, 24)
  prancing.lineTo(27, 24)
  prancing.lineTo(31, 20)
  prancing.lineTo(25, 19)
  prancing.closePath()
  const relief = new T.ExtrudeGeometry(prancing, {
    depth: 4.5,
    steps: 1,
    bevelThickness: 0.85,
    bevelSize: 0.77,
    bevelSegments: 2,
    curveSegments: 4,
  })
  relief
    .translate(-74, -100, 0)
    .scale(0.00047, -0.00047, 0.00047)
    .rotateY(PI * 0.5)
  const casting = relief.getAttribute('position')
  for (let i = 0; i < casting.count; i++) {
    const bow = 0.0012 * Math.sin(147 * casting.getY(i) + 87 * casting.getZ(i))
    casting.setX(i, casting.getX(i) + bow)
  }
  relief.computeVertexNormals()
  const metal = shade('Cavallino rampante', 0xebebea, 0.56, 0.21)
  metal.emissive.setHex(0x4b4b4b)
  add(root, 'Chrome prancing horse', relief, metal, 2.067, 0.696)
  const detail = shade('Cavallino engraving', 0x3c4044, 0.68, 0.28)
  oval(root, 'Cavallino eye', detail, V(2.069, 0.729, 0.019), 0.001, 0.00064, 0.0015, 8)
  trace(
    root,
    'Engraved mane',
    detail,
    0.00055,
    [V(2.069, 0.729, 0.009), V(2.069, 0.727, 0.006), V(2.069, 0.716, 0.004)],
    5,
    false,
    10,
  )
}

function screenMaterial() {
  const screen = shade('Perforated tail screen', 0xffffff, 0.15, 0.61)
  screen.envMapIntensity = 0.27
  const texture = tex(512, 256, (c) => {
    c.fillStyle = '#32363a'
    c.fillRect(0, 0, 512, 256)
    for (let j = -1; j < 18; j++) {
      for (let i = -1; i < 27; i++) {
        const x = i * 20 + (j % 2) * 10,
          y = j * 16
        const path = new Path2D()
        for (let k = 0; k <= 6; k++) {
          const theta = PI * (k / 3 + 0.5)
          path.lineTo(x + 9.1 * Math.cos(theta), y + 9.1 * Math.sin(theta))
        }
        c.fillStyle = '#85878c'
        c.fill(path)
        c.save()
        c.translate(0, 1)
        c.fillStyle = '#050608'
        c.fill(path)
        c.restore()
      }
    }
  })
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.repeat.set(2.43, 1.08)
  screen.map = texture
  return screen
}
function tailLights(root: T.Group, spoiler: T.Group, f: Finish) {
  const housing = shade('Light gasket', 0x0c0c0e, 0.33, 0.35)
  const outer = shade('Outer light guides', 0x8b0208, 0.2, 0.21)
  const inner = shade('Stop lamps', 0xad0108, 0.22, 0.19)
  const running = shade('Tail lamps', 0xd4050d, 0.16, 0.25)
  const reverse = shade('Reverse lamps', 0xc3bfb6, 0.4, 0.28)
  const signal = shade('Direction indicators', 0xe27703, 0.4, 0.26)
  const centre = shade('Centre brake light', 0x900605, 0.25, 0.22)
  const darkRed = shade('Rubin lens rib', 0x500204, 0.15, 0.21)
  for (const m of [outer, running, inner, centre, darkRed]) m.emissive.setHex(0xff0101)
  const grid = tex(256, 256, (c) => {
    c.fillStyle = '#e1e2e7'
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 256; i += 16)
      for (let j = 0; j < 256; j += 16) {
        c.fillStyle = '#fff'
        c.fillRect(i, j, 3, 16)
        c.fillRect(i, j, 16, 3)
        c.fillStyle = '#7d7f82'
        c.fillRect(i + 13, j, 3, 16)
        c.fillRect(i, j + 12, 14, 3)
        c.fillStyle = '#eeefef'
        c.fillRect(i + 5, j + 4, 5, 3)
      }
  })
  grid.wrapS = grid.wrapT = T.RepeatWrapping
  grid.repeat.set(5, 1)
  for (const m of [reverse, signal, inner, running, outer]) m.map = grid
  const halos: T.Sprite[] = []
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff0b03,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  })
  const led = shade('Stop strip optics', 0xa90405, 0.14, 0.31)
  led.emissive.setHex(0xff1506)
  block(spoiler, 'High stop mount', housing, 0.359, 0.022, 0.013, 2.064, 0.857, 0, 0.012)
  block(spoiler, 'Brake lens', centre, 0.338, 0.017, 0.008, 2.071, 0.857, 0, 0.005)
  for (let i = -12; i <= 12; i++)
    block(spoiler, 'Brake lamp segment', led, 0.009, 0.01, 0.003, 2.075, 0.857, i * 0.012, 0.001)
  for (const s of [-1, 1]) {
    for (const outboard of [false, true]) {
      const lamp = new T.Group()
      lamp.name = (s > 0 ? 'Left' : 'Right') + (outboard ? ' outer lamp' : ' inner lamp')
      lamp.position.set(outboard ? 1.969 : 1.99, 0.778, s * (outboard ? 0.875 : 0.724))
      lamp.rotation.y = -s * (outboard ? 0.138 : 0.076)
      lamp.rotation.z = 0.046
      lamp.scale.set(1, 0.862, 0.862)
      root.add(lamp)
      const lens = (name: string, m: T.Material, profile: number[][]) => {
        const path = profile.map(([x, r]) => new T.Vector2(r, x))
        return add(lamp, name, new T.LatheGeometry(path, 62).rotateZ(-PI * 0.5), m)
      }
      lens('Tubular lamp housing', outer, [
        [-0.195, 0.02],
        [-0.148, 0.052],
        [-0.096, 0.07],
        [-0.072, 0.076],
        [-0.045, 0.078],
        [-0.022, 0.08],
        [0.013, 0.08],
        [0.018, 0.075],
        [0.012, 0.066],
        [0.002, 0],
      ])
      lens('Outer seal', housing, [
        [0.013, 0.08],
        [0.019, 0.079],
        [0.021, 0.078],
        [0.022, 0.073],
        [0.02, 0.071],
      ])
      lens('Sealed lens edge', outer, [
        [0.013, 0.073],
        [0.023, 0.074],
        [0.026, 0.072],
        [0.027, 0.068],
      ])
      lens('Braking ring', inner, [
        [0.027, 0.068],
        [0.029, 0.066],
        [0.031, 0.058],
        [0.032, 0.055],
      ])
      lens('Running light ring', running, [
        [0.032, 0.055],
        [0.033, 0.051],
        [0.034, 0.039],
        [0.034, 0.036],
      ])
      lens('Centre reflector', outboard ? signal : reverse, [
        [0.032, 0.034],
        [0.035, 0.033],
        [0.037, 0.027],
        [0.038, 0.018],
        [0.039, 0.003],
        [0.039, 0],
      ])
      for (const [r, x] of [
        [0.036, 0.034],
        [0.054, 0.032],
        [0.067, 0.028],
        [0.072, 0.026],
      ]) {
        add(lamp, 'Fresnel ring', new T.TorusGeometry(r, 0.00085, 6, 48).rotateY(PI * 0.5), darkRed, x)
      }
      for (const r of [0.013, 0.022, 0.031]) {
        add(
          lamp,
          'Crystal ring',
          new T.TorusGeometry(r, 0.00067, 5, 38).rotateY(PI * 0.5),
          f.chrome,
          0.039 - 0.005 * (r / 0.033) ** 2,
        )
      }
      add(lamp, 'Lens bezel', new T.TorusGeometry(0.034, 0.0014, 7, 48).rotateY(PI * 0.5), f.seal, 0.034)
      for (const a of [-1, 1]) {
        oval(lamp, 'Reflector screw', f.chrome, V(0.035, 0.0001, 0.049 * a), 0.0008, 0.0016, 0.0016, 10)
      }
      const flare = new T.Sprite(glow)
      flare.name = 'Stop lamp glow'
      flare.position.set(0.042, 0, 0)
      // Bring the halo toward the eye in screen space. Its centre stays on
      // the lens and it can still be occluded by the wing or the body.
      const source = V(0, 0, 0),
        toEye = V(0, 0, 0),
        normal = V(0, 0, 0)
      flare.onBeforeRender = (_renderer, _scene, camera) => {
        source.copy(flare.position).applyMatrix4(lamp.matrixWorld)
        toEye.setFromMatrixPosition(camera.matrixWorld).sub(source).normalize()
        normal.set(1, 0, 0).transformDirection(lamp.matrixWorld)
        const front = smooth(0.045, 0.36, normal.dot(toEye))
        const size = front * flare.scale.x
        flare.matrixWorld.makeScale(size, size, 1).setPosition(source.addScaledVector(toEye, 0.075))
      }
      lamp.add(flare)
      halos.push(flare)
    }
  }
  return (brake: boolean, on: boolean) => {
    outer.emissiveIntensity = brake ? 0.84 : on ? 0.26 : 0.018
    inner.emissiveIntensity = brake ? 2.12 : on ? 0.18 : 0.018
    running.emissiveIntensity = brake ? 1.45 : on ? 0.64 : 0.023
    darkRed.emissiveIntensity = brake ? 0.51 : on ? 0.154 : 0.012
    centre.emissiveIntensity = brake ? 1.5 : 0.025
    led.emissiveIntensity = brake ? 4 : 0.078
    glow.opacity = brake ? 0.43 : on ? 0.131 : 0
    for (const light of halos) {
      light.visible = brake || on
      light.scale.setScalar(brake ? 0.39 : 0.305)
    }
  }
}

// The return is divided at the crease of the bumper. The outermost
// cross section is shared with the rear quarters all the way to the floor.
const END = 0.921
const TOP = 0.736
const CORNER = 0.099
const REAR_PROFILE = [
  [0.155, 2.038],
  [0.192, 2.058],
  [0.264, 2.085],
  [0.374, 2.105],
  [0.468, 2.119],
  [0.533, 2.124],
  [0.555, 2.12],
  [0.571, 2.109],
  [0.586, 2.089],
  [0.6, 2.064],
  [0.626, 2.036],
  [0.7, 1.996],
  [0.736, 1.98],
]
const LOWER = [
  [0, 0.374],
  [0.27, 0.374],
  [0.58, 0.374],
  [0.636, 0.366],
  [0.667, 0.339],
  [0.693, 0.277],
  [0.715, 0.204],
  [0.731, 0.175],
  [0.754, 0.166],
  [0.86, 0.166],
  [END, 0.163],
]
const UPPER = [
  [0, 0.765],
  [0.449, 0.774],
  [0.594, 0.774],
  [0.629, 0.763],
  [0.658, 0.724],
  [0.709, 0.715],
  [0.83, 0.716],
  [0.902, 0.729],
  [END, TOP],
]
const low = (z: number) => spline(LOWER, z)
const high = (z: number) => spline(UPPER, z)
const outletDistance = (z: number, y: number) =>
  Math.hypot(Math.max(0, Math.abs(z - 0.81) - 0.041), y - 0.28)
const grilleRadius = (v: number) => 0.634 - 0.044 * (1 - Math.sqrt(1 - (1 - smooth(0, 0.52, v)) ** 2))
const surface = (z: number, y: number) => {
  const shell = spline(REAR_PROFILE, Math.min(y, TOP)) - 0.033 * z * z - 0.008 * smooth(0.87, 0.957, z)
  const plateDepth =
    0.071 * smooth(0.326, 0.273, z + (0.028 * (0.55 - y)) / 0.18) * smooth(0.556, 0.518, y)
  const pipeDepth = 0.068 * smooth(0.061, 0.037, outletDistance(z, y))
  const inset = 0.044 * smooth(0.654, 0.586, z) * smooth(0.586, 0.666, y)
  return shell - plateDepth - pipeDepth - inset
}
const mirror = (p: T.Vector3, s: number) => {
  p.z *= s
  return p
}
const tip = (z: number, y: number, s: number) => V(surface(z, y), y, s * z)
const outer = (y: number) => sideRear((TOP - y) / (TOP - 0.155))
const corner = (t: number, v: number, s: number) => {
  const y = mix(low(END), TOP, v)
  const end = tip(END, y, s)
  const side = outer(mix(0.155, TOP, v))
  const q = (t * PI) / 2
  return V(
    end.x - CORNER * (1 - Math.cos(q)),
    mix(y, side.y, t),
    s * mix(END, side.z - 0.014, Math.sin(q)),
  )
}
const side = (u: number, v: number, s: number) => {
  const a = sideRear(1 - v)
  const p = mirror(a, s).lerp(corner(1, v, s), u)
  p.z += s * 0.003 * Math.sin(PI * u)
  return p
}
function createBody(root: T.Group, f: Finish) {
  for (const s of [-1, 1]) {
    const fascia = (u: number, v: number) => {
      const z = END * u
      return tip(z, mix(low(z), high(z), v), s)
    }
    patch(root, 'Rear valance', f.paint, 146, 68, fascia, s > 0)
    patch(root, 'Quarter return', f.paint, 23, 68, (u, v) => corner(u, v, s), s > 0)
    patch(root, 'Bumper corner', f.paint, 17, 68, (u, v) => side(u, v, s), s < 0)
    // Separate upper skin from the tall part of the wheel arches.
    // End of each shoulder folds around the top of a tail lamp.
    const top = (u: number, v: number) => {
      const width = deckEdge(1.76).z
      const z = mix(0, 0.977, v)
      const a = z <= width ? crown(1.76, z) : joinRear((z - width) / (0.977 - width))
      const b = z <= END ? tip(z, high(z), 1) : corner((z - END) / (0.977 - END), 1, 1)
      const bend = smooth(0.584, 0.718, z)
      const drop = smooth(0.69, 0.91, u)
      const p = a.clone().lerp(b, u)
      const flat = 1 - smooth(0.889, 0.977, z)
      p.y = mix(a.y, b.y, mix(smooth(0, 1, u), drop, 0.22 * bend))
      p.y += 0.015 * Math.sin(PI * u) * (1 - bend) * flat
      if (z > 0.891) {
        const edge = side(u, 1, 1)
        p.y = mix(p.y, edge.y, 0.42 * Math.sin(PI * u) * smooth(0.891, 0.977, z))
        p.z = mix(p.z, edge.z, smooth(0.949, 0.977, z) * Math.min(1, 25 * u, 25 * (1 - u)))
      }
      return mirror(p, s)
    }
    patch(root, 'Rear shoulders', f.paint, 36, 104, top, s > 0)
    // Rounded body lip under each projecting circular light.
    for (const outboard of [true, false]) {
      const z = outboard ? 0.875 : 0.724
      const x = outboard ? 1.969 : 1.99
      const socket = (u: number, v: number) => {
        const a = mix(PI * 1.14, PI * 1.86, u)
        const r = 0.071 + 0.005 * v
        const y = 0.778 + r * Math.sin(a)
        const width = z + r * Math.cos(a)
        const q = V(x - 0.021 - 0.006 * Math.cos(a), y, s * width)
        return q.lerp(V(x - 0.097, 0.747 + (y - 0.748) * 0.77, s * width), v)
      }
      patch(root, 'Lamp scallop', f.paint, 33, 7, socket)
      sweep(root, 'Lens joint', f.seal, 0.0026, (t) => socket(t, 0), 36)
    }
    sweep(root, 'Shoulder shutline', f.seal, 0.0033, (u) => top(0, mix(0.608 / 0.977, 1, u)))

    // Two undercuts flank the plate recess.
    const trim = (z: number, v: number) => {
      const p = tip(z, low(z), s)
      const height = mix(0.028, 0.043, smooth(0.697, 0.748, z))
      return p.add(V(v * 0.001, -v * height, 0))
    }
    patch(root, 'Diffuser lip', f.dark, 110, 5, (u, v) => trim(END * u, v), s > 0)
    sweep(root, 'Diffuser rim', f.dark, 0.006, (u) => trim(END * u, 0.177), 93)
    for (const c of [false, true]) {
      patch(
        root,
        'Outer return lip',
        f.dark,
        21,
        3,
        (u, v) => {
          const p = c ? corner(u, 0, s) : side(u, 0, s)
          return p.add(V(0, -0.043 * v, 0))
        },
        s > 0 === c,
      )
    }
    // Dark floor transitions to the exit of the two Venturi tunnels.
    const tunnel = (u: number, v: number) => {
      const z = END * u
      const p = trim(z, 1)
      const foot = V(1.76, mix(0.102, 0.112, u), s * z)
      const rise = smooth(0, 0.38, v) * 0.23 + 0.77 * v ** 1.4
      return foot.lerp(p, rise).add(V(0, -0.047 * Math.sin(PI * v) * smooth(0.76, 0.616, z), 0))
    }
    patch(root, 'Venturi tunnels', f.seal, 92, 16, tunnel, s < 0)
    for (const edge of [0, 1]) {
      const boundary = (u: number) => {
        const p = edge ? corner(u, 0, s) : side(u, 0, s)
        return p.add(V(0, -0.043, 0))
      }
      patch(root, 'Corner floor', f.seal, 20, 2, (u, v) => boundary(u).lerp(V(1.76, 0.112, s * END), v))
    }
    // Thin vertical fins leave the tunnels open to the road.
    for (const i of [0, 1]) {
      const z = i ? 0.426 : 0.163
      const fin = (u: number, v: number) => {
        const x = mix(1.768, surface(z, low(z)) - 0.003, u)
        const y = mix(0.105, 0.35, u ** 1.4)
        return V(
          x,
          mix(0.1 + (1 - u) * 0.009, y, v),
          s * (z - (i ? 0 : 0.084 * (1 - v)) - 0.017 * (1 - u)),
        )
      }
      patch(root, 'Vertical diffuser fin', f.dark, 21, 11, fin)
      sweep(root, 'Fin edge', f.dark, 0.004, (t) => fin(1, t), 14)
      sweep(root, 'Fin floor', f.dark, 0.004, (t) => fin(t, 0), 20)
    }
    patch(root, 'Diffuser centre floor', f.dark, 15, 5, (u, v) =>
      V(mix(1.762, 2.1, u), 0.101, s * 0.083 * v),
    )
  }
}

function grille(root: T.Group, f: Finish) {
  const screen = screenMaterial()
  for (const s of [-1, 1]) {
    const screenPoint = (u: number, v: number) => {
      const z = u * grilleRadius(v)
      const y = mix(0.634 + 0.016 * (z / 0.634) ** 2, 0.803, v)
      return V(2.06 - 0.082 * z * z, y, s * z)
    }
    const lining = (u: number, v: number) => {
      const p = screenPoint(u, v)
      return p.add(V(-0.125, 0, 0))
    }
    patch(root, 'Tail screen', screen, 68, 18, screenPoint, s > 0)
    for (const t of [0, 1]) {
      patch(root, 'Screen duct', f.dark, 46, 3, (u, v) => screenPoint(u, t).lerp(lining(u, t), v))
      sweep(root, 'Grille seal', f.seal, 0.006, (u) => screenPoint(u, t))
      sweep(root, 'Return flange', f.paint, 0.0076, (u) =>
        screenPoint(u, t).add(V(-0.002, t ? 0.008 : -0.008, 0)),
      )
    }
    patch(root, 'Grille surround', f.paint, 28, 7, (u, v) => {
      const p = screenPoint(1, u)
      const q = V(1.968, 0.601 + 0.171 * u, s * 0.677)
      return p.lerp(q, v)
    })
    sweep(root, 'Grille rebate', f.seal, 0.006, (u) => screenPoint(1, u))
    // Heat screen inside the centre channel
    const central = (u: number, v: number) => V(2.099, 0.16 + v * 0.187, s * u * mix(0.071, 0.15, v))
    const mesh = screen.clone()
    mesh.map = mesh.map!.clone()
    mesh.map.repeat.set(0.56, 1.25)
    mesh.name = 'Gearbox mesh'
    mesh.map.needsUpdate = true
    patch(root, 'Gearbox grille', mesh, 30, 17, central, s > 0)
    sweep(root, 'Grille surround', f.dark, 0.014, (u) => central(1, u))
    sweep(root, 'Grille surround', f.dark, 0.013, (u) => central(u, 0))
    patch(root, 'Diffuser center', f.dark, 15, 5, (u, v) => V(2.1, 0.101 + 0.059 * v, s * 0.079 * u))
    patch(root, 'Diffuser center return', f.dark, 18, 4, (u, v) =>
      V(mix(1.77, 2.101, u), 0.101 + v * 0.057, s * 0.079),
    )
    patch(root, 'Gearbox taper', f.dark, 12, 8, (u, v) =>
      central(1, u).lerp(V(2.026, mix(0.101, 0.353, u), s * (0.084 + u * 0.078)), v),
    )
  }
  badge(root)
}
function exhausts(root: T.Group, f: Finish) {
  const metal = shade('Inconel exhaust', 0xbdb8ae, 0.91, 0.196)
  const edge = shade('Rolled steel lip', 0xc8c3b9, 0.82, 0.22)
  const soot = shade('Exhaust soot', 0x050406, 0.06, 0.91)
  const sidelight = shade('Rear reflectors', 0x8b0205, 0.19, 0.28)
  sidelight.emissive.setHex(0x510406)
  for (const s of [-1, 1]) {
    const inset = (u: number, v: number) => {
      const theta = 2 * PI * u
      const z = 0.81 + v * (0.041 * Math.tanh(14 * Math.cos(theta)) + 0.054 * Math.cos(theta))
      const y = 0.28 + 0.054 * v * Math.sin(theta)
      return V(2.048 - 0.02 * z * z, y, s * z)
    }
    patch(root, 'Exhaust pocket', soot, 64, 8, inset)
    sweep(root, 'Black tip frame', f.seal, 0.004, (u) => inset(u, 1), 72)
    for (const z of [0.769, 0.851]) {
      const x = 2.093 - 0.04 * z * z
      const path = [
        [-0.126, 0.034],
        [-0.03, 0.037],
        [-0.003, 0.037],
        [0, 0.037],
        [0.001, 0.0365],
        [0, 0.033],
        [-0.01, 0.032],
        [-0.069, 0.031],
      ]
      const geometry = new T.LatheGeometry(
        path.map(([x, r]) => new T.Vector2(r, x)),
        54,
      ).rotateZ(-PI / 2)
      add(root, 'Chrome tip', geometry, metal, x, 0.28, s * z)
      add(
        root,
        'Rolled rim',
        new T.TorusGeometry(0.035, 0.00145, 8, 56).rotateY(PI / 2),
        edge,
        x,
        0.28,
        s * z,
      )
      add(
        root,
        'Dark pipe',
        new T.CylinderGeometry(0.032, 0.032, 0.046, 48).rotateZ(PI / 2),
        soot,
        x - 0.039,
        0.28,
        s * z,
      )
    }
    const h = 0.468,
      z = 0.585
    const r = surface(z, h)
    for (const [x, w, t, m] of [
      [r, 0.143, 0.036, f.dark],
      [r + 0.003, 0.136, 0.03, sidelight],
    ] as const) {
      const p = block(root, 'Rear reflector', m, w, t, 0.007, x, h, s * z)
      p.rotation.y = -0.041 * s
    }
    const mark = side(0.525, 0.586, s)
    block(
      root,
      'Side reflector',
      sidelight,
      0.006,
      0.021,
      0.14,
      mark.x,
      mark.y,
      mark.z + 0.003 * s,
    ).rotation.y = 0.128 * s
  }
}

function plate(root: T.Group, f: Finish) {
  const m = shade('Enzo Ferrari • identification', 0xffffff, 0.25, 0.274)
  m.map = tex(1024, 256, (c) => {
    c.fillStyle = '#07080a'
    c.fillRect(0, 0, 1024, 256)
    c.strokeStyle = '#757578'
    c.lineWidth = 4
    c.beginPath()
    c.roundRect(8, 8, 1008, 240, 12)
    c.stroke()
    c.save()
    c.translate(89, 52)
    c.transform(1, 0, -0.29, 1, 48, 0)
    const bright = c.createLinearGradient(0, 0, 0, 144)
    bright.addColorStop(0, '#fff')
    bright.addColorStop(0.51, '#e1e1d9')
    bright.addColorStop(1, '#b2b0b0')
    c.fillStyle = bright
    c.fill(
      new Path2D(
        'M0 0H230L214 28H0Z M0 49H193L173 77H32V104H153L133 132H0Z M253 0H298L374 81V0H409V132H368L287 51V132H253Z M430 0H629V30L492 104H628V132H428V101L566 28H430Z',
      ),
    )
    c.beginPath()
    c.roundRect(649, 0, 170, 132, 32)
    c.fill()
    c.fillStyle = '#07080a'
    c.beginPath()
    c.roundRect(684, 28, 100, 76, 10)
    c.fill()
    c.restore()
    for (const [i, m] of ['#009346', '#fff', '#ce2520'].entries()) {
      c.fillStyle = m
      c.fillRect(318 + i * 122, 208, 122, 7)
    }
    for (const x of [42, 982])
      for (const y of [36, 220]) {
        c.fillStyle = '#54565c'
        c.beginPath()
        c.arc(x, y, 7, 0, 2 * PI)
        c.fill()
      }
  })
  block(root, 'Number plate mount', f.seal, 0.481, 0.124, 0.009, 2.048, 0.446, 0, 0.0036)
  block(root, 'Plate frame', f.chrome, 0.474, 0.117, 0.006, 2.054, 0.446, 0, 0.0025)
  add(root, 'Enzo', new T.PlaneGeometry(0.469, 0.113).rotateY(PI / 2), m, 2.058, 0.446, 0)
  for (const s of [-1, 1]) {
    block(root, 'Plate lamp mount', f.dark, 0.019, 0.058, 0.022, 2.049, 0.454, s * 0.252)
    block(root, 'Plate lamp', f.chrome, 0.008, 0.048, 0.008, 2.061, 0.454, s * 0.249)
  }
}

function createWing(body: T.Group, car: T.Group, f: Finish) {
  const lift = new T.Group()
  const wing = new T.Group()
  lift.name = 'Rear_Wing'
  wing.name = 'Variable aerofoil'
  const hinge = V(1.822, 0.828, 0)
  const shape = (u: number, v: number, top: boolean) => {
    const z = (2 * v - 1) * 0.639
    const x = mix(1.763, 2.067 - 0.073 * z * z, u)
    const y = 0.855 + 0.028 * u - 0.047 * z * z + 0.004 * Math.sin(PI * u)
    const thick = 0.026 + 0.022 * smooth(0.04, 0.62, u)
    return V(x, y - (top ? 0 : thick), z)
  }
  for (const top of [true, false])
    patch(wing, 'Spoiler blade', f.paint, 31, 62, (u, v) => shape(u, v, top), top)
  for (const h of [0, 1]) {
    patch(
      wing,
      'Wing edges',
      f.paint,
      45,
      4,
      (u, v) => shape(h, u, true).lerp(shape(h, u, false), v),
      h === 0,
    )
    patch(
      wing,
      'End cap',
      f.paint,
      31,
      4,
      (u, v) => shape(u, h, true).lerp(shape(u, h, false), v),
      h === 1,
    )
    sweep(wing, 'Aerofoil radius', f.paint, 0.0037, (t) => shape(t, h, true), 24)
    sweep(wing, 'Aerofoil edge', f.paint, 0.0042, (t) => shape(h, t, true), 44)
  }
  // The production car uses a small movable lip over the rear grille.
  // This mechanism deliberately stays separate from the central V12 cover.
  patch(
    body,
    'Spoiler pocket',
    f.dark,
    26,
    48,
    (u, v) => {
      const p = shape(u, v, false)
      const q = crown(1.76, p.z)
      return V(mix(q.x, p.x, u), mix(q.y - 0.015, 0.79, u), p.z)
    },
    true,
  )
  for (const s of [-1, 1]) {
    block(wing, 'Wing carrier', f.dark, 0.029, 0.105, 0.024, 1.897, 0.782, 0.497 * s)
    block(body, 'Actuator housing', f.seal, 0.061, 0.085, 0.116, 1.883, 0.764, 0.493 * s)
  }
  const logo = shade('Ferrari • rear script', 0xffffff, 0.36, 0.25)
  logo.alphaTest = 0.398
  logo.map = tex(768, 162, (c) => {
    c.fillStyle = '#ebebed'
    c.font = 'bold 156px serif'
    c.textAlign = 'center'
    c.fillText('Ferrari', 384, 142, 727)
    c.fillRect(155, 35, 514, 8)
  })
  patch(wing, 'Ferrari lettering', logo, 26, 9, (u, v) => {
    const p = shape(mix(0.511, 0.346, v), mix(0.58, 0.42, u), true)
    return p.add(V(0, 0.0018, 0))
  })
  lift.position.copy(hinge)
  wing.position.copy(hinge).multiplyScalar(-1)
  lift.add(wing)
  car.add(lift)
  const setWing = (v: number) => {
    const t = clamp(v)
    lift.position.copy(hinge).add(V(0.009 * t, 0.027 * t, 0))
    lift.rotation.z = 0.216 * t
  }
  return { wing, setWing }
}

export function createTail(body: T.Group, car: T.Group, f: Finish, merge: (node: T.Group) => void) {
  const panel = new T.Group()
  panel.name = 'Enzo rear bumper'
  body.add(panel)
  createBody(panel, f)
  grille(panel, f)
  exhausts(panel, f)
  plate(panel, f)
  const { wing, setWing } = createWing(body, car, f)
  const lamps = tailLights(panel, wing, f)
  const lights = (on: boolean, brake: boolean) => lamps(brake, on)
  lights(false, false)
  merge(wing)
  const openHood = createDeck(car, f, merge)
  return { lights, openHood, setWing }
}
