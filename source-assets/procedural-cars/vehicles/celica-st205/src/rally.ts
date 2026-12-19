import * as T from 'three'
import { add, mat, mix, patch, oval, PI, sweep, tex, V, type Finish } from './geometry'
import { windshield, roof } from './canopy'
import { hoodPoint } from './front'
import { wingPoint } from './tail'

const RED = '#ef1023',
  GREEN = '#008846',
  INK = '#111a28'
type Pen = CanvasRenderingContext2D

function ink(name: string, w: number, h: number, draw: (c: Pen) => void) {
  const m = mat(0xffffff, 0.123, 0.308)
  m.name = name
  m.map = tex(w, h, draw)
  m.alphaTest = 0.39
  m.polygonOffset = true
  m.polygonOffsetUnits = -2
  m.polygonOffsetFactor = -1
  return m
}
function castrol(c: Pen, x: number, y: number, width: number) {
  c.save()
  c.translate(x, y)
  c.scale(width / 1000, width / 1000)
  c.fillStyle = '#fff'
  c.beginPath()
  c.roundRect(-494, -111, 988, 222, 100)
  c.fill()
  for (const [color, offset] of [
    [RED, 0],
    ['#fff', 13],
    [GREEN, 26],
  ] as const) {
    c.beginPath()
    c.ellipse(-365, 0, 115 - offset, 103 - offset, -0.58, 0, PI * 2)
    c.fillStyle = color
    c.fill()
  }
  c.beginPath()
  c.moveTo(-476, 63)
  c.lineTo(-286, -82)
  c.lineTo(-264, -54)
  c.lineTo(-445, 84)
  c.fillStyle = '#fff'
  c.fill()
  c.font = 'italic 900 207px Arial'
  c.fillStyle = RED
  c.textAlign = 'left'
  c.fillText('Castrol', -277, 72, 715)
  c.restore()
}
function sideArt(s: number) {
  return ink(s === 1 ? 'Rally • left graphics' : 'Rally • right graphics', 3584, 896, (c) => {
    c.scale(0.875, 0.875)
    // Red and green ribbons are laid out in vehicle space. Only lettering
    // reverses with the side, so both door numbers read upright.
    const path = (col: string, cmd: string) => {
      c.fillStyle = col
      c.fill(new Path2D(cmd))
    }
    path(
      GREEN,
      'M284 164 Q688 305 823 443 Q1090 732 1554 694 C2090 672 2234 326 2683 243 Q2988 173 3200 286 C2860 192 2621 429 2412 695 Q2250 868 1711 920 L1212 920 Q667 785 284 164Z',
    )
    path(
      RED,
      'M240 95 C742 189 882 435 1064 548 Q1223 653 1554 655 Q1194 717 942 545 Q626 275 240 201Z',
    )
    path(
      '#fff',
      'M1204 762 Q1799 933 2304 504 Q2635 213 2839 235 Q2622 281 2456 480 C2240 747 1780 978 1204 762Z',
    )
    path(RED, 'M1711 880 Q2205 899 2488 529 Q2838 40 3360 338 C2825 150 2794 568 2570 922 L1403 938Z')
    path(GREEN, 'M3195 451 Q3434 221 3704 108 Q3858 63 4000 59 L4000 172 Q3668 179 3459 527Z')
    path(RED, 'M3376 463 Q3694 165 4040 214 L4040 333 Q3768 282 3462 599Z')
    const label = (x: number, y: number, fn: () => void) => {
      c.save()
      c.translate(x, y)
      c.scale(s, 1)
      fn()
      c.restore()
    }
    label(1675, 505, () => {
      c.fillStyle = '#fff'
      c.fillRect(-242, -252, 484, 504)
      c.fillStyle = INK
      c.fillRect(-235, -245, 470, 490)
      c.fillStyle = '#fff'
      c.fillRect(-230, -178, 460, 414)
      c.textAlign = 'center'
      c.font = '900 italic 44px Arial'
      c.fillText('RALLY  MONTE-CARLO', 0, -197, 435)
      c.fillStyle = '#111216'
      c.font = '900 494px Arial'
      c.fillText('1', -5, 202)
    })
    label(2508, 306, () => {
      c.rotate(-0.168 * s)
      castrol(c, 0, 0, 730)
    })
    label(2610, 697, () => {
      c.fillStyle = '#fff'
      c.fillRect(-172, -61, 344, 120)
      c.fillStyle = RED
      c.font = 'italic 900 74px Arial'
      c.textAlign = 'center'
      c.fillText('DENSO', 0, 3, 329)
      c.fillStyle = INK
      c.font = 'bold 32px Arial'
      c.fillText('TOYOTA TEAM EUROPE', 0, 44, 325)
    })
    label(1133, 496, () => {
      c.fillStyle = '#121a27'
      c.fillRect(-61, -53, 122, 107)
      c.textAlign = 'center'
      c.fillStyle = '#ffdb09'
      c.font = 'bold italic 48px Arial'
      c.fillText('OMP', 0, -5, 113)
      c.font = '900 29px Arial'
      c.fillStyle = 'white'
      c.fillText('RECARO', 0, 33, 115)
    })
    label(1151, 359, () => {
      c.fillStyle = '#ffdf20'
      c.fillRect(-81, -29, 162, 58)
      c.fillStyle = '#02235e'
      c.textAlign = 'center'
      c.font = 'italic 900 34px Arial'
      c.fillText('BILSTEIN', 0, 12, 150)
    })
    label(1984, 838, () => {
      c.fillStyle = '#092f79'
      c.fillRect(-388, -28, 776, 56)
      c.fillStyle = '#fff'
      c.font = '900 italic 49px Arial'
      c.textAlign = 'center'
      c.fillText('M I C H E L I N', 0, 18, 623)
    })
  })
}

export function installRallyKit(car: T.Group, f: Finish, hatch: T.Group) {
  const race: T.Object3D[] = []
  const track = (o: T.Object3D) => {
    o.userData.dynamic = true
    race.push(o)
    return o
  }
  const graphics = [sideArt(-1), sideArt(1)]
  const flanks: T.Mesh[] = []
  car.traverse((o) => {
    if (
      o instanceof T.Mesh &&
      [
        'ST205 flank',
        'Sill',
        'Side moulding',
        'Door moulding',
        'C pillar',
        'Fuel filler lid',
      ].includes(o.name)
    )
      flanks.push(o)
  })
  for (const part of flanks) {
    const g = part.geometry.clone() as T.BufferGeometry
    const p = g.getAttribute('position'),
      uv = g.getAttribute('uv')
    const idx = Number(p.getZ(0) > 0)
    for (let j = 0; j < p.count; j++) {
      uv.setXY(j, 0.5 + p.getX(j) / 4, p.getY(j))
    }
    const decal = new T.Mesh(g, graphics[idx])
    decal.name = 'ST205 side livery'
    // glTF has no raster depth bias. Give the vinyl a physical offset for external viewers.
    decal.position.z = (idx ? 1 : -1) * 0.00088
    part.parent!.add(track(decal))
  }
  const hood = car.getObjectByName('Hood panel')!
  const emblem = ink('Rally • hood', 1024, 1024, (c) => {
    c.fillStyle = GREEN
    c.fill(
      new Path2D('M0 0H274Q528 484 0 804Q370 449 0 0 M1024 0H750Q496 484 1024 804Q654 449 1024 0'),
    )
    c.fillStyle = RED
    c.fill(
      new Path2D(
        'M0 57Q338 441 0 698V505Q116 370 0 185 M1024 57Q686 441 1024 698V505Q908 370 1024 185',
      ),
    )
    c.save()
    c.translate(512, 520)
    c.rotate(-0.185)
    castrol(c, 0, 0, 810)
    c.restore()
    c.fillStyle = RED
    c.font = '900 99px Arial'
    c.textAlign = 'center'
    c.fillText('TOYOTA', 512, 823)
    c.fillStyle = INK
    c.font = 'italic bold 40px Arial'
    c.fillText('T E A M   E U R O P E', 512, 890)
  })
  track(
    patch(hood, 'Hood paint', emblem, 88, 76, (u, v) =>
      hoodPoint(mix(-1.64, -0.936, v), mix(-0.569, 0.569, u)).add(V(0, 0.0022, 0)),
    ),
  )
  const visor = ink('Rally • windshield', 2048, 164, (c) => {
    c.fillStyle = RED
    c.fillRect(0, 0, 2048, 164)
    c.fillStyle = '#fff'
    c.fillRect(0, 151, 2048, 13)
    c.font = 'italic 900 143px Arial'
    c.textAlign = 'center'
    c.fillText('TOYOTA TEAM EUROPE', 1024, 122)
  })
  track(
    patch(car, 'Sunstrip', visor, 48, 10, (u, v) =>
      windshield(0.934 * (u * 2 - 1), mix(0.782, 0.951, v)).add(V(-0.002, 0.002, 0)),
    ),
  )
  const top = ink('Rally • roof number', 1024, 780, (c) => {
    c.fillStyle = GREEN
    c.fill(new Path2D('M0 0H345L0 576Z M1024 780H675L1024 205Z'))
    c.fillStyle = RED
    c.fill(new Path2D('M0 639L365 0H472L0 770Z M1024 153L660 780H555L1024 17Z'))
    c.fillStyle = '#141416'
    c.font = '900 665px Arial'
    c.textAlign = 'center'
    c.fillText('1', 506, 613)
  })
  track(
    patch(car, 'Roof artwork', top, 54, 54, (u, v) =>
      roof(mix(-0.068, 0.734, v), 0.917 * (2 * u - 1)).add(V(0, 0.002, 0)),
    ),
  )
  const wing = hatch.getObjectByName('GT_FOUR_Wing')!
  const letters = ink('Rally • rear wing', 1536, 200, (c) => {
    c.fillStyle = RED
    c.font = 'italic 900 197px Arial'
    c.textAlign = 'center'
    c.fillText('T O Y O T A', 768, 172, 1496)
  })
  track(
    patch(wing, 'Wing decal', letters, 46, 14, (u, v) =>
      wingPoint(mix(0.885, 0.126, v), mix(0.8, -0.8, u)).add(V(0, 0.002, 0)),
    ),
  )
  const kit = new T.Group()
  kit.name = 'Rally_equipment'
  car.add(track(kit))
  const flap = mat(0xc90b17, 0.04, 0.62)
  flap.name = 'Red mudflaps'
  for (const x of [-1.2675, 1.2675]) {
    for (const s of [1, -1]) {
      const z = s * (x < 0 ? 0.765 : 0.755)
      patch(kit, 'Mudflap', flap, 7, 13, (u, v) =>
        V(x + 0.343 + 0.033 * (1 - v) ** 3, 0.057 + 0.215 * v + 0.008 * u, z + 0.232 * (u - 0.5)),
      )
      for (const j of [-1, 0, 1])
        oval(
          kit,
          'Flap retainer',
          f.chrome,
          V(x + 0.347, 0.248, z + j * 0.075),
          0.006,
          0.005,
          0.005,
          10,
        )
    }
  }
  for (const s of [1, -1]) {
    const p = roof(0.612, s * 0.396)
    add(
      kit,
      'Aerial socket',
      new T.CylinderGeometry(0.01, 0.021, 0.036, 14),
      f.dark,
      p.x,
      p.y + 0.013,
      p.z,
    )
    sweep(
      kit,
      'Radio whip',
      f.dark,
      0.0028,
      (t) => p.clone().add(V(0.151 * t * t, 0.031 + t * (s === 1 ? 0.34 : 0.227), 0)),
      24,
    )
  }
  const latch = mat(0xc8c8c4, 0.86, 0.26)
  for (const s of [-1, 1]) {
    const p = hoodPoint(-1.801, s * 0.415).add(V(0, 0.006, 0))
    track(
      add(
        hood,
        'Quarter turn latch',
        new T.CylinderGeometry(0.031, 0.03, 0.005, 24),
        latch,
        p.x,
        p.y,
        p.z,
      ),
    ).rotation.z = 0.281
    track(
      sweep(hood, 'Retaining loop', f.dark, 0.0021, (t) =>
        p
          .clone()
          .add(
            V(
              0.018 * Math.cos(t * PI * 2),
              0.006 + 0.005 * Math.cos(t * PI * 2),
              0.009 * Math.sin(t * PI * 2),
            ),
          ),
      ),
    )
  }
  function setLivery(on: boolean) {
    for (const obj of race) obj.visible = on
  }
  setLivery(false)
  return setLivery
}
