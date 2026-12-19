import * as T from 'three'
import {
  V,
  mat,
  add,
  patch,
  sweep,
  mix,
  PI,
  oval,
  tex,
  haloTexture,
  smooth,
  type Finish,
} from './geometry'
import { rim } from './bumper'
import { wall, hood, sills, span } from './profile'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const nose = -2.158
const aft = -1.787
const across = 0.811
const inside = 0.433,
  outside = 0.788
const travel = 0.562

export function createNose(body: T.Group, car: T.Group, f: Finish, reduce: (g: T.Group) => void) {
  const hinges: T.Group[] = [],
    glows: T.Sprite[] = []
  const shade = mat(0x0f1115, 0.32, 0.43),
    lens = mat(0x8e9cab, 0.24, 0.22)
  lens.name = 'Carello glass'
  shade.name = 'Headlight bezel'
  const lit = mat(0xbac2c3, 0.52, 0.22)
  lit.name = 'Main beam'
  const ribbed = mat(0x777c82, 0.06, 0.29)
  ribbed.name = 'Fluted reflector'
  let start = 0.57,
    end = 0.77
  for (let i = 0; i < 26; i++) {
    const mid = (start + end) / 2
    if (rim(mid).z < across) start = mid
    else end = mid
  }
  for (const s of [-1, 1]) {
    const side = s === 1
    const point = (x: number, z: number) => hood(x, s * z)
    const section = (owner: T.Group, x1: number, x2: number, z1: number, z2: number, nx = 32) => {
      patch(owner, 'Bonnet', f.paint, nx, 72, (u, v) => point(mix(x1, x2, u), mix(z1, z2, v)), side)
    }
    // Interpolate from the curved front edge to the two rectangular lamp openings.
    const ridge = patch(
      body,
      'Nose ridge',
      f.paint,
      110,
      24,
      (u, v) => {
        const p = rim(start * u)
        p.z *= s
        const h = hood(nose, p.z),
          q = p.clone().lerp(h, v)
        q.x -= 0.026 * Math.sin(v * PI) * (1 - 0.38 * u ** 6)
        q.y += 0.009 * Math.sin(v * PI)
        return q
      },
      !side,
    )
    const wing = patch(
      body,
      'Wing roll',
      f.paint,
      82,
      24,
      (u, v) => {
        const p = rim(mix(start, 1, u))
        p.z *= s
        const q = point(mix(nose, -1.745, u * u * (2 - u)), across)
        const a = 1 - smooth(0, 0.72, u)
        const lift = mix(1 - (1 - v) ** 2.29, v, a)
        const y = mix(p.y, q.y, lift) + a * 0.009 * Math.sin(v * PI)
        const roll = 1 - Math.pow(Math.max(0, 1 - ((y - p.y) / (q.y - p.y)) ** 2), 0.435)
        const z = mix(p.z, q.z, roll)
        const k = 0.026 * Math.sin(v * PI) * (1 - 0.38 * (Math.abs(z) / across) ** 6)
        return V(mix(p.x, q.x, v) - a * k, y, z)
      },
      s < 0,
    )
    // Equal normals on the roll and the nose prevent a discontinuity in the reflected strip light.
    const a = ridge.geometry.getAttribute('normal'),
      b = wing.geometry.getAttribute('normal')
    for (let j = 0; j <= 24; j++) {
      const i = (j + 1) * 111 - 1,
        k = j * 83
      const n = V(a.getX(i) + b.getX(k), a.getY(i) + b.getY(k), a.getZ(i) + b.getZ(k)).normalize()
      a.setXYZ(i, n.x, n.y, n.z)
      b.setXYZ(k, n.x, n.y, n.z)
    }
    section(body, nose, aft, 0, inside)
    section(body, nose, aft, outside, across)
    section(body, aft, -1.745, 0, across)
    // Curved front wings meet the base of the windscreen.
    patch(
      body,
      'Luggage lid',
      f.paint,
      96,
      72,
      (u, v) => {
        const x = mix(-1.745, -0.805, u)
        return point(x, v * span(x))
      },
      side,
    )
    sweep(body, 'Lid shut line', f.seal, 0.0034, (u) => {
      const x = mix(nose, -1.02, u)
      return point(x, inside + 0.116 * smooth(0.25, 1, u))
    })
    sweep(body, 'Bonnet edge', f.seal, 0.0033, (u) => point(nose, u * outside))
    sweep(body, 'Door hinge line', f.seal, 0.003, (u) => point(-0.805, mix(0.76, 0.806, u)))
    // Below the retracted lamp assembly is a sealed, recessed bucket.
    for (const x of [nose, aft])
      patch(body, 'Light bucket', f.seal, 26, 1, (u, v) =>
        point(x, mix(inside, outside, u)).lerp(V(x, 0.374, s * mix(inside, outside, u)), v),
      )
    for (const z of [inside, outside])
      patch(body, 'Light well', f.seal, 24, 1, (u, v) =>
        point(mix(nose, aft, u), z).lerp(V(mix(nose, aft, u), 0.372, s * z), v),
      )
    add(
      body,
      'Light well bottom',
      new T.BoxGeometry(0.378, 0.026, 0.36),
      f.seal,
      -1.97,
      0.377,
      s * 0.612,
    )
    const pivot = new T.Group(),
      head = new T.Group(),
      unit = new T.Group()
    pivot.name = 'Headlight_' + (side ? 'L' : 'R')
    pivot.position.copy(point(aft, 0.61))
    head.position.copy(pivot.position).negate()
    head.name = 'Headlamp shell'
    pivot.add(head)
    car.add(pivot)
    hinges.push(pivot)
    section(head, nose, aft, inside, outside)
    const raised = (p: T.Vector3) =>
      p
        .clone()
        .sub(pivot.position)
        .applyAxisAngle(V(0, 0, 1), -travel)
        .add(pivot.position)
    const top = raised(point(nose, 0.61))
    const bottom = V(top.x - 0.024, top.y - 0.177, top.z)
    const back = (p: T.Vector3) =>
      p
        .clone()
        .sub(pivot.position)
        .applyAxisAngle(V(0, 0, 1), travel)
        .add(pivot.position)
    for (const z of [inside, outside]) {
      patch(head, 'Pop-up wall', shade, 24, 4, (u, v) => {
        const p = point(mix(nose, aft, u), z)
        return p.lerp(
          back(bottom)
            .setZ(s * z)
            .lerp(V(aft, 0.506, s * z), u),
          v,
        )
      })
      sweep(head, 'Lamp trim', f.seal, 0.0033, (u) => point(mix(nose, aft, u), z))
    }
    for (const x of [nose, aft])
      sweep(head, 'Head lamp joint', f.seal, 0.0033, (u) => point(x, mix(inside, outside, u)))
    patch(head, 'Underside', shade, 1, 1, (u, v) =>
      back(bottom)
        .lerp(V(aft, 0.506, 0), u)
        .setZ(s * mix(inside, outside, v)),
    )
    patch(head, 'Lamp surround', shade, 26, 2, (u, v) =>
      point(nose, mix(inside, outside, u)).lerp(back(bottom).setZ(s * mix(inside, outside, u)), v),
    )
    unit.position.copy(back(top.clone().lerp(bottom, 0.51)))
    unit.rotation.z = travel - 0.131
    head.add(unit)
    add(unit, 'Light housing', new RoundedBoxGeometry(0.039, 0.166, 0.349, 4, 0.016), shade, -0.001)
    for (const dir of [-1, 1]) {
      const z = dir * 0.084
      for (const [r, m, x, rad] of [
        [0.076, f.seal, -0.022, 0.007],
        [0.069, f.chrome, -0.024, 0.004],
        [0.063, lens, -0.025, 0.0024],
      ] as const) {
        const ring = add(unit, 'Carello rim', new T.TorusGeometry(r, rad, 8, 52), m, x, 0, z)
        ring.rotation.y = PI / 2
      }
      const glass = dir === s ? lit : lens
      oval(unit, 'Parabolic lens', glass, V(-0.023, 0, z), 0.015, 0.067, 0.067)
      for (let j = -9; j <= 9; j++) {
        const dz = j * 0.00665,
          h = Math.sqrt(0.064 ** 2 - dz ** 2)
        sweep(
          unit,
          'Lens prism',
          ribbed,
          0.00054,
          (u) => {
            const y = h * (2 * u - 1)
            return V(-0.023 - 0.015 * Math.sqrt(1 - (dz ** 2 + y ** 2) / 0.067 ** 2), y, z + dz)
          },
          12,
        )
      }
      const halo = new T.Sprite(
        new T.SpriteMaterial({
          map: haloTexture(),
          color: 0xffedce,
          transparent: true,
          opacity: 0.59,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      )
      halo.name = 'Light bloom'
      halo.position.set(-0.045, 0, z)
      halo.scale.setScalar(0.441)
      if (dir === s) {
        unit.add(halo)
        glows.push(halo)
      }
    }
    reduce(head)
    // Lower closing panels in the footwell.
    patch(body, 'Undershield', f.dark, 12, 1, (u, v) => {
      const x = mix(-1.745, -1.64, u)
      return wall(x, sills(x), s).multiply(V(1, 1, 1 - v))
    })
  }
  // The small, black transverse vent and its recessed parallel vanes.
  patch(
    body,
    'Air extractor',
    f.seal,
    22,
    64,
    (u, v) => hood(mix(-2.113, -1.963, u), mix(-0.397, 0.397, v)).add(V(0, 0.002, 0)),
    true,
  )
  for (let i = 0; i < 6; i++) {
    const x = -2.106 + i * 0.026
    patch(
      body,
      'Air extractor blade',
      shade,
      1,
      52,
      (u, v) => hood(x + 0.009 * u, mix(-0.398, 0.398, v)).add(V(0, 0.004 + 0.005 * u, 0)),
      true,
    )
  }
  const badge = mat(0xffffff, 0.25, 0.22)
  badge.name = 'Maranello badge'
  badge.map = tex(480, 720, (c) => {
    c.scale(3, 3)
    c.fillStyle = '#17100a'
    c.fillRect(0, 0, 160, 240)
    c.fillStyle = '#ffcb00'
    c.fillRect(6, 6, 148, 229)
    ;['#008b4a', '#ffffff', '#d51a21'].forEach((color, i) => {
      c.fillStyle = color
      c.fillRect(6, 6 + i * 7, 148, 7)
    })
    c.fillStyle = '#080905'
    c.font = 'bold 38px serif'
    c.fillText('Ferrari', 12, 224, 136)
    c.fillRect(13, 196, 127, 2)
    c.translate(22, 34)
    c.scale(0.785, 0.79)
    drawHorse(c)
  })
  const enamel = (u: number, v: number) => {
    const z = (u - 0.5) * 0.048,
      a = (Math.abs(z) * 0.57) / 0.742
    const p = rim(a)
    p.z = z
    const t = mix(0.385, 0.878, v)
    return p
      .lerp(hood(nose, z), t)
      .add(V(-0.026 * Math.sin(PI * t) - 0.0016, 0.009 * Math.sin(PI * t) + 0.0016, 0))
  }
  patch(body, 'Enamel', badge, 12, 16, enamel)
  for (const edge of [0, 1]) {
    sweep(body, 'Badge edge', f.chrome, 0.00088, (t) => enamel(edge, t), 18)
    sweep(body, 'Badge edge', f.chrome, 0.00088, (t) => enamel(t, edge), 12)
  }
  let beam = true,
    angle = 0
  function shine() {
    const on = beam && angle > 0.85
    lit.emissive.setHex(on ? 0xfff2cd : 0)
    lit.emissiveIntensity = on ? 2.3 : 1
    glows.forEach((sprite) => (sprite.visible = on))
  }
  return {
    popUp: (t: number) => {
      angle = t
      hinges.forEach((h) => (h.rotation.z = -travel * t))
      shine()
    },
    power: (on: boolean) => {
      beam = on
      shine()
    },
  }
}

function drawHorse(c: CanvasRenderingContext2D) {
  const silhouette = new Path2D(`
    M36 19 L33 7 43 14 47 5 49 15 Q64 17 71 13
    L64 20 80 22 70 25 Q72 30 82 34 L75 35 85 46 78 44
    Q79 58 88 69 Q95 79 100 97 Q116 104 120 122
    C137 115 111 84 125 60 Q124 75 130 79 Q133 68 138 61
    Q133 75 141 92 L144 85 Q152 113 122 130
    C130 148 108 151 112 160 L124 167 Q132 170 127 178
    L121 184 117 194 108 192 111 185 117 182 120 174
    L99 166 Q98 161 101 156 L91 149 82 155 89 169 78 172
    Q64 169 54 174 L48 183 38 182 43 173 49 173 59 165
    L78 163 66 151 76 138 Q74 127 79 118
    Q71 106 60 100 L51 94 39 114 Q36 117 31 113 L19 94
    L12 99 5 96 11 85 24 86 36 102 43 86 Q40 82 41 78
    L26 81 15 66 8 70 2 67 6 58 18 57 31 70
    L47 64 Q53 52 49 42 L36 47 29 46 19 54 11 53 7 45
    L16 39 22 30 31 24 27 24 31 20 25 19 Z`)
  c.fillStyle = '#17140d'
  c.fill(silhouette)
  c.fillStyle = '#ffdb36'
  c.fill(
    new Path2D(`
    M26 32 L37 27 34 31Z M10 47 L16 45 13 49Z
    M41 39 Q61 24 61 57 Q57 34 41 39Z
    M54 74 Q74 57 65 90 Q68 65 54 74Z
    M76 105 Q89 113 87 124 L81 115 Z M87 125 Q101 107 113 130 Q103 116 87 125 Z
    M105 141 L98 157 101 143 Z`),
  )
}
