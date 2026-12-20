import * as T from 'three'
import { V, add, mix, mat, patch, sweep, PI, smooth, trace, tex, type Finish } from './geometry'
import { base, sill, skin, shoulder, crease, doorSide, shoulderX, ridge, blade, END } from './shape'

function fenders(body: T.Group, f: Finish, s: number, front: boolean) {
  const x0 = front ? -1.35 : 1.35,
    r = front ? 0.366 : 0.393,
    mid = front ? 0.331 : 0.355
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
    const left = front ? -1.89 : 0.938,
      right = front ? -0.966 : END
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
      skin(-1.867 + 0.131 * u, 0.408 + 0.028 * u + (0.008 + 0.012 * u) * v, s, 0.0036),
    )
  }
}
function rocker(body: T.Group, f: Finish, s: number) {
  const lip = (x: number, v: number) => {
    const p = skin(x, mix(base(x), sill(x), v), s),
      flare = smooth(-0.966, -0.615, x) * smooth(0.938, 0.825, x)
    const lipWidth = mix(0.052, 0.029, smooth(0.46, 0.881, x))
    p.z += s * flare * (lipWidth * (1 - v) + 0.032 * (1 - Math.abs(2 * v - 1)))
    return p
  }
  patch(body, 'Deep sill', f.paint, 106, 18, (u, v) => lip(mix(-0.966, 0.938, u), v), s < 0)
  patch(body, 'Carbon skid', f.dark, 97, 3, (u, v) => {
    const q = lip(mix(-0.966, 0.938, u), 0)
    return q.lerp(V(q.x, 0.111, 0.775 * s), v)
  })
  patch(body, 'Sill recess', f.dark, 54, 4, (u, v) => {
    const x = -0.869 + 1.028 * u + 0.078 * v
    return lip(x, 0.217 + 0.397 * v).add(V(0, 0, s * 0.002))
  })
  const m = mat(0x969a9e, 0.27, 0.48)
  const pattern = tex(320, 640, (ctx) => {
    ctx.fillStyle = '#070911'
    ctx.fillRect(0, 0, 320, 640)
    ctx.lineWidth = 2.6
    ctx.strokeStyle = '#3d414b'
    for (let j = -2; j < 33; j++)
      for (let i = -2; i < 24; i++) {
        ctx.beginPath()
        for (let k = 0; k <= 6; k++) {
          const a = (PI * k) / 3
          ctx.lineTo(i * 19.5 + 13 * Math.cos(a), j * 22.516 + (i % 2) * 11.26 + 13 * Math.sin(a))
        }
        ctx.stroke()
      }
  })
  m.map = pattern
  const lipEdge = (v: number) => doorSide(blade(v), v, s)
  const front = (v: number) => doorSide(crease(1, v), v, s)
  const mouth = (u: number, v: number) => {
    const left = front(v),
      right = lipEdge(v)
    const k = mix(0.046, 0.118, v)
    return left
      .lerp(right, mix(k, 0.846, u))
      .add(V(-0.018 * u, 0.011 * (1 - 2 * v), -s * (0.048 + 0.067 * u) * Math.sin(PI * v) ** 0.32))
  }
  // The inlet is recessed under the shoulder. The leading lip meets the door.
  patch(body, 'Side intake honeycomb', m, 26, 44, mouth)
  patch(body, 'Side inlet • leading reveal', f.dark, 34, 6, (v, u) => front(v).lerp(mouth(0, v), u))
  patch(body, 'Side inlet • turning vane', f.dark, 42, 9, (v, u) => lipEdge(v).lerp(mouth(1, v), u))
  sweep(body, 'Carbon air fence', f.dark, 0.019, (v) => lipEdge(v).add(V(-0.011, 0, -0.004 * s)))
  sweep(body, 'Vane edge', f.seal, 0.006, (v) => lipEdge(v).add(V(-0.021, 0, 0.003 * s)))
  for (const k of [0, 1]) {
    patch(body, 'Intake ramp', k ? f.dark : f.paint, 48, 5, (u, v) =>
      mouth(u, k).lerp(doorSide(mix(crease(1, k), blade(k), u), k, s), v),
    )
  }
  const badge = mat(0xd4d5d7, 0.58, 0.32)
  badge.map = tex(384, 72, (c) => {
    c.fillStyle = '#151920'
    c.fillRect(0, 0, 384, 72)
    c.font = 'italic 900 61px Arial'
    c.fillStyle = '#ffffff'
    c.fillText('LP 700-4', 12, 59, 365)
  })
  patch(body, 'Model designation', badge, 12, 4, (u, v) =>
    skin(mix(0.741, 0.864, u), 0.284 + 0.017 * v + 0.009 * u, s, 0.005),
  )
}
export function createBody(body: T.Group, f: Finish) {
  const pan = add(
    body,
    'Underbody',
    new T.BoxGeometry(3.971, 0.041, 1.193),
    f.seal,
    -0.158,
    0.136,
    0,
  )
  pan.name = 'Flat floor'
  for (const s of [-1, 1]) {
    fenders(body, f, s, true)
    fenders(body, f, s, false)
    for (const k of [0, 1]) {
      const stop = k ? 0.938 : -0.966
      patch(
        body,
        'Quarter',
        f.paint,
        46,
        50,
        (u, v) => doorSide(mix(stop, k ? blade(v) : crease(k, v), k ? 1 - u : u), v, s),
        s < 0,
      )
      patch(
        body,
        'Upper quarter',
        f.paint,
        53,
        21,
        (u, v) => shoulder(mix(k ? END : -1.331, shoulderX(k, v), k ? 1 - u : u), s, v),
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
      const p = skin(mix(-0.966, 0.938, u), sill(mix(-0.966, 0.938, u)), s)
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
