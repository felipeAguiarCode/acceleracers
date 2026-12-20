import * as T from 'three'
import { V, add, mix, mat, patch, sweep, PI, smooth, trace, tex, type Finish } from './geometry'
import { base, sill, skin, shoulder, crease, doorSide, shoulderX, ridge, END } from './shape'

function fenders(body: T.Group, f: Finish, s: number, front: boolean) {
  const x0 = front ? -1.28 : 1.28,
    r = front ? 0.355 : 0.365,
    mid = front ? 0.324 : 0.33
  const arch = (t: number) => {
    const a = PI * (1 - t),
      x = x0 + r * Math.cos(a)
    return skin(x, mid + r * Math.sin(a), s)
  }
  const junction = (x: number) => ridge(x, s).y
  const strip = (x: number, lo: number, t: number) => skin(x, mix(lo, junction(x), t), s)
  patch(
    body,
    'Rolled arch',
    f.paint,
    110,
    24,
    (u, v) => {
      const p = arch(u)
      return strip(p.x, p.y, v)
    },
    s < 0,
  )
  const bow = (t: number) => {
    if (t >= 0.13 && t <= 0.87) return arch((t - 0.13) / 0.74)
    const x = x0 + (t < 0.13 ? -r : r)
    return skin(x, mix(base(x), mid, t < 0.13 ? t / 0.13 : (1 - t) / 0.13), s)
  }
  patch(body, 'Hem', f.paint, 126, 2, (u, v) => bow(u).add(V(0, 0, -0.018 * s * v)))
  patch(body, 'Wheelhouse', f.seal, 126, 4, (u, v) => {
    const p = bow(u).add(V(0, 0, -0.018 * s))
    return p.lerp(V(p.x, p.y, s * 0.56), v)
  })
  patch(body, 'Inner arch', f.seal, 54, 3, (u, v) => {
    const p = arch(u)
    return V(p.x, mix(0.155, p.y, v), s * 0.564)
  })
  for (const side of [-1, 1]) {
    const left = front ? -1.818 : 0.902,
      right = front ? -0.913 : END
    const ax = side < 0 ? left : x0 + r,
      bx = side < 0 ? x0 - r : right
    patch(
      body,
      'Fender',
      f.paint,
      21,
      44,
      (u, v) => {
        const x = mix(ax, bx, u)
        return strip(x, base(x), v)
      },
      s < 0,
    )
  }
  if (front) {
    const t = mat(0xff891f, 0.359, 0.24)
    patch(body, 'Amber repeater', t, 15, 4, (u, v) =>
      skin(-1.809 + 0.131 * u, 0.44 + 0.022 * u + (0.008 + 0.012 * u) * v, s, 0.0036),
    )
  }
}
function rocker(body: T.Group, f: Finish, s: number) {
  const lip = (x: number, v: number) => {
    const p = skin(x, mix(base(x), sill(x), v), s),
      flare = smooth(-0.913, -0.615, x) * smooth(0.902, 0.825, x)
    p.z += s * flare * (0.053 * (1 - v) ** 0.85 + 0.039 * Math.sin(Math.PI * v) ** 0.56)
    return p
  }
  patch(body, 'Rocker', f.paint, 86, 18, (u, v) => lip(mix(-0.913, 0.902, u), v), s < 0)
  patch(body, 'Blade', f.dark, 62, 2, (u, v) => {
    const q = lip(mix(-0.913, 0.902, u), 0)
    return q.lerp(V(q.x, 0.121, 0.772 * s), v)
  })
  const m = mat(0xaeb5bf, 0.26, 0.48)
  const pattern = tex(256, 128, (ctx) => {
    ctx.fillStyle = '#040509'
    ctx.fillRect(0, 0, 256, 128)
    ctx.lineWidth = 1.85
    ctx.strokeStyle = '#50585c'
    for (let j = -2; j < 15; j++)
      for (let i = -2; i < 21; i++) {
        ctx.beginPath()
        for (let k = 0; k <= 6; k++) {
          const t = (PI * k) / 3
          ctx.lineTo(i * 13.5 + 9 * Math.cos(t), j * 15.59 + (i % 2) * 7.795 + 9 * Math.sin(t))
        }
        ctx.stroke()
      }
  })
  m.map = pattern

  // Four tapered sides and a rising lip define the long side duct.
  const corners = [
    [0.267, 0.239],
    [0.516, 0.421],
    [0.812, 0.478],
    [0.732, 0.249],
  ]
  const border = [
    [0.218, 0.224],
    [0.49, 0.45],
    [0.866, 0.514],
    [0.787, 0.208],
  ]
  const uv = (i: number, j: number, t: number, profile = corners) =>
    [0, 1].map((k) => mix(profile[i][k], profile[j][k], t))
  const recess = (x: number, y: number) => skin(x, y, s, 0.004 + 0.04 * smooth(0.32, 0.86, x))
  patch(body, 'Intake grille', m, 34, 18, (u, v) => {
    const l = uv(0, 1, v),
      r = uv(3, 2, v)
    return recess(mix(l[0], r[0], u), mix(l[1], r[1], u))
  })
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    const edge = (u: number) => {
      const [x, y] = uv(i, j, u)
      return recess(x, y).add(V(0, 0, s * (0.006 + 0.012 * smooth(0.32, 0.85, x))))
    }
    patch(body, 'Intake grille return', f.dark, 28, 4, (u, v) => {
      const [x, y] = uv(i, j, u)
      return recess(x, y).lerp(edge(u), v)
    })
    patch(
      body,
      'Intake edge',
      f.paint,
      28,
      7,
      (u, v) => {
        const [x, y] = uv(i, j, u, border)
        const p = skin(x, y, s, -0.002)
        if (y < sill(x)) p.copy(lip(x, (y - base(x)) / (sill(x) - base(x))))
        return edge(u).lerp(p, v)
      },
      s < 0,
    )
    sweep(body, 'NACA trim', f.seal, 0.003, edge, 28)
  }
  for (const t of [0.27, 0.52, 0.77])
    sweep(
      body,
      'Grille fin',
      f.dark,
      0.004,
      (v) => {
        const [x, y] = uv(0, 1, v),
          [a, b] = uv(3, 2, v)
        return recess(mix(x, a, t), mix(y, b, t)).add(V(0, 0, 0.005 * s))
      },
      24,
    )
  if (s === -1) {
    sweep(
      body,
      'Fuel flap',
      f.dark,
      0.0025,
      (t) =>
        skin(0.83 + 0.071 * Math.cos(2 * PI * t), 0.684 + 0.071 * Math.sin(2 * PI * t), s, 0.002),
      60,
    )
  }
  const badge = mat(0xd4d5d7, 0.58, 0.32)
  badge.map = tex(384, 72, (c) => {
    c.fillStyle = '#151920'
    c.fillRect(0, 0, 384, 72)
    c.font = 'italic 900 61px Arial'
    c.fillStyle = '#ffffff'
    c.fillText('LP 560-4', 12, 59, 365)
  })
  patch(body, 'Model designation', badge, 12, 4, (u, v) =>
    skin(mix(0.686, 0.816, u), 0.531 + 0.021 * v + 0.01 * u, s, 0.005),
  )
}
export function createBody(body: T.Group, f: Finish) {
  const pan = add(body, 'Underbody', new T.BoxGeometry(3.97, 0.108, 1.193), f.seal, -0.046, 0.18, 0)
  pan.name = 'Flat floor'
  for (const s of [-1, 1]) {
    fenders(body, f, s, true)
    fenders(body, f, s, false)
    for (const k of [0, 1]) {
      const stop = k ? 0.902 : -0.913
      patch(
        body,
        'Quarter',
        f.paint,
        46,
        50,
        (u, v) => doorSide(mix(stop, crease(k, v), k ? 1 - u : u), v, s),
        s < 0,
      )
      patch(
        body,
        'Upper quarter',
        f.paint,
        53,
        21,
        (u, v) => shoulder(mix(k ? END : -1.156, shoulderX(k, v), k ? 1 - u : u), s, v),
        s < 0,
      )
      patch(body, 'Door return', f.dark, 42, 4, (u, v) => {
        const p = doorSide(crease(k, u), u, s)
        return p.lerp(V(p.x + (k ? 0.065 : -0.04), p.y, 0.74 * s), v)
      })
      patch(body, 'Cavity', f.seal, 40, 4, (u, v) => {
        const p = doorSide(crease(k, u), u, s)
        return V(mix(p.x + (k ? 0.065 : -0.04), k ? 0.898 : -0.952, v), p.y, 0.742 * s)
      })
      patch(body, 'Lock carrier', f.seal, 15, 6, (u, v) => {
        const p = shoulder(shoulderX(k, u), s, u)
        return p.lerp(V(p.x + (k ? 0.065 : -0.04), p.y - 0.055, 0.737 * s), v)
      })
    }
    rocker(body, f, s)
    patch(body, 'Sill return', f.dark, 36, 3, (u, v) => {
      const p = skin(mix(-0.913, 0.902, u), sill(mix(-0.913, 0.902, u)), s)
      return p.lerp(V(p.x, 0.162, s * 0.648), v)
    })
    patch(body, 'Lower floor', f.seal, 42, 4, (u, v) =>
      V(mix(-0.936, 0.933, u), 0.144, s * mix(0.54, 0.859, v)),
    )
    trace(body, 'Door scuff plate', f.chrome, 0.0023, [
      V(-0.685, 0.201, 0.812 * s),
      V(-0.4, 0.209, 0.81 * s),
      V(0.13, 0.232, 0.803 * s),
    ])
  }
}
