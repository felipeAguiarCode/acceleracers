import * as T from 'three'

export type XYZ = [number, number, number]
export const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
export const clamp = (t: number, min = 0, max = 1) => Math.min(max, Math.max(min, t))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, t: number) => {
  const f = clamp((t - a) / (b - a))
  return f * f * (3 - 2 * f)
}
export const bell = (x: number, center: number, radius: number) =>
  Math.exp(-(((x - center) / radius) ** 2))
export const PI = Math.PI
export function spline(pts: number[][], x: number, field = 1) {
  let i = 0
  while (i < pts.length - 2 && pts[i + 1][0] < x) i++
  const p = pts[Math.max(0, i - 1)],
    a = pts[i],
    b = pts[i + 1],
    q = pts[Math.min(i + 2, pts.length - 1)]
  const d = b[0] - a[0],
    t = clamp((x - a[0]) / d)
  const m = ((b[field] - p[field]) / (b[0] - p[0])) * d,
    n = ((q[field] - a[field]) / (q[0] - a[0])) * d
  return mix(a[field], b[field], t * t * (3 - 2 * t)) + t * (1 - t) * ((1 - t) * m - t * n)
}

export function add(
  parent: T.Object3D,
  name: string,
  geo: T.BufferGeometry,
  m: T.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const o = new T.Mesh(geo, m)
  o.name = name
  o.position.set(x, y, z)
  parent.add(o)
  return o
}
export function patch(
  parent: T.Object3D,
  name: string,
  m: T.Material,
  nx: number,
  ny: number,
  f: (u: number, v: number) => T.Vector3,
  flip = false,
) {
  const pos: number[] = [],
    uv: number[] = [],
    index: number[] = []
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const u = i / nx,
        v = j / ny,
        p = f(u, v)
      pos.push(p.x, p.y, p.z)
      uv.push(u, v)
      if (i && j) {
        const d = i + j * (nx + 1),
          c = d - 1,
          b = d - (nx + 1),
          a = b - 1
        if (flip) index.push(a, c, b, c, d, b)
        else index.push(a, b, c, c, b, d)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return add(parent, name, geo, m)
}
export function trace(
  parent: T.Object3D,
  name: string,
  material: T.Material,
  r: number,
  points: T.Vector3[],
  round = 7,
  closed = false,
  segments = Math.max(20, points.length * 2),
) {
  return add(
    parent,
    name,
    new T.TubeGeometry(new T.CatmullRomCurve3(points, closed), segments, r, round, closed),
    material,
  )
}
export function sweep(
  parent: T.Object3D,
  name: string,
  m: T.Material,
  r: number,
  f: (t: number) => T.Vector3,
  n = 48,
) {
  return trace(
    parent,
    name,
    m,
    r,
    Array.from({ length: n + 1 }, (_, i) => f(i / n)),
    6,
    false,
    n,
  )
}
export function oval(
  parent: T.Object3D,
  name: string,
  m: T.Material,
  center: T.Vector3,
  rx: number,
  ry: number,
  rz: number,
  n = 36,
) {
  const obj = add(parent, name, new T.SphereGeometry(1, n, n / 2), m)
  obj.position.copy(center)
  obj.scale.set(rx, ry, rz)
  return obj
}
export function mat(color: number, metalness = 0.12, roughness = 0.4) {
  return new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide })
}
export function tex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const t = new T.CanvasTexture(canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
export function trimTexture() {
  const map = tex(1024, 1024, (c) => {
    c.fillStyle = '#11151c'
    c.fillRect(0, 0, 1024, 1024)
    for (let i = 0; i < 128; i++)
      for (let j = 0; j < 128; j++) {
        const x = i * 8,
          y = j * 8,
          vertical = (i + j) % 4 < 2
        c.save()
        c.translate(x + 4, y + 4)
        if (!vertical) c.rotate(PI / 2)
        const g = c.createLinearGradient(-4, 0, 4, 0)
        g.addColorStop(0, '#151820')
        g.addColorStop(0.48, vertical ? '#44474c' : '#303239')
        g.addColorStop(1, '#1d2026')
        c.fillStyle = g
        c.fillRect(-4, -4, 8, 8)
        c.restore()
      }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}
export function gridTexture() {
  const map = tex(256, 128, (c) => {
    c.fillStyle = '#06070a'
    c.fillRect(0, 0, 256, 128)
    c.lineWidth = 1.65
    c.strokeStyle = '#363942'
    for (let j = -1; j <= 8; j++)
      for (let i = -1; i <= 8; i++) {
        const x = i * 32 + (j % 2) * 16,
          y = j * 16
        c.beginPath()
        for (let k = 0; k <= 6; k++)
          c.lineTo(x + 18.45 * Math.sin((k * PI) / 3), y + 10.67 * Math.cos((k * PI) / 3))
        c.stroke()
      }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}
export function haloTexture() {
  return tex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [r, a] of [
      [0, 1],
      [0.1, 0.65],
      [0.24, 0.22],
      [0.42, 0.09],
      [0.75, 0.017],
      [1, 0],
    ])
      g.addColorStop(r, 'rgba(255,255,255,' + a + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}
