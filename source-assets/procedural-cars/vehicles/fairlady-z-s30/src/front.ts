import * as T from 'three'
import {
  V,
  add,
  patch,
  sweep,
  PI,
  mix,
  smooth,
  spline,
  mat,
  tex,
  haloTexture,
  type Finish,
} from './geometry'
import { crown, skin, crease } from './body'
import { windshield } from './canopy'
import { createGrille } from './grille'
const HOOD = [
  [-1.922, 0.476, 0.594],
  [-1.78, 0.494, 0.66],
  [-1.68, 0.502, 0.689],
  [-1.38, 0.518, 0.742],
  [-1.05, 0.529, 0.779],
  [-0.715, 0.532, 0.805],
  [-0.503, 0.534, 0.825],
]
const noseEdge = (u: number) => V(-1.966 + 0.044 * u * u, 0.594 + 0.009 * (1 - u * u), 0.476 * u)
const edgeAt = (x: number, s: number) => V(x, spline(HOOD, x, 2), s * spline(HOOD, x))
function bonnet(x: number, u: number) {
  const k = smooth(-1.78, -0.58, x)
  const ridge = 0.194 + 0.267 * k
  const bulge = 0.057 * smooth(-1.721, -1.38, x) * (1 - 0.5 * smooth(-0.73, -0.49, x))
  const height = bulge * (1 - smooth(ridge * 0.6, ridge * 1.158, Math.abs(u)))
  const p = edgeAt(x, u)
  p.y += (0.013 + 0.005 * k) * (1 - u * u) + height
  return p
}
const contour = (x: number, t: number, s: number) => {
  const a = edgeAt(x, s),
    b = crown(x, s)
  const p = a.lerp(b, t)
  p.y += 0.004 * Math.sin(t * PI)
  return p
}
function createBonnet(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const { paint, seal, dark, chrome } = f
  const sheet = new T.Group()
  sheet.name = 'Hood assembly'
  const hood = (u: number, t: number) => bonnet(mix(-1.78, -0.503, t), u * 2 - 1)
  const underside = (u: number, t: number) => hood(u, t).add(V(0, -0.009, 0))
  patch(sheet, 'Hood skin', paint, 112, 54, hood)
  patch(sheet, 'Hood inner', dark, 78, 44, underside, true)
  for (const j of [0, 1]) {
    for (const edge of [(t: number) => hood(j, t), (t: number) => hood(t, j)]) {
      sweep(sheet, 'Hood gap', seal, 0.0031, edge, 78)
      patch(sheet, 'Folded hood edge', paint, 68, 2, (u, v) => edge(u).add(V(0, -v * 0.014, 0)))
      sweep(sheet, 'Inner frame', paint, 0.011, (t) => edge(t).add(V(0, -0.014, 0)))
    }
    sweep(sheet, 'Hood rib', paint, 0.012, (t) =>
      underside(mix(0.05, 0.95, t), mix(0.08, 0.914, j)).add(V(0, -0.005, 0)),
    )
    sweep(sheet, 'Diagonal rib', paint, 0.009, (t) =>
      underside(mix(0.049, 0.953, t), mix(j, 1 - j, t)).add(V(0, -0.004, 0)),
    )
  }
  merge(sheet)
  const hinge = new T.Group()
  hinge.name = 'Hood'
  hinge.position.set(-1.78, 0.649, 0)
  sheet.position.copy(hinge.position).negate()
  hinge.add(sheet)
  car.add(hinge)
  const front = (u: number, t: number) => noseEdge(u).lerp(bonnet(-1.78, u), t)
  patch(body, 'Nose bridge', paint, 52, 15, (u, t) => front(2 * u - 1, t))
  patch(body, 'Grille lip', paint, 54, 9, (u, v) => {
    const p = noseEdge(2 * u - 1)
    p.y = mix(0.564, p.y, v)
    p.x += 0.012 * (1 - v) ** 4 - 0.002 * Math.sin(v * PI)
    return p
  })
  const badge = front(0, 0.48)
  const disk = (m: T.Material, r: number, h: number) => {
    const w = add(
      body,
      'Bonnet badge',
      new T.CylinderGeometry(r, r, 0.005, 42),
      m,
      badge.x - 0.003,
      badge.y + h,
      0,
    )
    w.rotation.z = 0.383
  }
  disk(chrome, 0.033, 0.002)
  disk(seal, 0.027, 0.006)
  sweep(body, 'Nose crest', chrome, 0.0025, (t) =>
    badge.clone().add(V(-0.004, 0.009, mix(-0.024, 0.024, t))),
  )
  for (const s of [1, -1]) {
    patch(body, 'Upper front wing', paint, 76, 20, (u, t) => contour(mix(-1.68, -0.503, u), t, s))
    patch(body, 'Engine surround', paint, 60, 4, (u, t) => {
      const p = edgeAt(mix(-1.78, -0.503, u), s)
      return p.lerp(V(p.x, p.y - 0.071, s * 0.445), t)
    })
    patch(body, 'Inner front rail', seal, 60, 3, (u, v) => {
      const p = contour(mix(-1.68, -0.503, u), 0.4, s)
      p.y -= 0.035
      return p.lerp(V(p.x, 0.261, s * 0.535), v)
    })
    const cowl = (u: number, v: number) => {
      const p = bonnet(-0.503, s * u)
      const b = windshield(s * 0.755 * u, 0)
      return p.lerp(b, v)
    }
    patch(body, 'Cowl', paint, 60, 18, cowl)
    const corner = (u: number, v: number) => {
      const p = contour(-0.503, u, s)
      const b = windshield(s * mix(0.755, 1, u), 0)
      const q = p.lerp(b, v)
      const side = crown(mix(-0.503, -0.172, v), s)
      const line = crown(-0.503, s).lerp(windshield(s, 0), v)
      return q.addScaledVector(side.sub(line), u ** 2)
    }
    patch(body, 'Windscreen base', paint, 26, 22, corner)
    sweep(body, 'Rear fender joint', seal, 0.002, (t) => corner(0, t))
    for (let j = 0; j < 17; j++) {
      const a = 0.545 + j * 0.0217
      sweep(body, 'Vent', dark, 0.0036, (t) => cowl(a, 0.26 + t * 0.38).add(V(0, 0.0004, 0)), 8)
    }
  }
  patch(body, 'Firewall', dark, 48, 7, (u, v) => {
    const p = windshield(u * 2 - 1, 0)
    return p.lerp(V(p.x - 0.05, 0.34, p.z * 0.93), v)
  })
  return (progress: number) => {
    hinge.rotation.z = 1.214 * progress
  }
}
function createLens() {
  const m = mat(0xffffff, 0.19, 0.218)
  m.name = 'Sealed beam'
  m.map = tex(512, 512, (c) => {
    const g = c.createRadialGradient(262, 254, 8, 250, 250, 257)
    for (const [k, v] of [
      [0, '#fffdf2'],
      [0.15, '#edf2fa'],
      [0.24, '#828892'],
      [0.38, '#cfd8e2'],
      [0.69, '#ebedf4'],
      [0.87, '#a1a6ab'],
      [0.95, '#f2f2ef'],
      [1, '#424447'],
    ] as const)
      g.addColorStop(k, v)
    c.fillStyle = g
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 519; i += 11) {
      c.fillStyle = '#3d41476e'
      c.fillRect(i, 0, 3, 512)
      c.fillStyle = '#ffffffaf'
      c.fillRect(i + 3, 0, 2, 512)
    }
    for (let i = 0; i < 512; i += 54) {
      c.fillStyle = '#2929376a'
      c.fillRect(0, i, 512, 3)
      c.fillStyle = '#ffffff88'
      c.fillRect(0, i + 3, 512, 3)
    }
    c.fillStyle = '#222936'
    c.font = 'bold 24px Arial'
    c.fillText('KOITO', 213, 366)
  })
  m.emissiveMap = m.map
  m.emissive.setHex(0xffe9bf)
  return m
}
function createHeadlight(body: T.Group, f: Finish, s: number, lamp: T.Material, halo: T.SpriteMaterial) {
  const { paint, dark, seal, chrome } = f
  const z = 0.616,
    y = 0.586
  // Scoop the lamp bucket from the fender. The leading edge leans back at its top.
  const lip = (a: number) => {
    const c = Math.cos(a),
      h = Math.sin(a)
    return V(-1.902 + 0.166 * ((1 + c) / 2) ** 1.35 + 0.012 * h, y + 0.125 * c, s * (z + 0.119 * h))
  }
  const inner = (a: number) => V(-1.735, y + 0.103 * Math.cos(a), s * (z + 0.103 * Math.sin(a)))
  patch(body, 'Headlamp recess', paint, 104, 23, (u, v) => {
    const a = u * 2 * PI
    return lip(a)
      .lerp(inner(a), v)
      .add(V(0, 0.004 * Math.sin(v * PI) * Math.cos(a), s * 0.004 * Math.sin(v * PI) * Math.sin(a)))
  })
  sweep(body, 'Rolled lip', paint, 0.0032, (t) => lip(2 * PI * t), 114)
  const center = (q: number) => V(-1.732, y, s * z).lerp(inner(q), 1.03)
  patch(body, 'Cup', seal, 80, 3, (u, v) => center(u * 2 * PI).lerp(V(-1.724, y, s * z), v))
  const ring = (m: T.Material, r: number, w: number, x: number) =>
    add(body, 'Lamp rim', new T.TorusGeometry(r, w, 9, 64).rotateY(PI / 2), m, x, y, z * s)
  ring(dark, 0.099, 0.006, -1.739)
  ring(chrome, 0.092, 0.005, -1.747)
  ring(seal, 0.087, 0.0028, -1.7475)
  const geo = new T.SphereGeometry(0.0866, 52, 18, -PI / 2, PI)
  const pos = geo.getAttribute('position'),
    uv = geo.getAttribute('uv')
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, 0.5 + pos.getZ(i) / 0.1732, 0.5 + pos.getY(i) / 0.1732)
    pos.setX(i, pos.getX(i) * 0.148)
  }
  geo.computeVertexNormals()
  add(body, 'Headlight lens', geo, lamp, -1.751, y, z * s)
  const glow = new T.Sprite(halo)
  glow.position.set(-1.809, y, z * s)
  glow.scale.set(0.405, 0.405, 1)
  body.add(glow)
  const join = (start: number, end: number, path: (u: number) => T.Vector3) => {
    patch(body, 'Headlight fairing', paint, 24, 12, (u, v) => {
      const a = mix(start, end, u)
      const p = lip(a).lerp(path(u), v)
      p.z += s * 0.004 * Math.sin(a) * Math.sin(PI * v)
      return p
    })
  }
  const a = skin(-1.68, 0.43, s)
  join(-PI * 0.805, -PI * 0.53, (t) => V(-1.922, mix(0.43, 0.594, t), s * mix(0.462, 0.476, t)))
  join(-PI * 0.53, -PI * 0.378, (t) => noseEdge(s).lerp(edgeAt(-1.78, s), t))
  join(-PI * 0.378, -PI * 0.233, (t) => edgeAt(mix(-1.78, -1.68, t), s))
  join(-PI * 0.233, 0, (t) => contour(-1.68, t, s))
  join(0, PI * 0.317, (t) => skin(-1.68, mix(0.721, crease(-1.68), t * t), s))
  join(PI * 0.317, PI * 0.606, (t) => skin(-1.68, mix(crease(-1.68), 0.43, t), s))
  join(PI * 0.606, PI * 0.83, (t) => a.clone().lerp(V(-1.877, 0.43, s * 0.75), t))
  join(PI * 0.83, PI * 1.195, (t) =>
    V(-1.877 - 0.045 * Math.sin(PI * t * 0.5), 0.43, s * (0.462 + 0.288 * Math.cos(PI * t * 0.5))),
  )
  sweep(body, 'Bucket parting line', dark, 0.002, (t) => skin(-1.68, mix(0.436, 0.721, t), s), 46)
  sweep(body, 'Bucket parting line', dark, 0.002, (t) => contour(-1.68, t, s))
}
export function createNose(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  createGrille(body, f)
  const openHood = createBonnet(body, car, f, merge)
  const lamp = createLens()
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xffdfab,
    depthWrite: false,
    blending: T.AdditiveBlending,
    transparent: true,
    opacity: 0.42,
  })
  for (const s of [-1, 1]) createHeadlight(body, f, s, lamp, halo)
  const frontLights = (on: boolean) => {
    lamp.emissiveIntensity = on ? 1.03 : 0
    halo.opacity = on ? 0.54 : 0
  }
  return { openHood, frontLights }
}
