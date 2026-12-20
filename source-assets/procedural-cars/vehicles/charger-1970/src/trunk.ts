import * as T from 'three'
import { V, mat, add, type Finish, mix, sweep, trace, patch, tex } from './geometry'
import { topY, topZ } from './body'
import { STRIPE, stripeMaterial } from './trim'
import { createCargo } from './cargo'
const FRONT = 1.824,
  REAR = 2.648,
  WIDTH = 0.665
const deck = (x: number, z: number) => V(x, topY(x) + 0.018 * (1 - (z / topZ(x)) ** 2), z)
export function createTrunk(body: T.Group, car: T.Group, f: Finish, merge: (o: T.Group) => void) {
  const pivot = new T.Group()
  pivot.name = 'Trunk'
  pivot.position.copy(deck(FRONT, 0))
  car.add(pivot)
  const lid = new T.Group()
  pivot.add(lid)
  lid.name = 'Boot panel'
  const face = (u: number, v: number) => deck(mix(FRONT, REAR, v), mix(-WIDTH, WIDTH, u))
  patch(lid, 'Deck lid', f.paint, 64, 40, face)
  const face2 = (u: number, v: number) => face(u, v).add(V(0, -0.025, 0))
  patch(lid, 'Stamped inner sheet', f.paint, 48, 35, face2, true)
  for (const j of [0, 1]) {
    for (const edge of [(u: number) => face(u, j), (u: number) => face(j, u)]) {
      sweep(lid, 'Trunk shutline', f.seal, 0.0026, edge, 64)
      patch(lid, 'Hemmed edge', f.paint, 52, 3, (u, v) => edge(u).add(V(0, -0.025 * v, 0)))
      sweep(body, 'Gutter seal', f.seal, 0.013, (u) => edge(u).add(V(0, -0.034, 0)), 64)
    }
    sweep(lid, 'Pressed brace', f.paint, 0.016, (t) =>
      face2(mix(0.054, 0.946, t), mix(0.1, 0.9, j ? t : 1 - t)),
    )
    sweep(lid, 'Lid stiffener', f.paint, 0.014, (t) => face2(mix(0.06, 0.94, t), j ? 0.89 : 0.11))
    sweep(lid, 'Side rib', f.paint, 0.014, (t) => face2(j ? 0.059 : 0.941, mix(0.1, 0.9, t)))
  }
  add(lid, 'Catch', new T.BoxGeometry(0.057, 0.035, 0.076), f.chrome, 2.58, 0.88)
  for (const [a, b] of [
    [1.732, FRONT],
    [REAR, 2.67],
  ])
    patch(body, 'Deck rail', f.paint, 60, 10, (u, v) => {
      const x = mix(a, b, v)
      return deck(x, (2 * u - 1) * topZ(x))
    })
  const band = new T.Group()
  band.name = 'Deck stripe'
  const surround = new T.Group()
  surround.name = 'Corner stripes'
  const stripe = stripeMaterial()
  for (const [a, b] of STRIPE) {
    patch(band, 'Lid stripe', stripe, 45, 4, (u, v) =>
      deck(mix(a, b, v), mix(-WIDTH, WIDTH, u)).add(V(0, 0.0018, 0)),
    )
    for (const side of [-1, 1]) {
      patch(
        surround,
        'Side stripe',
        stripe,
        16,
        5,
        (u, v) => {
          const x = mix(a, b, v)
          return deck(x, side * mix(WIDTH, topZ(x) + 0.0018, u)).add(V(0, 0.0018, 0))
        },
        side < 0,
      )
    }
  }
  merge(band)
  merge(surround)
  band.userData.dynamic = surround.userData.dynamic = true
  lid.add(band)
  body.add(surround)
  const lining = mat(0x45454a, 0.025, 0.91)
  lining.name = 'Loop carpet'
  lining.map = tex(576, 576, (c) => {
    c.fillStyle = '#d3d4d5'
    c.fillRect(0, 0, 576, 576)
    let r = 571
    for (let j = 0; j < 45000; j++) {
      r = (r * 48271) % 2147483647
      c.fillStyle = r % 2 ? '#ffffff24' : '#00000050'
      c.fillRect(r % 576, (r >> 11) % 576, 2, 3)
    }
  })
  add(body, 'Cargo floor', new T.BoxGeometry(1.14, 0.042, 1.57), lining, 2.096, 0.433)
  add(body, 'Cargo end', new T.BoxGeometry(0.02, 0.48, 1.47), lining, 1.564, 0.659)
  add(body, 'Tail board', new T.BoxGeometry(0.045, 0.45, 1.516), f.dark, 2.639, 0.65)
  for (const s of [-1, 1]) {
    patch(
      body,
      'Quarter top',
      f.paint,
      16,
      44,
      (u, v) => {
        const x = mix(FRONT, REAR, v)
        return deck(x, s * mix(WIDTH, topZ(x), u))
      },
      s < 0,
    )
    trace(lid, 'Gooseneck hinge', f.paint, 0.014, [
      V(1.969, 0.91, 0.555 * s),
      V(1.839, 0.864, 0.555 * s),
      V(1.752, 0.834, 0.555 * s),
      V(1.747, 0.899, 0.555 * s),
      V(1.824, 0.913, 0.555 * s),
    ])
    add(body, 'Side lining', new T.BoxGeometry(1.09, 0.414, 0.079), lining, 2.084, 0.651, s * 0.723)
    patch(body, 'Trunk return lip', f.paint, 49, 3, (u, v) =>
      deck(mix(FRONT, REAR, u), s * (WIDTH + 0.011 * v)).add(V(0, -0.078 * v, 0)),
    )
  }
  merge(lid)
  lid.position.copy(pivot.position).negate()
  const setCargo = createCargo(body, f, merge)
  return {
    openTrunk(t: number) {
      pivot.rotation.z = t * 1.19
    },
    setMovie(on: boolean) {
      band.visible = surround.visible = !on
      setCargo(on)
    },
  }
}
