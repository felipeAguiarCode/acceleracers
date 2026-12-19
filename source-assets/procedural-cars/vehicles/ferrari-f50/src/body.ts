import * as T from 'three'
import { V, PI, mix, smooth, add, mat, patch, sweep, tex, type Finish } from './geometry'
import {
  arch,
  waist,
  sill,
  floor,
  wall,
  edge,
  lineWidth,
  panel,
  flute,
  inletHi,
  inletLo,
  doorFront,
  doorRear,
} from './profile'
import { createDoorWindow } from './canopy'
import { createCard } from './cabin'
import { shield } from './badges'

type Reduce = (g: T.Group) => void
const LOW = 0.245
const xAt = (x0: number, h: number) => (x0 === -1 ? doorFront(h) : x0 === 0 ? doorRear(h) : x0)

export function createBody(body: T.Group, car: T.Group, f: Finish, reduce: Reduce) {
  const hinges: T.Group[] = [],
    windows: ReturnType<typeof createDoorWindow>[] = []
  const carbon = mat(0x16171a, 0.29, 0.38)
  carbon.name = 'Carbon wheel tubs'
  const tinted = f.paint.clone()
  tinted.color = f.paint.color
  tinted.name = 'Side panels'
  tinted.vertexColors = true
  const shade = (o: T.Mesh) => {
    const p = o.geometry.getAttribute('position')
    const c = []
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i)
      const k = 1 - 0.77 * smooth(0.0, 0.089, flute(x, y))
      c.push(k, k, k)
    }
    o.geometry.setAttribute('color', new T.Float32BufferAttribute(c, 3))
  }
  const sig = mat(0xe1e4e6, 0.29, 0.32)
  sig.name = 'Pininfarina script'
  sig.map = tex(512, 82, (c) => {
    c.fillStyle = '#111419'
    c.fillRect(0, 0, 512, 82)
    c.textAlign = 'center'
    c.fillStyle = '#e0d9cd'
    c.font = 'italic bold 69px serif'
    c.fillText('pininfarina', 256, 58, 474)
  })
  add(body, 'Flat floor', new T.BoxGeometry(3.908, 0.035, 1.196), f.seal, -0.05, 0.124, 0)
  add(body, 'Monocoque', new T.BoxGeometry(1.72, 0.075, 1.5), carbon, -0.165, 0.143, 0)
  for (const s of [-1, 1]) {
    const left = s > 0
    const key = left ? 'L' : 'R'
    const hinge = new T.Group(),
      d = new T.Group()
    hinge.name = 'Door_' + key
    d.name = 'Door panel'
    hinge.position.set(-0.776, 0.409, s * 0.898)
    d.position.copy(hinge.position).negate()
    hinge.add(d)
    car.add(hinge)
    hinges.push(hinge)

    const band = (root: T.Group, a: number, b: number) => {
      patch(
        root,
        'Waist strip',
        f.seal,
        90,
        4,
        (u, v) => {
          let x = mix(xAt(a, 0.52), xAt(b, 0.55), u)
          for (let i = 0; i < 4; i++) {
            const y = waist(x) - v * lineWidth(x)
            x = mix(xAt(a, y), xAt(b, y), u)
          }
          const y = waist(x) - v * lineWidth(x)
          return wall(x, y, s).add(V(0, 0, s * 0.0023))
        },
        left,
      )
    }
    // Four hinged/fixed seams meet the shoulder and follow the curved air channels.
    const sheet = (root: T.Group, a: number, b: number, steps: number) => {
      const paint = a === -1 || a === 0 ? tinted : f.paint
      const mesh = patch(
        root,
        'Flank',
        paint,
        steps,
        109,
        (u, v) => {
          let y = mix(LOW, 0.75, 1 - (1 - v) ** 1.65)
          for (let i = 0; i < 5; i++) {
            const x = mix(xAt(a, y), xAt(b, y), u)
            y = mix(LOW, edge(x), 1 - (1 - v) ** 1.65)
          }
          return panel(mix(xAt(a, y), xAt(b, y), u), y, s)
        },
        !left,
      )
      if (paint === tinted) shade(mesh)
      band(root, a, b)
    }
    const rocker = (a: number, b: number) => {
      for (const black of [true, false]) {
        const mesh = patch(
          body,
          'Side skirt',
          black ? carbon : tinted,
          Math.ceil(156 * (b - a)),
          black ? 4 : 28,
          (u, v) => {
            const x = mix(a, b, u)
            const y = black ? mix(floor(x), sill(x), v) : mix(sill(x), LOW, v)
            return panel(x, y, s)
          },
          s < 0,
        )
        if (!black) shade(mesh)
      }
      patch(body, 'Sill floor', carbon, 64, 4, (u, v) => {
        const x = mix(a, b, u),
          p = wall(x, floor(x), s)
        return p.setZ(mix(p.z, 0.589 * s, v))
      })
    }
    for (const rear of [false, true]) {
      const center = rear ? 1.29 : -1.29,
        r = rear ? 0.384 : 0.366
      const height = rear ? 0.339 : 0.327,
        lo = center - r,
        hi = center + r
      const arc = (t: number) => center - r * Math.cos(PI * t)
      patch(
        body,
        'Flared wheel arch',
        f.paint,
        136,
        38,
        (u, v) => {
          const x = arc(u),
            y = mix(arch(x), edge(x), 1 - (1 - v) ** 2)
          return wall(x, y, s)
        },
        !left,
      )
      const loop = (u: number) => {
        if (u < 0.111) return wall(lo, mix(floor(lo), height, u / 0.111), s)
        if (u > 0.889) return wall(hi, mix(height, floor(hi), (u - 0.889) / 0.111), s)
        const x = arc((u - 0.111) / 0.778)
        return wall(x, arch(x), s)
      }
      sweep(body, 'Rolled lip', f.paint, 0.0048, loop, 164)
      patch(body, 'Arch return', f.paint, 164, 2, (u, v) => loop(u).add(V(0, 0, -0.014 * s * v)))
      patch(body, 'Wheel tub', carbon, 164, 9, (u, v) => {
        const p = loop(u)
        p.z = mix(p.z - 0.013 * s, s * 0.595, v)
        return p
      })
      patch(body, 'Wheelhouse', carbon, 96, 5, (u, v) => {
        const x = arc(u)
        return V(x, mix(0.126, arch(x), v), s * 0.595)
      })
      for (const sign of [-1, 1]) {
        // The trim meets the lip and stops at the actual wheel opening.
        const track = (v: number) => {
          let a = 0,
            b = 1
          for (let i = 0; i < 21; i++) {
            const t = (a + b) * 0.5
            const x = center + sign * r * t
            if (arch(x) > waist(x) - v * lineWidth(x)) a = t
            else b = t
          }
          return center + sign * r * b
        }
        patch(body, 'Arch moulding', f.seal, 20, 4, (u, v) => {
          const x = mix(center + sign * r, track(v), u)
          return wall(x, waist(x) - v * lineWidth(x), s).add(V(0, 0, s * 0.0023))
        })
      }
    }
    rocker(-1.73, -1.656)
    rocker(-0.924, 0.906)
    rocker(1.674, 1.738)
    sheet(body, -1.73, -1.656, 10)
    sheet(body, -0.924, -1, 32)
    sheet(d, -1, 0, 168)
    sheet(body, 0, 0.906, 96)
    sheet(body, 1.674, 1.738, 13)
    for (const side of [-1, 0]) {
      const end = side === -1 ? edge(-0.77) : edge(0.43)
      const cut = (u: number) => {
        const y = mix(LOW, end, u)
        return panel(xAt(side, y), y, s)
      }
      sweep(d, 'Shut line', f.seal, 0.0034, cut, 112)
      patch(d, 'Hinge return', f.paint, 124, 5, (u, v) => {
        const p = cut(u)
        return p.setZ(mix(p.z, s * 0.727, v))
      })
      patch(body, 'Door seal', f.dark, 124, 5, (u, v) => {
        const p = cut(u)
        p.x += side === -1 ? -0.002 : 0.002
        return p.setZ(mix(p.z, s * 0.724, v))
      })
    }
    const base = (u: number) => panel(mix(doorFront(LOW), doorRear(LOW), u), LOW, s)
    sweep(d, 'Door lower gap', f.seal, 0.0037, base, 96)
    patch(d, 'Door return', f.paint, 96, 5, (u, v) => {
      const p = base(u)
      return p.setZ(mix(p.z, s * 0.728, v))
    })
    patch(body, 'Entry sill', carbon, 96, 5, (u, v) => {
      const p = base(u)
      return p.set(p.x, p.y - 0.002, mix(p.z, s * 0.675, v))
    })
    patch(d, 'Door card', f.dark, 50, 40, (u, v) => {
      const y = mix(0.246, mix(0.714, 0.747, u), v)
      return V(mix(doorFront(y), doorRear(y), u), y, s * 0.73)
    })
    add(
      body,
      'Door sill plate',
      new T.BoxGeometry(0.709, 0.006, 0.04),
      f.chrome,
      -0.259,
      0.245,
      0.76 * s,
    )
    // Dark, tapered inlet sitting in the channel behind each door.
    const scoop = (u: number, v: number) => {
      const x = 0.763 - 0.506 * u * u - (0.014 + 0.037 * v) * u
      const a = x + 0.015 * (1 - 2 * v) * Math.sin(PI * u)
      const h = Math.min(1, Math.sqrt(Math.max(0, 1 - (1 - u) ** 8))) * (1 - smooth(0.826, 1, u) * 0.98)
      const y = mix(inletLo(a) + 0.009, inletHi(a) - 0.003, 0.5 + h * (v - 0.5))
      const p = panel(a, y, s)
      return p.add(V(0, 0, s * 0.004))
    }
    patch(body, 'Radiator inlet', f.seal, 112, 42, scoop, s > 0)
    for (const v of [0, 1]) sweep(body, 'Intake edge', f.paint, 0.005, (t) => scoop(t, v), 80)
    for (let r = 0; r < 10; r++)
      sweep(
        body,
        'Duct mesh',
        carbon,
        0.0018,
        (t) => scoop(0.715 + 0.021 * r, t).add(V(0, 0, 0.002 * s)),
        28,
      )
    patch(body, 'Designer signature', sig, 24, 5, (u, v) =>
      panel(mix(0.659, 0.807, left ? u : 1 - u), 0.183 + 0.019 * v, s).add(V(0, 0, s * 0.002)),
    )
    const handle = (u: number, v: number) =>
      wall(0.298 + 0.103 * u, 0.703 + 0.029 * v, s).add(V(0, 0, s * 0.001))
    patch(d, 'Flush door pull', f.seal, 16, 4, handle)
    patch(d, 'Door handle', f.paint, 18, 4, (u, v) =>
      handle(0.034 + 0.93 * u, 0.175 + 0.74 * v).add(V(0, 0, 0.003 * s)),
    )
    const badge = shield()
    patch(body, 'Scuderia shield', badge, 22, 28, (u, v) =>
      wall(-0.923 + 0.115 * (left ? u : 1 - u), 0.524 + 0.141 * v, s).add(V(0, 0, 0.003 * s)),
    )

    createCard(d, f, s)
    windows.push(createDoorWindow(d, hinge, f, s))
    reduce(d)
  }
  return {
    tinted,
    setWindows: (t: number) => windows.forEach((slide) => slide(t)),
    openDoors: (t: number) =>
      hinges.forEach((h) => (h.rotation.y = -Math.sign(h.position.z) * 1.129 * t)),
  }
}
