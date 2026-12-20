import * as T from 'three'
import { V, patch, sweep, mat, tex, PI, mix, smooth, bell, oval, type Finish } from './geometry'
import { FRONT, REAR, section, sideT, top } from './profile'
import type { Style } from './car'

type FN = (u: number, v: number) => T.Vector3
const B = 0.416,
  LOW = 0.704,
  END = 0.782
const CF = -1.588,
  CR = 1.315,
  RF = 0.421,
  RR = 0.442
const startX = (t: number) => -0.369 + 0.19 * (t / B) ** 2
const forward = (t: number) => -0.179 - 0.09 * Math.sin(t * 2.82) - 0.02 * t
const back = (t: number) => END - 0.454 * (0.45 * t + 0.55 * t ** 5)
const sideDoor = (u: number, v: number, s: number) =>
  section(mix(forward(v), back(v), u), mix(B, LOW, v), s)
const onSide = (x: number, y: number, s: number) => section(x, sideT(x, y), s)
function joint(parent: T.Group, name: string, p: T.Vector3) {
  const hinge = new T.Group(),
    panel = new T.Group()
  hinge.name = name
  hinge.position.copy(p)
  panel.position.copy(p).negate()
  panel.name = name + ' • cladding'
  parent.add(hinge)
  hinge.add(panel)
  return { hinge, panel }
}
const planeTexture = (
  p: T.Group,
  label: string,
  texture: T.Texture,
  surface: FN,
  nu = 12,
  nv = 7,
) => {
  const m = mat(0xffffff, 0.24, 0.32)
  m.name = label
  m.map = texture
  m.transparent = true
  m.depthWrite = false
  m.polygonOffset = true
  m.polygonOffsetFactor = -1
  const o = patch(p, label, m, nu, nv, surface)
  o.renderOrder = 2
  return o
}
const wire = (g: T.Group, f: Finish, fn: (a: number) => T.Vector3, r = 0.002) =>
  sweep(g, 'Joint', f.dark, r, fn, 58)
function arch(body: T.Group, f: Finish, x0: number, y0: number, r: number, s: number) {
  const xAt = (u: number) => x0 - r * Math.cos(PI * u)
  const rim = (u: number) => onSide(xAt(u), y0 + r * Math.sin(PI * u), s)
  const archT = (u: number) => sideT(xAt(u), y0 + r * Math.sin(PI * u))
  const cuts = Array.from({ length: 89 }, (_, i) => archT(i / 88))
  patch(
    body,
    'Wheel haunch',
    f.paint,
    88,
    24,
    (u, v) => section(xAt(u), mix(B, cuts[Math.round(u * 88)], v), s),
    s > 0,
  )
  const inset = (u: number, v: number) => {
    const p = rim(u)
    p.z = mix(p.z, 0.649 * s, v)
    p.y -= smooth(0.732, 0.649, Math.abs(p.z)) * 0.069 * Math.sin(PI * u)
    return p
  }
  patch(body, 'Hemmed arch', f.paint, 88, 3, (u, v) => inset(u, 0.036 * v), s > 0)
  patch(body, 'Wheel house', f.seal, 88, 12, (u, v) => inset(u, 0.034 + 0.966 * v))
  sweep(body, 'Wing bead', f.paint, 0.0041, rim, 78)
  patch(body, 'Inner tub', f.seal, 48, 4, (u, v) => {
    const p = inset(u, 1)
    p.y = mix(0.079, p.y, v)
    return p
  })
  for (const i of [0, 1]) {
    const x = xAt(i)
    patch(body, 'Wheel return', f.seal, 18, 3, (u, v) => {
      const p = section(x, mix(archT(i), 1, u), s)
      p.z = mix(p.z, 0.649 * s, v)
      p.y -= smooth(0.732, 0.649, Math.abs(p.z)) * 0.069 * Math.sin(PI * u)
      return p
    })
  }
}
function sidePanels(body: T.Group, f: Finish, s: number) {
  arch(body, f, CF, 0.397, RF, s)
  arch(body, f, CR, 0.416, RR, s)
  const a = CF + RF,
    b = CR - RR
  for (const [x0, x1] of [
    [FRONT, CF - RF],
    [CR + RR, REAR],
  ]) {
    patch(
      body,
      'Fender closeout',
      f.paint,
      5,
      48,
      (u, v) => section(mix(x0, x1, u), mix(B, 1, v), s),
      s > 0,
    )
  }
  patch(
    body,
    'Front quarter',
    f.paint,
    60,
    34,
    (u, v) => section(mix(a, forward(v), u), mix(B, LOW, v), s),
    s > 0,
  )
  patch(
    body,
    'Rear quarter',
    f.paint,
    28,
    34,
    (u, v) => section(mix(back(v), b, u), mix(B, LOW, v), s),
    s > 0,
  )
  patch(body, 'Rocker', f.paint, 126, 35, (u, v) => section(mix(a, b, u), mix(LOW, 1, v), s), s > 0)
  const sill = (u: number, v: number) => {
    const x = mix(a + 0.004, b - 0.004, u)
    const ramp = smooth(a + 0.015, a + 0.467, x) * smooth(b - 0.006, b - 0.48, x)
    const p = onSide(x, mix(0.088, 0.117 + 0.136 * ramp, v), s)
    p.z += s * (0.002 + (0.024 + 0.03 * ramp) * (1 - v ** 2) + 0.023 * ramp * Math.sin(PI * v))
    return p
  }
  patch(body, 'Rising sill', f.paint, 102, 20, sill, s > 0)
  const fold = (u: number) => 0.094 + 0.062 * smooth(0.43, 0.63, u) * smooth(0.979, 0.82, u)
  const bead = (u: number, v: number) => {
    const x = mix(a + 0.004, b - 0.004, u)
    const ramp = smooth(a + 0.015, a + 0.467, x) * smooth(b - 0.006, b - 0.48, x)
    const p = sill(u, (fold(u) - 0.088 + v * 0.009) / (0.029 + 0.136 * ramp))
    p.z += s * 0.002
    return p
  }
  patch(body, 'Speedline', f.accent, 108, 3, bead, s > 0)
  patch(body, 'Lateral blade', f.carbon, 100, 4, (u, v) => {
    const p = sill(u, 0)
    return p.lerp(V(p.x, 0.074, s * 0.655), v)
  })
  patch(body, 'Sill cap', f.carbon, 104, 5, (u, v) => sill(u, 0).lerp(bead(u, 0), v))
  for (const u of [0, 1])
    patch(body, 'Rocker end', f.dark, 12, 3, (v, t) => {
      const p = sill(u, v)
      return p.lerp(V(p.x, p.y, 0.65 * s), t)
    })
  const sillTop = (u: number) => sideDoor(u, 1, s)
  patch(body, 'Door threshold', f.carbon, 60, 6, (u, v) => {
    const p = sillTop(u)
    return p.lerp(V(p.x, 0.301, 0.61 * s), v)
  })
  for (const u of [0, 1])
    patch(body, 'Door jamb', f.dark, 30, 5, (v, w) => {
      const p = sideDoor(u, v, s)
      return p.lerp(V(p.x, p.y - 0.025, p.z * 0.82), w)
    })
  patch(body, 'Side structure', f.dark, 60, 5, (u, v) => {
    const p = sideDoor(u, 1, s)
    p.z -= s * 0.047
    return p.lerp(V(p.x, 0.093, p.z * 0.82), v)
  })
  const cut = (t: number) => sideDoor(t, 1, s)
  sweep(
    body,
    'Machined sill',
    f.chrome,
    0.0029,
    (t) => cut(0.08 + 0.78 * t).add(V(0, -0.013, -0.056 * s)),
    45,
  )
}

const badgeTex = tex(512, 512, (c) => {
  c.translate(256, 256)
  c.fillStyle = '#111419'
  c.beginPath()
  c.arc(0, 0, 252, 0, 2 * PI)
  c.fill()
  c.lineWidth = 17
  c.strokeStyle = '#caced0'
  c.stroke()
  c.lineWidth = 4
  c.strokeStyle = '#666c78'
  c.beginPath()
  c.arc(0, 0, 215, 0, 2 * PI)
  c.stroke()
  c.fillStyle = '#e4e7ec'
  c.font = 'italic bold 92px Arial'
  c.textAlign = 'center'
  c.fillText('AMG', 32, 29)
  for (let i = 0; i < 4; i++) {
    c.fillRect(-205 + i * 20, -36, 8 + i * 2, 66)
  }
  c.fillStyle = '#ff3530'
  c.fillRect(-24, -186, 48, 12)
})
function fuelCap(body: T.Group, p: T.Vector3, s: number, back = false) {
  const g = new T.Group()
  body.add(g)
  g.position.copy(p)
  g.position.y += back ? 0.004 : 0
  g.name = 'AMG • quick release'
  g.rotation.z = back ? -0.229 : 0.012
  g.rotation.x = s * (back ? -0.099 : -0.037)
  oval(g, 'Flush cap', fMetal, V(0, 0.002, 0), 0.078, 0.009, 0.078)
  planeTexture(g, 'AMG • filler', badgeTex, (u, v) =>
    V((v - 0.5) * 0.148, 0.011, (u - 0.5) * 0.148),
  )
}
const fMetal = mat(0xaab0b6, 0.863, 0.174)
function clamshell(body: T.Group, hood: T.Group, f: Finish, s: number) {
  const a = -1.79,
    b = -0.38,
    D = 0.32
  for (const [from, to, t] of [
    [FRONT, a, 0],
    [a, b, D],
    [b, startX(B), 0],
  ]) {
    patch(
      body,
      'Long front clamshell',
      f.paint,
      from === a ? 102 : 32,
      from === a ? 14 : 46,
      (u, v) => {
        const q = mix(t, B, v)
        return section(mix(from, from === b ? startX(q) : to, u), q, s)
      },
      s > 0,
    )
  }
  const fn = (u: number, v: number) => {
    const x = mix(a, b, u)
    const p = section(x, v * D, s)
    const rv = 0.228 + 0.12 * smooth(0.003, 0.906, u)
    const w = smooth(0.047, 0.108, u) * smooth(0.984, 0.737, u)
    const corner = rv - smooth(0.16, 0.05, u) * 0.041
    const k = (Math.abs(p.z) - corner) / 0.047
    p.y += w * (0.015 * (1 - smooth(-1.3, 0.57, k)) - 0.008 * bell(k, 0.01, 0.395))
    return p
  }
  patch(hood, 'Power dome', f.paint, 106, 57, fn, s > 0)
  patch(hood, 'Bonnet lining', f.carbon, 56, 28, (u, v) => fn(u, v).add(V(0, -0.013, 0)), s < 0)
  for (const edge of [(u: number) => fn(u, 1), (u: number) => fn(0, u), (u: number) => fn(1, u)]) {
    wire(hood, f, edge, 0.00154)
    patch(hood, 'Bonnet return', f.dark, 52, 3, (u, v) => edge(u).add(V(0, -0.014 * v, 0)))
  }
  for (const q of [0.3, 0.82]) {
    sweep(hood, 'Hood brace', f.dark, 0.009, (t) =>
      fn(t, q + 0.092 * Math.sin(t * PI)).add(V(0, -0.018, 0)),
    )
  }
  const lip = (t: number) => fn(0.08 + t * 0.89, 0.99).add(V(0, -0.035, 0))
  sweep(body, 'Rain channel', f.seal, 0.013, lip)
  for (const x of [-1.75, -0.41])
    sweep(body, 'Bonnet stop', f.dark, 0.012, (t) => V(x, 0.467 + 0.237 * t, s * 0.523))
  fuelCap(body, top(-0.583, s * 0.642), s)
  return fn
}
function decals(style: Style) {
  const race = style === 'petrol'
  return tex(1536, 700, (c) => {
    c.translate(0, 700)
    c.scale(1, -1)
    if (race) {
      c.fillStyle = '#f9fafc'
      c.font = 'italic 900 343px Arial'
      c.fillText('63', 74, 416)
      c.fillStyle = '#00f5d3'
      c.fillRect(112, 455, 375, 15)
      c.fillStyle = '#f1f6f8'
      c.font = 'bold italic 59px Arial'
      c.fillText('PERFORMANCE', 461, 352)
      c.fillStyle = '#fff'
      c.font = '900 italic 151px Arial'
      c.fillText('AMG', 479, 504)
      for (let i = 0; i < 13; i++)
        for (let j = 0; j < 7; j++) {
          const x = 904 + i * 55 + j * 21,
            y = j * 76 + 120
          const r = 1 + 10 * (i / 13) ** 1.29
          c.beginPath()
          c.fillStyle = j < 3 ? '#00efd3' : '#f3f7fa'
          c.arc(x, y, r, 0, PI * 2)
          c.fill()
        }
    } else {
      c.translate(0, 700)
      c.scale(1, -1)
      c.strokeStyle = '#ecbd75'
      c.lineWidth = 3
      for (const y of [160, 168]) {
        c.beginPath()
        c.moveTo(24, y)
        c.lineTo(1444, y - 19)
        c.stroke()
      }
      c.fillStyle = '#f1d49e'
      c.font = 'italic bold 55px Arial'
      c.fillText('AMG', 153, 242)
    }
  })
}
function doorDetail(g: T.Group, f: Finish, s: number, fn: FN) {
  patch(g, 'Door outer', f.paint, 66, 38, fn, s > 0)
  const inner = (u: number, v: number) => {
    const p = fn(u, v)
    return p.add(V(0, -0.013, -s * (0.053 + 0.056 * Math.sin(PI * u) * Math.sin(PI * v))))
  }
  patch(g, 'Stitched door card', f.dark, 46, 22, inner, s < 0)
  for (const v of [0, 1]) {
    patch(g, 'Door frame', v ? f.carbon : f.seal, 60, 4, (u, w) => fn(u, v).lerp(inner(u, v), w))
    patch(g, 'Door perimeter', f.paint, 32, 5, (u, w) => fn(v, u).lerp(inner(v, u), w))
    wire(g, f, (t) => fn(v, t), 0.00234)
  }
  wire(g, f, (t) => fn(t, 1), 0.0024)
  sweep(g, 'Door pull', f.chrome, 0.013, (t) =>
    inner(0.237 + 0.317 * t, 0.42 + 0.182 * t).add(V(0, 0, -0.031 * s * Math.sin(PI * t))),
  )
  patch(g, 'Leather insert', f.carbon, 54, 9, (u, v) => {
    const t = 0.06 + 0.88 * u
    return inner(t, 0.201 + 0.41 * v * Math.sin(PI * u)).add(V(0, 0, -0.006 * s))
  })
  sweep(g, 'Ambient stripe', f.accent, 0.004, (t) =>
    inner(0.069 + 0.833 * t, 0.203).add(V(0, 0, -0.008 * s)),
  )
  const socket = onSide(0.078, 0.436, s)
  oval(g, 'Handle pocket', f.dark, socket, 0.083, 0.014, 0.006)
  oval(g, 'Flush door release', f.paint, socket.clone().add(V(0, 0, s * 0.005)), 0.077, 0.01, 0.004)
  oval(
    g,
    'Touch lock',
    f.accent,
    onSide(0.025, 0.436, s).add(V(0, 0, s * 0.01)),
    0.011,
    0.005,
    0.003,
  )
}

function canopy(body: T.Group, g: T.Group, f: Finish, s: number) {
  const strip = 0.329
  const rail = (u: number, v: number) => {
    const x = mix(0.292 + 0.114 * v ** 3, 0.926 + 0.018 * v, u)
    const y = 1.101 - 0.043 * u + 0.038 * Math.sin(PI * u) - (0.063 - 0.004 * u) * v ** 3.44
    return V(x, y, s * v * (0.571 + 0.011 * Math.sin(PI * u) - 0.006 * u))
  }
  const windshield = (u: number, v: number) => {
    const p = section(startX(B * v), B * v, s).lerp(rail(0, v), u)
    p.y += 0.042 * Math.sin(PI * u)
    p.z += s * 0.024 * Math.sin(PI * u) * v
    return p
  }
  const optic = f.glass.clone()
  optic.name = 'Windshield'
  optic.opacity = 0.58
  patch(body, 'Windshield', optic, 50, 42, windshield, s > 0)
  const seal = f.seal
  const base = (v: number) => windshield(0, v)
  patch(body, 'Firewall', f.seal, 40, 10, (u, v) => {
    const p = base(u)
    return p.lerp(V(-0.295, 0.097, 0.688 * s * u), v)
  })
  patch(body, 'Cowling', f.dark, 46, 14, (u, v) => {
    const p = base(u).add(V(0, -0.007, 0))
    return p.lerp(V(-0.066, 0.711 - 0.029 * u * u, s * u * 0.721), v)
  })
  sweep(body, 'Dashboard vent', f.carbon, 0.009, (t) =>
    base(0.091 + 0.805 * t).add(V(0.081, -0.021, 0)),
  )
  patch(body, 'Cabin flanks', f.dark, 24, 7, (u, v) => {
    const p = V(mix(-0.336, -0.121, u), 0.715 - 0.011 * u, 0.695 * s)
    return p.lerp(V(p.x, 0.117, 0.675 * s), v)
  })

  for (const v of [0, 1]) {
    sweep(body, 'Windshield frit', seal, v ? 0.012 : 0.009, (t) => windshield(v, t), 52)
    for (let j = 0; j < 3; j++)
      sweep(
        body,
        'Ceramic edge',
        seal,
        0.0045,
        (t) => windshield(v + (v ? -1 : 1) * (0.009 + 0.008 * j), t),
        52,
      )
  }
  const pillar = (v: number) => windshield(v, 1)
  sweep(body, 'A pillar', f.paint, 0.023, pillar)
  sweep(body, 'Windshield surround', f.dark, 0.014, (t) =>
    pillar(t).add(V(-0.008, -0.012, -s * 0.013)),
  )
  const seam = (t: number) => rail(t, strip)
  for (const obj of [body, g]) {
    const t0 = obj === body ? 0 : strip,
      t1 = obj === body ? strip : 1
    patch(obj, 'Gullwing roof', f.paint, 38, 23, (u, v) => rail(u, mix(t0, t1, v)), s > 0)
    patch(
      obj,
      'Roof liner',
      f.dark,
      26,
      14,
      (u, v) => rail(u, mix(t0, t1, v)).add(V(0, -0.019, 0)),
      s < 0,
    )
  }
  sweep(body, 'Roof rail', f.seal, 0.012, (t) => seam(t).add(V(0, -0.011, -0.009 * s)))
  for (const fn of [
    seam,
    (v: number) => rail(1, mix(strip, 1, v)),
    (v: number) => rail(0, mix(strip, 1, v)),
  ]) {
    wire(g, f, fn)
    patch(g, 'Roof return', f.seal, 46, 2, (u, v) => fn(u).add(V(0, -0.019 * v, 0)))
  }
  const side = (u: number, v: number) => {
    const trail = section(END, B, s).lerp(rail(1, 1), v)
    trail.z += s * 0.026 * Math.sin(v * PI)
    const p = pillar(v).lerp(trail, u)
    const q = section(mix(startX(B), END, u), B, s)
    const r = rail(u, 1)
    return p
      .add(q.sub(pillar(0).lerp(section(END, B, s), u)).multiplyScalar(1 - v))
      .add(r.sub(pillar(1).lerp(rail(1, 1), u)).multiplyScalar(v))
  }
  const frameLow = (u: number) => 0.064 + 0.039 * (2 * u - 1) ** 6
  const frameHigh = (u: number) => 0.931 - 0.069 * (2 * u - 1) ** 6
  const opening = (u: number, v: number) =>
    side(mix(0.038, 0.916, u), mix(frameLow(u), frameHigh(u), v))
  const screen = new T.Group()
  screen.userData.dynamic = true
  screen.name = s > 0 ? 'Glass_L' : 'Glass_R'
  g.add(screen)
  patch(screen, 'Side glass', f.glass, 40, 24, opening, s < 0)
  for (const h of [0, 1]) {
    patch(
      g,
      'Window arch',
      f.paint,
      42,
      12,
      (u, v) => side(mix(0.038, 0.916, u), mix(h, h ? frameHigh(u) : frameLow(u), v)),
      s > 0,
    )
    patch(g, 'Roof pillar', f.paint, 10, 34, (u, v) => side(mix(h, h ? 0.916 : 0.038, u), v), s > 0)
    sweep(g, 'Window rubber', f.dark, 0.009, (t) => opening(t, h))
    sweep(g, 'Window guide', f.dark, 0.0068, (t) => opening(h, t))
    sweep(g, 'Door rim', f.paint, 0.012, (t) => side(t, h))
    sweep(g, 'Seal', f.seal, 0.013, (t) => side(h, t).add(V(0, -0.008, -s * 0.009)))
    wire(g, f, (t) => side(h, t), 0.0022)
  }
  const rear = (u: number, v: number) => {
    const p = rail(1, v).lerp(section(REAR, 0.32 * v, s), u)
    p.y += 0.015 * Math.sin(PI * u) * (1 - 0.68 * v)
    p.z += v * s * 0.011 * Math.sin(PI * u)
    return p
  }
  patch(body, 'Fastback', f.paint, 59, 35, rear, s > 0)
  const sail = (u: number, v: number) => {
    const p = section(mix(END, REAR, u), B, s).lerp(rear(u, 1), v)
    p.z += s * 0.026 * Math.sin(v * PI) * (1 - u)
    const delta = section(REAR, mix(B, 0.32, v), s).sub(
      section(REAR, B, s).lerp(section(REAR, 0.32, s), v),
    )
    return p.add(delta.multiplyScalar(u ** 2))
  }
  const cut = 0.403
  const lower = (u: number) => 0.091 + 0.377 * u ** 1.4
  const higher = (u: number) => 0.856 - 0.388 * u ** 2.54
  const qg = (u: number, v: number) => sail(cut * u, mix(lower(u), higher(u), v))
  patch(body, 'Quarter glass', f.glass, 32, 18, qg, s < 0)
  patch(body, 'Tail end', f.paint, 39, 26, (u, v) => sail(mix(cut, 1, u), v), s < 0)
  for (const h of [0, 1]) {
    patch(body, 'Rear pillar', f.paint, 31, 16, (u, v) =>
      sail(cut * u, mix(h, h ? higher(u) : lower(u), v)),
    )
    sweep(body, 'Quarter seal', seal, 0.009, (t) => qg(t, h))
  }
  sweep(body, 'Quarter post', f.paint, 0.014, (t) => sail(0, t))
  const cap = rear(0.162, 0.769)
  fuelCap(body, cap, s, true)
  const stem = sideDoor(0.092, 0.046, s)
  const tip = V(-0.173, 0.889, 1.036 * s)
  const stalk = (v: number) =>
    stem
      .clone()
      .lerp(tip, v)
      .add(V(-0.036 * Math.sin(v * PI), 0.039 * Math.sin(v * PI), 0))
  sweep(g, 'Mirror arm', f.paint, 0.015, stalk)
  sweep(g, 'Mirror base', f.seal, 0.009, (t) => stalk(t).add(V(0.009, -0.014, 0)))
  oval(g, 'Mirror foot', f.paint, stem, 0.081, 0.018, 0.03)
  const capM = oval(g, 'Mirror', f.paint, tip, 0.056, 0.029, 0.102)
  capM.rotation.y = 0.17 * s
  const lens = oval(
    g,
    'Chrome mirror',
    f.chrome,
    tip.clone().add(V(0.031, 0.001, -0.008 * s)),
    0.021,
    0.024,
    0.092,
  )
  lens.rotation.y = 0.17 * s
  return { screen, rail }
}
function livery(
  body: T.Group,
  hood: T.Group,
  g: T.Group,
  f: Finish,
  s: number,
  dome: FN,
  rail: FN,
) {
  const modes: Style[] = ['petrol', 'red']
  const switches: { g: T.Group; style: Style }[] = []
  for (const style of modes) {
    const make = (group: T.Group) => {
      const m = new T.Group()
      m.userData.dynamic = true
      m.name = (style === 'petrol' ? 'Apex' : 'Rubi') + ' • graphics'
      group.add(m)
      switches.push({ g: m, style })
      return m
    }
    const hg = make(hood),
      dg = make(g),
      bg = make(body)
    const race = style === 'petrol'
    const m1 = mat(race ? 0x00d3c3 : 0x321419, 0.385, 0.24)
    m1.name = race ? 'Apex • cyan' : 'Rubin • claret'
    const m2 = mat(race ? 0xd9e5e8 : 0xe4b676, 0.612, 0.229)
    for (const [i, a, b] of race
      ? [
          [0, 0.091, 0.14],
          [1, 0.157, 0.165],
          [0, 0.176, 0.184],
        ]
      : [
          [1, 0.711, 0.72],
          [0, 0.731, 0.789],
          [1, 0.801, 0.809],
        ]) {
      const stripe = (u: number, v: number) =>
        dome(0.002 + 0.996 * u, mix(a, b, v)).add(V(0, 0.00145, 0))
      patch(hg, 'Bonnet stripe', i ? m2 : m1, 76, 3, stripe, s > 0)
    }
    if (race && s > 0) {
      const text = tex(512, 384, (c) => {
        c.fillStyle = '#fbffff'
        c.font = 'italic 900 304px Arial'
        c.textAlign = 'center'
        c.fillText('63', 242, 296)
      })
      planeTexture(
        hg,
        'Apex 63',
        text,
        (u, v) => dome(0.098 + 0.198 * v, 0.526 + 0.451 * u).add(V(0, 0.003, 0)),
        31,
        28,
      )
    }
    const print = decals(style)
    planeTexture(
      dg,
      race ? 'AMG • 63' : 'Champagne • pinstripe',
      print,
      (u, v) => {
        const p = sideDoor(0.033 + 0.927 * (s > 0 ? u : 1 - u), 0.333 + v * 0.553, s)
        p.z += s * 0.0019
        return p
      },
      52,
      24,
    )
    if (race) {
      const along = (u: number, t: number) =>
        sideDoor(u, mix(0.902, 0.987, t) - u ** 5 * 0.357, s).add(V(0, 0, 0.002 * s))
      patch(dg, 'Racing sash', m1, 50, 6, along, s > 0)
      patch(dg, 'Accent sweep', m2, 50, 2, (u, v) => along(u, -0.26 + 0.08 * v), s > 0)
      patch(
        dg,
        'Painted rail',
        m1,
        34,
        4,
        (u, v) => rail(u, 0.922 + 0.057 * v).add(V(0, 0.002, 0)),
        s > 0,
      )
      const a = CF + RF,
        b = CR - RR
      for (let j = 0; j < 4; j++) {
        const x0 = mix(a, b, 0.071 + j * 0.034)
        patch(
          bg,
          'Apex gill',
          f.accent,
          5,
          20,
          (u, v) =>
            onSide(x0 + 0.012 * u + 0.129 * v, 0.597 - 0.208 * v, s).add(V(0, 0, 0.003 * s)),
          s > 0,
        )
      }
    } else {
      const x = -0.749
      const text = tex(512, 112, (c) => {
        c.font = 'bold italic 81px Arial'
        c.fillStyle = '#f2ca90'
        c.fillText('V8 BITURBO', 8, 88)
      })
      planeTexture(bg, 'V8 BITURBO', text, (u, v) =>
        onSide(x + 0.271 * (s > 0 ? u : 1 - u), 0.594 + 0.052 * v, s).add(V(0, 0, 0.003 * s)),
      )
    }
  }
  return (mode: Style) =>
    switches.forEach((el) => {
      el.g.visible = el.style === mode
    })
}
export function createBody(body: T.Group, car: T.Group, f: Finish) {
  const hood = joint(car, 'Hood', V(-0.384, 0.779, 0))
  const doors: T.Group[] = [],
    glass: T.Group[] = [],
    finish: ((mode: Style) => void)[] = []
  f.glass.name = 'Side glass'
  f.glass.opacity = 0.745
  for (const s of [1, -1]) {
    const { hinge, panel } = joint(car, s > 0 ? 'Door_L' : 'Door_R', V(0.61, 1.098, 0.184 * s))
    doors.push(hinge)
    const dome = clamshell(body, hood.panel, f, s)
    sidePanels(body, f, s)
    doorDetail(panel, f, s, (u, v) => sideDoor(u, v, s))
    const cap = canopy(body, panel, f, s)
    glass.push(cap.screen)
    finish.push(livery(body, hood.panel, panel, f, s, dome, cap.rail))
    for (const q of [0.42, 0.806]) {
      sweep(body, 'Roof bearing', f.dark, 0.014, (t) => V(q + 0.069 * t, 1.077, 0.177 * s))
      sweep(panel, 'Hinge bush', f.chrome, 0.009, (t) => V(q + 0.061 * t, 1.074, 0.186 * s))
    }
  }
  patch(body, 'Undertray', f.carbon, 18, 5, (u, v) =>
    V(mix(FRONT, REAR, u), 0.087, (2 * v - 1) * 0.619),
  )
  for (const s of [-1, 1])
    patch(body, 'Floor', f.carbon, 60, 8, (u, v) =>
      V(mix(CF + RF, CR - RR, u), 0.087, s * v * 0.862),
    )
  return {
    setStyle(style: Style) {
      finish.forEach((fn) => fn(style))
    },
    setScreen(on: boolean) {
      glass.forEach((g) => (g.visible = on))
    },
    openCockpit(t: number) {
      doors[0].rotation.x = -1.27 * t
      doors[1].rotation.x = 1.27 * t
    },
    openDriver(t: number) {
      doors[0].rotation.x = -1.27 * t
    },
    openEngine(t: number) {
      hood.hinge.rotation.z = -1.084 * t
    },
  }
}
