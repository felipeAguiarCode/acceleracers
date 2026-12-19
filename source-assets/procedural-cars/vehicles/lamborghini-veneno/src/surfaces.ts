import * as T from 'three'
import { V, add, mix, patch, spline, sweep, type XYZ, type Finish } from './geometry'
import { doorFront } from './shape'
export type Rail = (u: number) => T.Vector3
export const segment =
  (a: T.Vector3, b: T.Vector3): Rail =>
  (u) =>
    a.clone().lerp(b, u)
export const arc =
  (path: number[][], s: number): Rail =>
  (t) =>
    V(spline(path, t), spline(path, t, 2), s * spline(path, t, 3))
export const station =
  (path: number[][], s: number): Rail =>
  (x) =>
    V(x, spline(path, x), s * spline(path, x, 2))
export const cut =
  (fn: Rail, a: number, b: number): Rail =>
  (u) =>
    fn(mix(a, b, u))
export const shift =
  (fn: Rail, x: number, y: number, z: number): Rail =>
  (u) =>
    fn(u).add(V(x, y, z))
export const loft = (
  g: T.Group,
  name: string,
  m: T.Material,
  a: Rail,
  b: Rail,
  n = 40,
  k = 3,
  flip = false,
) => patch(g, name, m, n, k, (u, v) => a(u).lerp(b(u), v), flip)
export function facet(g: T.Group, name: string, m: T.Material, s: number, points: XYZ[]) {
  const geo = new T.BufferGeometry(),
    n = points.length,
    idx: number[] = [],
    uv: number[] = []
  const vertices = points.map(([x, y, z]) => V(x, y, s * z))
  const dx = vertices[1].clone().sub(vertices[0]).normalize()
  const dy = vertices[n - 1].clone().sub(vertices[0])
  dy.addScaledVector(dx, -dy.dot(dx)).normalize()
  for (let i = 0; i < n; i++) {
    if (i > 1) idx.push(0, i - 1, i)
    const delta = vertices[i].clone().sub(vertices[0])
    uv.push(delta.dot(dx), delta.dot(dy))
  }
  geo.setFromPoints(vertices)
  geo.setIndex(idx)
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.computeVertexNormals()
  return add(g, name, geo, m)
}
const TRAILING = [
  [0, 0.069, 0.285, 0.942],
  [0.4, 0.202, 0.505, 0.908],
  [0.68, 0.298, 0.692, 0.936],
  [0.82, 0.353, 0.787, 0.944],
  [0.93, 0.293, 0.849, 0.82],
  [1, 0.256, 0.86, 0.777],
]
export const rear = (v: number, s: number) => arc(TRAILING, s)(v)
export const door = (u: number, v: number, s: number) => {
  const p = doorFront(v, s).lerp(rear(v, s), u)
  const arch = 4 * u * (1 - u)
  const a = Math.max(0, 1 - v / 0.82)
  const b = Math.max(0, 1 - (1 - v) / 0.18)
  p.y -= arch * (0.011 + 0.027 * (1 - a)) * (1 - b)
  p.z += s * arch * (0.011 - 0.016 * Math.sin(Math.min(0.82, v) * 3.831)) * (1 - b)
  return p
}
export const sill = (t: number, s: number) => door(t, 0, s)
export const glassBase = (u: number, s: number) => door(u, 1, s)
export function bead(g: T.Group, f: Finish, line: Rail, s: number) {
  sweep(g, 'Shut line', f.seal, 0.00205, (t) => line(t).add(V(0, 0.0002, 0.0007 * s)), 64)
}
export function tricolor(
  g: T.Group,
  name: string,
  colors: T.Material[],
  curve: (u: number, v: number) => T.Vector3,
) {
  for (let i = 0; i < 3; i++) patch(g, name, colors[i], 65, 3, (u, v) => curve(u, (i + v) / 3))
}
