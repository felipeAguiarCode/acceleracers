import * as T from 'three'
import { V, patch, add, sweep, mat, PI, mix, tex, type Finish } from './geometry'
import { hood, span } from './profile'
import { rim } from './tail'

const START = 0.606,
  STOP = 1.965,
  W = 0.594
const level = (x: number, z: number) => {
  if (x <= 1.715) return hood(x, z)
  const p = hood(1.715, z),
    end = rim((Math.abs(z) * 0.64) / 0.802)
  const u = Math.min(1, (x - 1.715) / (end.x - 1.715))
  return V(x, mix(p.y, end.y, u) + 0.016 * Math.sin(PI * u), z)
}
export function createDeck(body: T.Group, car: T.Group, f: Finish, reduce: (g: T.Group) => void) {
  const lid = new T.Group(),
    skin = new T.Group()
  lid.name = 'Engine_lid'
  skin.name = 'Louvred deck'
  lid.position.set(START, 0.848, 0)
  lid.add(skin)
  const slats = mat(0x17191d, 0.26, 0.41),
    mesh = mat(0x060709, 0.16, 0.69)
  slats.name = 'Black engine cover vanes'
  mesh.name = 'Recessed screen'
  const surface = (
    g: T.Group,
    x1: number,
    x2: number,
    w1: number,
    w2: number,
    h = 0,
    m: T.Material = f.paint,
  ) => {
    patch(
      g,
      'Deck panel',
      m,
      48,
      18,
      (u, v) => level(mix(x1, x2, u), mix(w1, w2, v)).add(V(0, h, 0)),
      w2 > w1,
    )
  }
  // Wrap the rear wings onto the lip above the tail lights.
  for (const s of [-1, 1]) {
    patch(
      body,
      'Quarter panel crown',
      f.paint,
      114,
      34,
      (u, v) => {
        const x = mix(0.51, 1.715, u)
        return hood(x, mix(W, span(x), v) * s)
      },
      s > 0,
    )
    patch(
      body,
      'Rear wing cap',
      f.paint,
      40,
      21,
      (u, v) => {
        const outer = rim(0.66 + 0.34 * u)
        const inner = hood(1.715, mix(rim(0.66).z, span(1.715), u))
        const p = inner.lerp(outer, v)
        p.y += 0.016 * Math.sin(v * PI) * (1 - u)
        p.z *= s
        return p
      },
      s > 0,
    )
    patch(
      body,
      'Rear shelf',
      f.paint,
      52,
      26,
      (u, v) => {
        const z = mix(W, rim(0.66).z, v)
        let a = 0,
          b = 0.66
        for (let i = 0; i < 22; i++) {
          const t = (a + b) / 2
          if (rim(t).z < z) a = t
          else b = t
        }
        const p = hood(1.715, z).lerp(rim(b), u)
        p.y += 0.016 * Math.sin(PI * u)
        p.z *= s
        return p
      },
      s > 0,
    )
    sweep(body, 'Deck shut line', f.seal, 0.0045, (t) => level(mix(START, STOP, t), W * s))
    patch(body, 'Engine surround', f.dark, 50, 3, (u, v) => {
      const p = level(mix(START, STOP, u), s * W)
      p.y = mix(0.425, p.y, v)
      return p
    })
  }
  patch(body, 'Trailing edge', f.paint, 50, 17, (u, v) => {
    const z = mix(-W, W, u)
    return level(mix(STOP, rim((Math.abs(z) * 0.64) / 0.802).x, v), z)
  })
  surface(body, 0.51, START, -W, W)
  for (const x of [START, STOP])
    sweep(body, 'Engine lid joint', f.seal, 0.004, (t) => level(x, mix(-W, W, t)))
  patch(body, 'Rear firewall', f.seal, 32, 3, (u, v) =>
    level(STOP, mix(-W, W, u)).add(V(0, -0.54 * v, 0)),
  )
  // Wide red metal centre spine with a stepped matte surround and rows of louvres.
  surface(skin, START, STOP, -W, W, -0.017, mesh)
  const under = mat(0x111316, 0.04, 0.8)
  under.name = 'Underlid'
  for (const s of [-1, 1]) {
    surface(skin, START, STOP, 0.554 * s, W * s)
    surface(skin, 0.726, 1.837, 0.451 * s, 0.551 * s, 0.006, slats)
    for (let i = 0; i < 35; i++) {
      const x = 0.747 + i * 0.0311
      surface(skin, x, x + 0.014, 0.453 * s, 0.55 * s, 0.011, f.seal)
    }
    for (const z of [0.449, 0.553, 0.591]) {
      sweep(skin, 'Engine lid edge', z > 0.57 ? f.paint : f.dark, 0.005, (t) =>
        level(mix(START, STOP, t), s * z).add(V(0, 0.006, 0)),
      )
    }
    patch(skin, 'Outer frame', f.paint, 54, 2, (u, v) =>
      level(mix(START, STOP, u), W * s).add(V(0, -0.022 * v, 0)),
    )
    for (const z of [0.514, 0.281]) {
      sweep(skin, 'Inner stiffener', under, 0.012, (u) =>
        level(mix(0.63, 1.945, u), s * z).add(V(0, -0.023, 0)),
      )
    }
  }
  surface(skin, START, 0.693, -0.554, 0.554)
  surface(skin, 1.844, STOP, -0.554, 0.554)
  surface(skin, 0.693, 1.844, -0.109, 0.109, 0.024)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 24; i++) {
      const x = 0.713 + i * 0.047
      const blade = (u: number, v: number) =>
        level(x + v * 0.033, s * mix(0.108, 0.45, u)).add(
          V(0, 0.006 + 0.021 * v + 0.003 * Math.sin(PI * v), 0),
        )
      const m = i < 2 || i > 21 ? slats : f.paint
      patch(skin, 'Engine louvre', m, 14, 4, blade, s < 0)
      patch(skin, 'Rolled louvre', m, 14, 2, (u, v) => blade(u, 1).add(V(0.002 * v, -0.007 * v, 0)))
      patch(skin, 'Louvre shade', f.seal, 14, 2, (u, v) => blade(u, 0).add(V(0, -0.022 * v, 0)))
    }
    patch(skin, 'Deck spine edge', f.paint, 42, 2, (u, v) =>
      level(mix(0.693, 1.844, u), s * 0.109).add(V(0, mix(-0.017, 0.024, v), 0)),
    )
  }
  for (const x of [START, STOP, 0.693, 1.844])
    patch(skin, 'Deck roll', f.paint, 58, 3, (u, v) =>
      level(x, mix(-W, W, u)).add(V(0, mix(-0.017, x === START || x === STOP ? 0 : 0.024, v), 0)),
    )
  // Both scripts are drawn at high resolution and embedded in the exported GLB.
  function script(name: string, x: number, z: number, w: number, h: number, letter: string) {
    const m = mat(0xffffff, 0.38, 0.24)
    m.name = name
    m.alphaTest = 0.44
    m.map = tex(960, 192, (c) => {
      c.font = letter
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.fillStyle = '#0c0d0f'
      c.fillText(name, 486, 106, 926)
      c.fillStyle = '#ede7dc'
      c.fillText(name, 479, 99, 926)
      if (name === 'Ferrari') c.fillRect(180, 37, 646, 9)
    })
    patch(
      skin,
      'Rear script',
      m,
      28,
      5,
      (u, v) => level(x + h * (0.5 - v), z + w * (0.5 - u)).add(V(0, x < 1.844 ? 0.028 : 0.003, 0)),
      true,
    )
  }
  script('Ferrari', 1.715, 0, 0.201, 0.05, 'bold 190px serif')
  script('testarossa', 1.918, -0.389, 0.238, 0.047, 'italic bold 157px sans-serif')
  reduce(skin)
  skin.position.copy(lid.position).negate()
  car.add(lid)
  const rods = [-1, 1].map((s) => {
    const base = V(1.344, 0.454, 0.588 * s),
      pin = V(1.66, 0.795, 0.58 * s)
    const cyl = add(body, 'Gas strut body', new T.CylinderGeometry(0.012, 0.012, 1, 16), f.dark)
    const stem = add(body, 'Gas strut piston', new T.CylinderGeometry(0.006, 0.006, 1, 14), f.chrome)
    const g = new T.Group()
    g.name = 'Stay_' + (s > 0 ? 'L' : 'R')
    car.add(g)
    g.add(cyl, stem)
    return (angle: number) => {
      const b = pin
        .clone()
        .sub(lid.position)
        .applyAxisAngle(V(0, 0, 1), angle)
        .add(lid.position)
      const axis = b.sub(base)
      const len = axis.length()
      g.position.copy(base)
      g.quaternion.setFromUnitVectors(V(0, 1, 0), axis.normalize())
      cyl.scale.y = 0.391
      cyl.position.y = 0.1955
      stem.scale.y = Math.max(0.001, len - 0.386)
      stem.position.y = 0.386 + stem.scale.y / 2
    }
  })
  const open = (t: number) => {
    lid.rotation.z = t * 1.054
    rods.forEach((r) => r(lid.rotation.z))
  }
  open(0)
  return open
}
