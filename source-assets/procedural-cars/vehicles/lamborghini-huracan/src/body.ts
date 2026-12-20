import * as T from 'three'
import { V, add, mix, mat, patch, sweep, PI, smooth, trace, tex, type Finish } from './geometry'
import { base, sill, skin, shoulder, crease, doorSide, shoulderX, ridge, END } from './shape'

function fenders(body: T.Group, f: Finish, s: number, front: boolean) {
  const x0 = front ? -1.31 : 1.31,
    r = front ? 0.364 : 0.382,
    mid = front ? 0.328 : 0.346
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
    const left = front ? -1.818 : 0.906,
      right = front ? -0.925 : END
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
      flare = smooth(-0.925, -0.615, x) * smooth(0.906, 0.825, x)
    p.z += s * flare * (0.067 * (1 - v) ** 0.85 + 0.055 * Math.sin(Math.PI * v) ** 0.56)
    return p
  }
  patch(body, 'Rocker', f.paint, 86, 18, (u, v) => lip(mix(-0.925, 0.906, u), v), s < 0)
  patch(body, 'Blade', f.dark, 62, 2, (u, v) => {
    const q = lip(mix(-0.925, 0.906, u), 0)
    return q.lerp(V(q.x, 0.121, 0.772 * s), v)
  })
  const outside = (x: number, y: number, d: number) => V(x, y, d * s)
  const a = outside(0.392, 0.375, 0.891),
    b = outside(0.627, 0.294, 0.958),
    c = outside(0.452, 0.243, 0.925)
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
  patch(body, 'Intake grille', m, 9, 11, (u, v) => a.clone().lerp(c, u).lerp(b, v))
  const out = [skin(0.313, 0.394, s, -0.001), skin(0.894, 0.294, s, 0.004), lip(0.316, 0.73)]
  const pts = [a, b, c]
  for (let i = 0; i < 3; i++) {
    const next = (i + 1) % 3,
      edge = (u: number) => pts[i].clone().lerp(pts[next], u)
    const flat = (u: number) => out[i].clone().lerp(out[next], u)
    patch(body, 'Intake edge', f.paint, 19, 4, (u, v) => edge(u).lerp(flat(u), v))
    patch(body, 'Intake duct', f.paint, 19, 4, (u, v) => {
      const p = flat(u)
      return p.lerp(skin(p.x, p.y, s, -0.014), v)
    })
    sweep(body, 'Duct seal', f.seal, 0.0038, edge, 20)
  }
  const badge = mat(0xd4d5d7, 0.58, 0.32)
  badge.map = tex(384, 72, (c) => {
    c.fillStyle = '#151920'
    c.fillRect(0, 0, 384, 72)
    c.font = 'italic 900 61px Arial'
    c.fillStyle = '#ffffff'
    c.fillText('LP 610-4', 12, 59, 365)
  })
  patch(body, 'Model designation', badge, 12, 4, (u, v) =>
    skin(mix(0.753, 0.864, u), 0.401 + 0.017 * v + 0.009 * u, s, 0.005),
  )
}
export function createBody(body: T.Group, f: Finish) {
  const pan = add(body, 'Underbody', new T.BoxGeometry(3.97, 0.108, 1.193), f.seal, -0.046, 0.18, 0)
  pan.name = 'Flat floor'
  for (const s of [-1, 1]) {
    fenders(body, f, s, true)
    fenders(body, f, s, false)
    for (const k of [0, 1]) {
      const stop = k ? 0.906 : -0.925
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
      const p = skin(mix(-0.925, 0.906, u), sill(mix(-0.925, 0.906, u)), s)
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
