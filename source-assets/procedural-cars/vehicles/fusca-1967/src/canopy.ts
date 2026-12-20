import * as T from 'three'
import { mix, clamp, PI, mat, tex, spline, patch, sweep, V, type Finish } from './geometry'
import { flank, shoulder, sail, GUIDE } from './profile'
import { buildDoor, leftEdge, rightEdge } from './body'
import type { Style } from './car'

const rail = (x: number, s: number) => V(x, spline(GUIDE, x), spline(GUIDE, x, 2) * s)
function roof(x: number, z: number) {
  const y = spline(GUIDE, x, 3),
    w = spline(GUIDE, x, 2),
    u = z / w
  const edge = mix(0.425, 0.0, clamp((x - 1.14) / 0.251))
  return V(x, y + (spline(GUIDE, x) - y) * ((1 - edge) * u * u + edge * u ** 6), z)
}
function screen(u: number, v: number) {
  const a = V(-0.68 - 0.038 * (1 - u * u), 0.909 + 0.034 * (1 - u * u), 0.616 * u)
  return a.lerp(roof(-0.417, u * 0.552), v)
}
type Edge = (t: number) => T.Vector3
type Surface = (u: number, v: number) => T.Vector3
function fill(g: T.Group, name: string, m: T.Material, a: Edge, b: Edge, rows = 5) {
  patch(g, name, m, 42, rows, (u, v) => a(u).lerp(b(u), v))
}
function glassFrame(g: T.Group, f: Finish, fn: Surface, s: number, r = 0.012) {
  for (const i of [0, 1])
    for (const hor of [true, false]) {
      const edge = (t: number) => (hor ? fn(t, i) : fn(i, t))
      sweep(g, 'Rubber gasket', f.seal, r, edge)
      sweep(g, 'Brightwork', f.chrome, 0.00215, (t) => edge(t).add(V(0, 0, s * (r - 0.0006))))
    }
}
const round = (t: number, w: number) => w * (1 - Math.sqrt(1 - clamp(1 - t / w) ** 2))
function side(x: number, t: number, s: number) {
  const h = shoulder(x)
  const a = V(x, h, flank(x, h) * s)
    .lerp(rail(x, s), t)
    .add(V(0, 0, s * 0.014 * Math.sin(PI * t)))
  a.z = s * sail(x, a.y, a.z * s)
  return a
}
function start(t: number, s: number) {
  return side(mix(leftEdge(1), -0.376, t) - 0.012 * Math.sin(PI * t), t, s)
}
function end(t: number, s: number) {
  return side(mix(rightEdge(1), 0.35, t), t, s)
}
function sidePane(u: number, v: number, s: number) {
  const t = 0.098 + v * 0.786
  const x = mix(
    start(t, s).x + 0.043 + round(v, 0.058) + round(1 - v, 0.138),
    end(t, s).x - 0.043 - round(1 - v, 0.054) - round(v, 0.038),
    u,
  )
  return side(x, t, s).add(V(0, 0, -s * 0.006))
}
function quarter(u: number, v: number, s: number) {
  const t = 0.092 + 0.777 * v
  const a = end(t, s).x + 0.048 + round(v, 0.054) + round(1 - v, 0.065)
  const b =
    1.051 - 0.022 * v - 0.11 * v ** 3 - 0.173 * v ** 7 - round(v, 0.114) - round(1 - v, 0.137)
  return side(mix(a, b, u), t, s).add(V(0, 0, -s * 0.007))
}
const rearPane = (u: number, v: number) => {
  const x = mix(1.349, 1.027, v)
  const w = mix(0.461, 0.447, v) - round(v, 0.075) - round(1 - v, 0.092)
  return roof(x, (2 * u - 1) * w)
}
function shell(body: T.Group, car: T.Group, f: Finish) {
  const top = f.paint.clone()
  top.name = 'Roof enamel'
  const leather = mat(0xd5c7ae, 0.03, 0.77)
  leather.name = 'Headliner'
  const window = f.glass.clone()
  window.name = 'Windscreen'
  window.opacity = 0.526
  window.metalness = 0.18
  window.roughness = 0.11
  window.color.setHex(0x132024)
  const front = (u: number, v: number) => screen(2 * u - 1, v)
  const q = (u: number, v: number) => {
    const w = 1 - round(v, 0.1) - round(1 - v, 0.125)
    return screen((2 * u - 1) * w * 0.961, 0.063 + 0.877 * v)
  }
  const windshield = patch(body, 'Flat windshield', window, 52, 49, q)
  windshield.renderOrder = 4
  function chromeSeal(fn: Surface, sign: number) {
    for (const i of [0, 1])
      for (const hor of [true, false]) {
        const e = (t: number) => (hor ? fn(t, i) : fn(i, t))
        sweep(body, 'Window seal', f.seal, 0.011, e, 74)
        sweep(
          body,
          'Window piping',
          f.chrome,
          0.0025,
          (t) => e(t).add(V(0.009 * sign, 0.005, 0)),
          74,
        )
      }
  }
  chromeSeal(q, -1)
  const rear = f.glass.clone()
  rear.name = 'Backlight'
  rear.opacity = 0.586
  rear.metalness = 0.167
  const glass = patch(body, 'Rear glass', rear, 53, 46, rearPane, true)
  glass.renderOrder = 2
  chromeSeal(rearPane, 1)
  for (const i of [0, 1]) {
    fill(
      body,
      'Windshield frame',
      i ? top : f.paint,
      (t) => q(t, i),
      (t) => front(t, i),
    )
    fill(
      body,
      'Windshield frame',
      f.paint,
      (t) => q(i, t),
      (t) => front(i, t),
    )
    const x = i ? 1.008 : 1.391
    fill(
      body,
      'Roof skirt',
      i ? top : f.paint,
      (t) => rearPane(t, i),
      (u) => roof(x, (2 * u - 1) * spline(GUIDE, x, 2)),
      11,
    )
    const s = i ? 1 : -1
    fill(
      body,
      'Rear pillar',
      f.paint,
      (u) => rearPane(i, u),
      (u) => rail(mix(1.391, 1.008, u), s),
      10,
    )
    fill(
      body,
      'A pillar',
      f.paint,
      (t) => screen(s, t),
      (t) => start(t, s),
    )
    const reveal = (t: number) => start(t, s).add(V(0.005, -0.007, -0.049 * s))
    fill(body, 'Pillar edge', f.paint, (t) => start(t, s), reveal)
    fill(body, 'Front lining', leather, (t) => screen(s, t), reveal)
    sweep(body, 'Column pad', leather, 0.018, reveal)
    const gutter = (u: number) => rail(mix(-0.417, 1.391, u), s)
    sweep(body, 'Drip gutter', f.paint, 0.009, gutter, 92)
    sweep(body, 'Gutter trim', f.chrome, 0.0043, (t) => gutter(t).add(V(0, 0.003, 0.008 * s)), 92)
    fill(body, 'Inner cant rail', leather, gutter, (t) => gutter(t).add(V(0, -0.02, -0.035 * s)))
    const pane = (u: number, v: number) => quarter(u, v, s)
    patch(body, 'Quarter light', rear, 45, 43, pane, s < 0).renderOrder = 3
    glassFrame(body, f, pane, s, 0.011)
    for (const j of [0, 1]) {
      patch(
        body,
        'Quarter post',
        f.paint,
        46,
        23,
        (u, v) => {
          const a = pane(j, u)
          const x = mix(a.x, j ? 1.391 : end(u, s).x, v)
          return side(x, mix(0.092 + 0.777 * u, u, v), s).add(V(0, 0, -0.007 * s * (1 - v)))
        },
        j === 1 ? s > 0 : s < 0,
      )
      // Follow the profile of the roof at every point across the outer band.
      patch(body, 'Quarter edge', f.paint, 57, 11, (u, v) => {
        const p = pane(u, j)
        const x = mix(p.x, mix(end(j, s).x, 1.391, u), v)
        return side(x, mix(j ? 0.869 : 0.092, j, v), s).add(V(0, 0, -s * 0.007 * (1 - v)))
      })
    }
    const post = (t: number) => end(t, s).add(V(0.014, 0, -0.039 * s))
    fill(body, 'B pillar', f.paint, (t) => end(t, s), post)
    sweep(body, 'B pillar pad', leather, 0.016, post)
    sweep(body, 'B pillar seal', f.seal, 0.003, (t) => end(t, s))
  }
  // Surround an actual opening, allowing either configuration of the fabric panel.
  const from = -0.276,
    to = 0.782,
    width = 0.433
  function plate(name: string, a: number, b: number, left: Edge, right: Edge) {
    const pos = (u: number, v: number) => roof(mix(a, b, u), mix(left(u).z, right(u).z, v))
    patch(body, name, top, 71, 25, pos, true)
    patch(body, 'Roof lining', leather, 54, 18, (u, v) => pos(u, v).add(V(0, -0.022, 0)))
  }
  for (const [a, b] of [
    [-0.417, from],
    [to, 1.008],
  ]) {
    plate(
      'Roof enamel',
      a,
      b,
      (t) => rail(mix(a, b, t), -1),
      (t) => rail(mix(a, b, t), 1),
    )
  }
  const track = (u: number, v: number) => roof(mix(from, to, u), width * (v * 2 - 1))
  for (const i of [0, 1]) {
    const e = (t: number) => rail(mix(from, to, t), i ? 1 : -1)
    const l = (t: number) => track(t, i)
    plate('Roof enamel', from, to, i ? l : e, i ? e : l)
    for (const fn of [l, (t: number) => track(i, t)]) {
      fill(body, 'Roof channel', f.seal, fn, (t) => fn(t).add(V(0, -0.024, 0)))
      sweep(body, 'Sunroof edge', f.seal, 0.003, fn, 59)
    }
  }
  const closed = new T.Group(),
    fold = new T.Group()
  closed.name = 'Sunroof closed'
  fold.name = 'Sunroof folded'
  car.add(closed, fold)
  const canvas = mat(0xd9d4c3, 0, 0.79)
  canvas.name = 'Woven canvas'
  const grain = tex(64, 64, (c) => {
    c.fillStyle = '#fdfdfd'
    c.fillRect(0, 0, 64, 64)
    for (let i = 0; i < 64; i += 2) {
      c.fillStyle = 'rgba(120,120,120,.085)'
      c.fillRect(i, 0, 1, 64)
      c.fillRect(0, i, 64, 1)
    }
  })
  grain.wrapS = grain.wrapT = T.RepeatWrapping
  grain.repeat.set(10, 8)
  canvas.map = grain
  const fabric = (u: number, v: number) =>
    track(u, v).add(V(0, 0.006 + 0.0022 * Math.sin(u * PI * 5) ** 4, 0))
  const textile = new T.Group()
  textile.name = 'Fabric insert'
  closed.add(textile)
  const metal = patch(
    closed,
    'Sliding roof',
    f.paint,
    86,
    41,
    (u, v) => track(u, v).add(V(0, 0.0007, 0)),
    true,
  )
  const lining = patch(closed, 'Sliding roof lining', leather, 33, 15, (u, v) =>
    track(u, v).add(V(0, -0.021, 0)),
  )
  const setMetalRoof = (steel: boolean) => {
    metal.visible = lining.visible = steel
    textile.visible = !steel
    fold.visible = !steel && !closed.visible
  }
  patch(textile, 'Canvas panel', canvas, 89, 46, fabric, true)
  for (const i of [0, 1])
    sweep(textile, 'Double seam', canvas, 0.003, (u) => fabric(u, 0.012 + 0.976 * i))
  const folded = (u: number, v: number) => {
    const x = 0.55 + 0.233 * u
    return roof(x, (v * 2 - 1) * width).add(V(0, 0.012 + 0.067 * Math.sin(4 * PI * u) ** 2, 0))
  }
  patch(fold, 'Accordioned fabric', canvas, 94, 32, folded, true)
  for (const i of [0, 1]) {
    fill(
      fold,
      'Canvas gusset',
      canvas,
      (t) => folded(t, i),
      (t) => roof(0.55 + 0.233 * t, width * (i * 2 - 1)),
    )
    sweep(fold, 'Fastener', f.seal, 0.006, (t) => folded(t, 0.083 + 0.834 * i))
  }
  const setRoof = (open: boolean) => {
    fold.visible = open && !metal.visible
    closed.visible = !open
  }
  setRoof(false)
  return { setRoof, top, canvas, leather, setMetalRoof }
}
export function createCanopy(body: T.Group, car: T.Group, f: Finish) {
  const roofParts = shell(body, car, f)
  const cards = mat(0xb68b5f, 0.02, 0.59)
  const movers: ((t: number) => void)[] = [],
    sliders: T.Group[] = []
  const glass = f.glass.clone()
  glass.name = 'Side glass'
  glass.opacity = 0.541
  glass.metalness = 0.162
  for (const s of [1, -1]) {
    const door = new T.Group()
    door.name = s === 1 ? 'Left door' : 'Right door'
    buildDoor(door, f, s, cards)
    const fn = (u: number, v: number) => sidePane(u, v, s)
    const splitter = (t: number) =>
      clamp((-0.225 - fn(0, t).x) / (fn(1, t).x - fn(0, t).x), 0.055, 0.55)
    const pane = (u: number, v: number) => fn(mix(splitter(v), 1, u), v)
    const quarter = (u: number, v: number) => fn(splitter(v) * u, v)
    const runner = new T.Group()
    runner.name = s === 1 ? 'Glass_L' : 'Glass_R'
    patch(runner, 'Sliding glass', glass, 41, 45, pane, s < 0).renderOrder = 3
    patch(door, 'Vent wing', glass, 11, 45, quarter, s < 0).renderOrder = 3
    for (const j of [0, 1]) {
      fill(
        door,
        'Door frame',
        f.paint,
        (t) => fn(j, t),
        (t) => (j ? end(t, s) : start(t, s)),
      )
      patch(door, 'Door surround', f.paint, 54, 9, (u, v) => {
        const x = mix(fn(u, j).x, mix(start(j, s).x, end(j, s).x, u), v)
        return side(x, mix(j ? 0.884 : 0.098, j, v), s).add(V(0, 0, -s * 0.006 * (1 - v)))
      })
      sweep(door, 'Door shutline', f.seal, 0.0024, (t) => (j ? end(t, s) : start(t, s)))
    }
    glassFrame(door, f, fn, s, 0.011)
    sweep(door, 'Vent seal', f.seal, 0.011, (t) => pane(0, t))
    sweep(door, 'Vent divider', f.chrome, 0.007, (t) => pane(0, t).add(V(0, 0, 0.008 * s)))
    sweep(door, 'Sill bead', f.chrome, 0.006, (t) => fn(t, 0).add(V(0, -0.008, 0.011 * s)))
    const pivot = new T.Group()
    pivot.name = s > 0 ? 'Door_L' : 'Door_R'
    pivot.position.set(-0.596, 0.698, 0.649 * s)
    door.position.copy(pivot.position).negate()
    runner.position.copy(door.position)
    pivot.add(door, runner)
    car.add(pivot)
    movers.push((t) => (pivot.rotation.y = -s * 1.13 * t))
    sliders.push(runner)
  }
  return {
    setRoof: roofParts.setRoof,
    setCabinStyle: (style: Style) => {
      const plain = style === 'plain',
        dark = style === 'black'
      cards.color.setHex(plain ? 0x693924 : dark ? 0x19171b : 0x73797d)
      roofParts.top.color.copy(f.paint.color)
      roofParts.setMetalRoof(plain)
      roofParts.canvas.color.setHex(dark ? 0x181818 : plain ? 0xeae3d1 : 0xc7c5b9)
      roofParts.leather.color.setHex(dark ? 0x242123 : 0xe0d6bf)
    },
    openDoors: (t: number) => movers.forEach((fn) => fn(t)),
    setWindows: (t: number) => sliders.forEach((g) => (g.visible = t < 0.5)),
  }
}
