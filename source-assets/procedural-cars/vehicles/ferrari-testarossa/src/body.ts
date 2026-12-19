import * as T from 'three'
import { V, mix, add, mat, patch, oval, sweep, smooth, tex, trace, PI, type Finish } from './geometry'
import { arch, crease, depth, halfInlet, edge, panel, sills, skirt, wall, width } from './profile'
import { createCard } from './cabin'
import { createDoorWindow } from './canopy'

export const A = -0.805,
  B = 0.51
type Link = (group: T.Group) => void
export function createBody(body: T.Group, car: T.Group, f: Finish, reduce: Link) {
  const hinges: T.Group[] = [],
    windows: ReturnType<typeof createDoorWindow>[] = []
  const duct = mat(0x360806, 0.27, 0.46),
    plug = mat(0x16181a, 0.2, 0.65)
  duct.name = 'Side radiator shadow'
  plug.name = 'Intake matrix'
  add(body, 'Floor pan', new T.BoxGeometry(3.73, 0.055, 1.126), f.seal, 0, 0.157, 0)
  add(body, 'Cabin floor', new T.BoxGeometry(1.69, 0.049, 1.526), f.dark, -0.146, 0.15, 0)
  const tinted = f.paint.clone()
  tinted.name = 'Intake paint'
  tinted.color = f.paint.color
  tinted.vertexColors = true
  const enamel = tinted.clone()
  enamel.color = f.paint.color
  enamel.name = 'Intake vanes'
  enamel.clearcoat = 0.205
  enamel.roughness = 0.446
  enamel.clearcoatRoughness = 0.245
  const shade = (obj: T.Mesh) => {
    const pos = obj.geometry.getAttribute('position')
    const colors = []
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = Math.abs(pos.getZ(i)),
        d = width(x, y) - z
      const ao = 1 - 0.79 * smooth(0.001, 0.111, d) - 0.13 * smooth(0.109, 0.16, d)
      colors.push(ao, ao, ao)
    }
    obj.geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  }
  const marker = mat(0xf06802, 0.18, 0.27)
  marker.name = 'Amber wing repeater'
  for (const s of [-1, 1]) {
    const skirtLine = (x: number) => skirt(x) + 0.023
    const left = s > 0
    const hinge = new T.Group(),
      d = new T.Group()
    hinge.name = 'Door_' + (left ? 'L' : 'R')
    d.name = 'Door panel'
    hinge.position.set(A, 0.36, 0.871 * s)
    d.position.copy(hinge.position).negate()
    hinge.add(d)
    car.add(hinge)
    hinges.push(hinge)
    // The wing wraps the tyres and returns into a black inner wheel housing.
    for (const rear of [false, true]) {
      const x0 = rear ? 1.275 : -1.275,
        r = rear ? 0.38 : 0.365
      const center = rear ? 0.336 : 0.323,
        lo = x0 - r,
        hi = x0 + r
      const cap = (u: number) => x0 - r * Math.cos(PI * u)
      patch(
        body,
        'Wheel arch',
        f.paint,
        120,
        24,
        (u, v) => {
          const x = cap(u),
            y = mix(arch(x), edge(x), 1 - (1 - v) ** 2)
          return wall(x, y, s)
        },
        s < 0,
      )
      const well = (u: number) => {
        if (u < 0.14) return wall(lo, mix(sills(lo), center, u / 0.14), s)
        if (u > 0.86) return wall(hi, mix(center, sills(hi), (u - 0.86) / 0.14), s)
        const x = cap((u - 0.14) / 0.72)
        return wall(x, arch(x), s)
      }
      patch(body, 'Rolled arch', f.paint, 140, 3, (u, v) => {
        const p = well(u)
        p.z -= v * s * 0.016
        return p
      })
      sweep(body, 'Wheel arch lip', f.paint, 0.0057, well, 144)
      patch(body, 'Wheel arch liner', f.seal, 140, 2, (u, v) => {
        const p = well(u)
        p.z = mix(p.z - 0.015 * s, 0.548 * s, v)
        return p
      })
      patch(body, 'Wheel well back', f.seal, 64, 2, (u, v) => {
        const x = cap(u)
        return V(x, mix(0.146, arch(x), v), s * 0.548)
      })
      for (const [a, b] of rear
        ? [
            [B, lo],
            [hi, 1.715],
          ]
        : [
            [-1.745, lo],
            [hi, A],
          ]) {
        sheet(body, a, b, false)
      }
    }

    function sheet(root: T.Group, a: number, b: number, isDoor: boolean) {
      const count = Math.max(18, Math.ceil((b - a) * 132))
      patch(
        body,
        'Rocker trim',
        f.dark,
        count,
        7,
        (u, v) => {
          const x = mix(a, b, u)
          return wall(x, mix(sills(x), skirt(x), v), s)
        },
        s < 0,
      )
      patch(body, 'Rocker return', f.seal, count, 2, (u, v) => {
        const x = mix(a, b, u),
          p = wall(x, sills(x), s)
        p.z = mix(p.z, 0.542 * s, v)
        return p
      })
      patch(
        body,
        'Sill',
        f.paint,
        count,
        4,
        (u, v) => {
          const x = mix(a, b, u)
          return wall(x, mix(skirt(x), skirtLine(x), v), s)
        },
        s < 0,
      )
      if (isDoor || a === B) {
        // Align the tessellation to the curled upper and lower edges of the intake.
        shade(
          patch(
            root,
            'Intake bowl',
            tinted,
            count,
            96,
            (u, v) => {
              const x = mix(a, b, u),
                h = Math.max(0.031, halfInlet(x))
              const lo = 0.499 - h,
                hi = 0.499 + h
              let y: number
              if (v < 0.25) y = mix(skirtLine(x), lo, 4 * v)
              else if (v < 0.375) y = lo + 0.029 * (v - 0.25) * 8
              else if (v < 0.625) y = mix(lo + 0.029, hi - 0.029, (v - 0.375) * 4)
              else if (v < 0.75) y = hi - 0.029 * (0.75 - v) * 8
              else y = mix(hi, edge(x), 1 - (4 * (1 - v)) ** 2)
              return panel(x, y, s)
            },
            s < 0,
          ),
        )
      } else {
        patch(
          root,
          'Quarter panel',
          f.paint,
          count,
          56,
          (u, v) => {
            const x = mix(a, b, u),
              y = mix(skirtLine(x), edge(x), 1 - (1 - v) ** 1.8)
            return wall(x, y, s)
          },
          s < 0,
        )
      }
      if (a < -0.65 || b > 0.78) {
        sweep(
          root,
          'Coach line',
          f.seal,
          0.0056,
          (t) => {
            const x = mix(a, b, t),
              p = panel(x, crease(x), s)
            if (depth(x, p.y) > 0.001) p.z -= s * 0.012
            return p
          },
          count,
        )
      }
      sweep(body, 'Black skirt seam', f.seal, 0.003, (t) => {
        const x = mix(a, b, t)
        return wall(x, skirt(x), s)
      })
    }
    sheet(d, A, B, true)
    const doorEdge = (p: T.Vector3, v: number) => V(p.x, p.y, mix(p.z, 0.729 * s, v))
    for (const x of [A, B]) {
      const line = (u: number) => panel(x, mix(skirtLine(x), edge(x), u), s)
      patch(d, 'Door hem', f.paint, 80, 3, (u, v) => doorEdge(line(u), v))
      patch(body, 'Door shut', f.dark, 80, 3, (u, v) => {
        const p = doorEdge(line(u), v)
        p.x += 0.002 * (x === A ? -1 : 1)
        return p
      })
      sweep(d, 'Door gap', f.seal, 0.0038, line, 78)
    }
    const lower = (t: number) => {
      const x = mix(A, B, t)
      return wall(x, skirtLine(x), s)
    }
    patch(d, 'Door return', f.paint, 68, 2, (u, v) => doorEdge(lower(u), v))
    patch(d, 'Door lining back', f.dark, 64, 6, (u, v) => {
      const x = mix(A, B, u)
      return V(x, mix(skirtLine(x), edge(x) - 0.006, v), s * 0.732)
    })
    sweep(d, 'Door joint', f.seal, 0.0034, lower)
    patch(body, 'Threshold', f.paint, 68, 3, (u, v) => doorEdge(lower(u), v).add(V(0, -0.002, 0)))
    sweep(body, 'Kick plate', f.chrome, 0.007, (t) => V(mix(-0.718, 0.45, t), 0.201, s * 0.789))
    createCard(d, f, s)
    windows.push(createDoorWindow(d, hinge, f, s))
    // A recessed heat exchanger behind five independent aerofoils.
    patch(body, 'Radiator throat', f.seal, 12, 42, (u, v) => {
      const y = mix(0.288, 0.702, v),
        x = 0.583 + 0.143 * u
      return V(x, y, s * mix(0.77, 0.948, u))
    })
    for (let i = 0; i < 24; i++) {
      const z = 0.77 + i * 0.0074
      add(
        body,
        'Radiator rib',
        new T.BoxGeometry(0.014, 0.394, 0.002),
        plug,
        0.58 + i * 0.00585,
        0.495,
        s * z,
      )
    }
    patch(body, 'Duct ceiling', duct, 24, 3, (u, v) =>
      V(mix(0.519, 0.744, u), 0.701, s * mix(0.759, 0.927, v)),
    )
    for (let i = -2; i <= 2; i++) {
      const start = -0.639 + 0.082 * i * i + (i < 0 ? 0.039 : 0),
        end = 0.804 - 0.014 * i * i
      const blade = (x: number, t: number) => {
        const k = (x - start) / (end - start)
        const y = crease(x) + 0.071 * i + 0.004 * i * k
        const out =
          width(x, y) -
          0.003 +
          0.008 * smooth(start, start + 0.16, x) -
          0.01 * smooth(end - 0.028, end, x)
        const inner = Math.min(out - 0.002, Math.max(0.743, out - depth(x, y) - 0.019))
        const co = Math.cos(t),
          si = Math.sin(t)
        const dz = Math.sign(co) * Math.abs(co) ** 0.27,
          dy = Math.sign(si) * Math.abs(si) ** 0.65
        return V(
          x,
          y + dy * (0.002 + 0.009 * smooth(start, start + 0.12, x)) + 0.0018 * (1 - dz),
          s * mix(inner, out, (dz + 1) * 0.5),
        )
      }
      for (const [root, a, b] of [
        [d, start, B - 0.002],
        [body, B + 0.002, end],
      ] as const) {
        shade(
          patch(root, 'Strake ' + (i + 3), enamel, Math.round((b - a) * 94), 24, (u, v) =>
            blade(mix(a, b, u), v * 2 * PI),
          ),
        )
        for (const x of [a, b])
          patch(root, 'Strake end', f.paint, 24, 1, (u, v) =>
            blade(x, u * 2 * PI).lerp(blade(x, -u * 2 * PI), v),
          )
      }
    }
    // Button hidden below the upper fin and small lock cylinder.
    oval(d, 'Door lock', f.chrome, panel(0.442, 0.721, s), 0.014, 0.014, 0.006)
    oval(d, 'Key hole', f.seal, panel(0.442, 0.721, s).add(V(0, 0, s * 0.006)), 0.002, 0.007, 0.001)
    trace(d, 'Release', f.dark, 0.009, [
      V(0.33, 0.631, 0.867 * s),
      V(0.376, 0.626, 0.88 * s),
      V(0.45, 0.629, 0.883 * s),
    ])
    const center = wall(-1.704, 0.533, s)
    oval(body, 'Turn signal ring', f.dark, center, 0.026, 0.02, 0.006)
    oval(body, 'Turn repeater', marker, center.add(V(0, 0, s * 0.005)), 0.023, 0.016, 0.009)
    reduce(d)
  }
  const logo = mat(0xe2e2df, 0.38, 0.34)
  logo.name = 'Pininfarina plaque'
  logo.map = tex(512, 72, (c) => {
    c.fillStyle = '#eae7df'
    c.fillRect(0, 0, 512, 72)
    c.fillStyle = '#15151c'
    c.font = 'bold italic 65px serif'
    c.textAlign = 'center'
    c.fillText('pininfarina', 256, 54, 481)
  })
  patch(body, 'Design signature', logo, 16, 3, (u, v) => {
    const x = mix(0.564, 0.733, u),
      y = 0.234 + 0.022 * v
    return wall(x, y, 1).add(V(0, 0, 0.0025))
  })
  return {
    tinted,
    enamel,
    openDoors: (t: number) => {
      for (const pivot of hinges) pivot.rotation.y = -Math.sign(pivot.position.z) * 1.065 * t
    },
    setWindows: (t: number) => windows.forEach((slide) => slide(t)),
  }
}
