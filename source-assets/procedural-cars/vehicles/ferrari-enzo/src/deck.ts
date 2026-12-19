import * as T from 'three'
import { deckEdge } from './join'
import { V, PI, mix, smooth, clamp, patch, sweep, add, mat, tex, type Finish } from './geometry'

export const crown = (x: number, z: number) => {
  const p = deckEdge(x)
  return V(x, p.y + (1 - (z / p.z) ** 2) * mix(0.018, 0.012, smooth(0.55, 1.76, x)), z)
}

const HINGE = V(0.55, 1.101, 0)
const START = 0.611,
  END = 1.665
function windowEdge(x: number) {
  // D-shaped glazing tapers behind the intake plenum.
  const bow = Math.sqrt(Math.max(0, 1 - Math.max(0, (x - 1.408) / (END - 1.408)) ** 2))
  const upper = Math.sqrt(Math.max(0, 1 - Math.max(0, (0.666 - x) / (0.666 - START)) ** 2))
  return (0.364 - 0.113 * smooth(0.694, 1.604, x)) * upper * bow + 0.048
}

function laminate() {
  const m = mat(0xffffff, 0.36, 0.36)
  m.name = 'Carbon fibre • engine cover'
  m.map = tex(128, 128, (c) => {
    c.fillStyle = '#131519'
    c.fillRect(0, 0, 128, 128)
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 16; j++) {
        c.fillStyle = (i + j) % 4 < 2 ? '#2a2c30' : '#18191c'
        c.fillRect(i * 8 + 1, j * 8, 7, 8)
      }
  })
  m.map.wrapS = m.map.wrapT = T.RepeatWrapping
  m.map.repeat.set(28, 12)
  return m
}
function getStay(car: T.Group, f: Finish, sign: number) {
  const base = V(0.985, 0.76, sign * 0.514)
  const socket = crown(1.342, 0.489 * sign).add(V(0, -0.023, 0))
  const stay = new T.Group()
  stay.name = 'Lid_stay_' + (sign > 0 ? 'L' : 'R')
  car.add(stay)
  stay.position.copy(base)
  const group = new T.Group()
  group.name = 'Gas strut'
  stay.add(group)
  const y = V(0, 1, 0),
    axis = V(0, 0, 1)
  const lower = 0.292
  add(group, 'Damper barrel', new T.CylinderGeometry(0.0104, 0.0104, lower, 16), f.dark, 0, lower / 2, 0)
  add(group, 'Collar', new T.CylinderGeometry(0.011, 0.011, 0.025, 16), f.chrome, 0, lower - 0.014, 0)
  add(group, 'Knuckle', new T.SphereGeometry(0.016, 12, 8), f.seal)
  const piston = add(stay, 'Piston', new T.CylinderGeometry(0.005, 0.005, 1, 12), f.chrome)
  const end = add(stay, 'Ball joint', new T.SphereGeometry(0.013, 12, 8), f.seal)
  return (angle: number) => {
    const p = socket.clone().sub(HINGE).applyAxisAngle(axis, angle).add(HINGE).sub(base)
    const d = p.length()
    stay.quaternion.setFromUnitVectors(y, p.normalize())
    piston.scale.y = d - lower + 0.008
    piston.position.y = (d + lower - 0.008) / 2
    end.position.y = d
  }
}
export function createDeck(car: T.Group, f: Finish, merge: (node: T.Group) => void) {
  const hinge = new T.Group()
  hinge.name = 'Engine_lid'
  const cover = new T.Group()
  cover.name = 'Glass and carbon clamshell'
  const rim = laminate()
  const glass = f.glass.clone()
  glass.side = T.DoubleSide
  glass.name = 'Engine window'
  glass.opacity = 0.264
  glass.clearcoat = 0.113
  glass.roughness = 0.19
  const border = mat(0x060709, 0.18, 0.268)
  border.name = 'Ceramic window mask'
  const mesh = mat(0xffffff, 0.34, 0.53)
  mesh.name = 'Engine extractor grille'
  mesh.map = tex(256, 64, (c) => {
    c.fillStyle = '#414448'
    c.fillRect(0, 0, 256, 64)
    c.fillStyle = '#040508'
    for (let j = 0; j < 8; j++)
      for (let i = -1; i < 33; i++) {
        c.beginPath()
        c.arc(4 + 8 * i + (j % 2) * 4, 4 + 8 * j, 3.5, 0, 2 * PI)
        c.fill()
      }
  })
  mesh.map.wrapS = mesh.map.wrapT = T.RepeatWrapping
  mesh.map.repeat.set(3.7, 1)
  const sides = [-1, 1]
  for (const s of sides) {
    const at = (x: number, z: number, h = 0) => crown(x, s * z).add(V(0, h, 0))
    const edge = (x: number) => deckEdge(x).z
    const point = (x: number) => at(x, edge(x))
    patch(
      cover,
      'Engine glazing',
      glass,
      90,
      24,
      (u, v) =>
        at(
          mix(START, END, Math.sin(u * PI * 0.5)),
          v * windowEdge(mix(START, END, Math.sin(u * PI * 0.5))),
        ),
      s > 0,
    ).renderOrder = 2
    for (const [a, b] of [
      [0.55, START],
      [START, END],
      [END, 1.76],
    ]) {
      const opening = a === START
      const lip = (u: number, v: number) => {
        const x = mix(a, b, opening ? Math.sin(u * PI * 0.5) : u)
        return at(x, mix(opening ? windowEdge(x) : 0, edge(x), v))
      }
      patch(cover, 'Fibre shell', rim, opening ? 90 : 8, 16, lip, s > 0)
      patch(
        cover,
        'Carbon underside',
        rim,
        opening ? 90 : 8,
        16,
        (u, v) => lip(u, v).add(V(0, -0.014, 0)),
        s < 0,
      )
      if (opening) {
        const gasket = (u: number) => lip(u, 0)
        patch(cover, 'Window reveal', border, 90, 1, (u, v) => gasket(u).add(V(0, -v * 0.014, 0)))
        sweep(cover, 'Engine glass seal', border, 0.0055, gasket, 90)
      } else {
        const q = b === START ? START : END
        patch(cover, 'Window lip', border, 12, 1, (u, v) => at(q, u * 0.048, -v * 0.014))
        sweep(cover, 'Engine glass seal', border, 0.0055, (u) => at(q, u * 0.048), 9)
      }
    }
    for (const x of [0.55, 1.76]) {
      patch(cover, 'Cover end', rim, 32, 1, (u, v) => at(x, edge(x) * u, -v * 0.017))
      sweep(cover, 'Rear hatch gap', f.seal, 0.0036, (u) => at(x, edge(x) * u), 36)
    }
    patch(cover, 'Cover edge', rim, 42, 1, (u, v) => point(mix(0.55, 1.76, u)).add(V(0, -v * 0.017, 0)))
    sweep(cover, 'Seam', f.seal, 0.004, (u) => point(mix(0.55, 1.76, u)))
    // A pair of long cooling chimneys, each in a rolled carbon surround.
    const vent = (u: number, v: number) => {
      const x = mix(0.641, 1.587, u)
      const width =
        (0.02 + 0.024 * Math.sin(PI * u) ** 0.74) *
        (0.28 + 0.72 * smooth(0, 0.085, u) * smooth(1, 0.886, u))
      const center = mix(0.471, 0.418, u) - 0.019 * Math.sin(PI * u)
      return at(x, center + (v * 2 - 1) * width, 0.0033)
    }
    patch(cover, 'Lid vents', mesh, 61, 8, vent, s > 0)
    for (const t of [0, 1]) {
      sweep(cover, 'Vent trim', border, 0.0055, (u) => vent(u, t))
      sweep(cover, 'Vent trim', border, 0.0055, (v) => vent(t, v), 8)
    }
    for (let i = 0; i < 8; i++) {
      const p = vent(0.084 + 0.108 * i, 0.5)
      add(cover, 'Mesh rivet', new T.SphereGeometry(0.0033, 6, 6), f.dark, p.x, p.y, p.z)
    }
    const p = crown(1.342, 0.489 * s).add(V(0, -0.017, 0))
    add(cover, 'Damper mount', new T.BoxGeometry(0.053, 0.021, 0.024), f.dark, p.x, p.y, p.z)
  }
  merge(cover)
  hinge.position.copy(HINGE)
  cover.position.copy(HINGE).multiplyScalar(-1)
  hinge.add(cover)
  car.add(hinge)
  const stays = sides.map((s) => getStay(car, f, s))
  const open = (v: number) => {
    const angle = 1.02 * clamp(v)
    hinge.rotation.z = angle
    for (const setAngle of stays) setAngle(angle)
  }
  open(0)
  return open
}
