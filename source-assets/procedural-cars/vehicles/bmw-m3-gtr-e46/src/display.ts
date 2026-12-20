import * as T from 'three'
import { mat, PI, tex, add, V, patch } from './geometry'

type Canvas = CanvasRenderingContext2D

function text(
  c: Canvas,
  caption: string,
  x: number,
  y: number,
  h: number,
  col = '#efeff2',
  max = 1000,
) {
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = 'bold ' + h + 'px Arial,sans-serif'
  c.fillStyle = col
  c.fillText(caption, x, y, max)
}
function disc(c: Canvas, x: number, y: number, r: number, col: string) {
  c.fillStyle = col
  c.beginPath()
  c.arc(x, y, r, 0, PI * 2)
  c.fill()
}
function motor(c: Canvas, x: number, y: number, k: number) {
  c.save()
  c.translate(x, y)
  c.scale(k, k)
  c.transform(1, 0, -0.35, 1, 0, 0)
  for (const [i, col] of ['#48a7eb', '#24439c', '#ef313b'].entries()) {
    c.fillStyle = col
    c.fillRect(-65 + i * 19, -24, 17, 48)
  }
  text(c, 'M', 23, 3, 73, 'white', 65)
  c.restore()
}
function printed(name: string, w: number, h: number, draw: (c: Canvas) => void, light = 0) {
  const m = mat(0xffffff, 0.02, 0.52)
  m.name = name
  m.map = tex(w, h, draw)
  if (light) {
    m.emissiveMap = m.map
    m.emissive.setScalar(light)
  }
  return m
}
export function roundel() {
  return printed('Wheel roundel', 256, 256, (c) => {
    disc(c, 128, 128, 128, '#bfc5cc')
    disc(c, 128, 128, 123, '#08090b')
    disc(c, 128, 128, 84, '#eff2f4')
    for (let i = 0; i < 2; i++) {
      c.beginPath()
      c.moveTo(128, 128)
      c.arc(128, 128, 80, i * PI, i * PI + PI / 2)
      c.closePath()
      c.fillStyle = '#168ee6'
      c.fill()
    }
    for (const [i, s] of [...'BMW'].entries()) {
      c.save()
      c.translate(128, 128)
      c.rotate((i - 1) * 0.82)
      text(c, s, 0, -104, 34)
      c.restore()
    }
  })
}
export function headrest() {
  const m = printed('Recaro stitched emblem', 512, 176, (c) =>
    text(c, 'RECARO', 256, 90, 120, '#dcdde1', 488),
  )
  m.alphaTest = 0.35
  return m
}
export function shift() {
  return printed('Six speed insert', 256, 256, (c) => {
    c.fillStyle = '#121319'
    c.fillRect(0, 0, 256, 256)
    text(c, 'R   1   3   5', 115, 67, 32)
    text(c, '2   4   6', 141, 162, 32)
    c.fillStyle = 'white'
    for (let i = 0; i < 4; i++) c.fillRect(43 + i * 49, 84, 4, i ? 58 : 30)
    c.fillRect(43, 111, 151, 4)
    motor(c, 128, 211, 0.65)
  })
}
export function radio(race: boolean) {
  return printed(
    'E46 • controls',
    512,
    192,
    (c) => {
      c.fillStyle = '#0c0c0e'
      c.fillRect(0, 0, 512, 192)
      if (race) {
        text(c, 'BMW Motorsport', 261, 49, 42)
        text(c, 'P60    /    V8    /    E46', 246, 129, 24, '#f59340')
      } else {
        text(c, 'BMW BUSINESS CD', 244, 26, 23, '#bfc0bb')
        c.fillStyle = '#33160b'
        c.fillRect(12, 57, 488, 63)
        text(c, 'FM    101.3    ST      RDS', 256, 89, 33, '#ff7a23')
        text(c, 'AM    FM      1      2      3      4      5      6    TP', 256, 159, 21)
      }
    },
    0.15,
  )
}

export function digital(g: T.Group) {
  const m = printed(
    'Motorsport • digital telemetry',
    1024,
    384,
    (c) => {
      c.fillStyle = '#131717'
      c.fillRect(0, 0, 1024, 384)
      const amber = '#ffb452'
      for (let i = 0; i < 40; i++) {
        c.fillStyle = i < 5 ? '#9edb62' : i < 32 ? '#283c3d' : i < 36 ? '#9b6b35' : '#be392c'
        c.fillRect(18 + i * 24.9, 57, 20, 41)
      }
      for (let i = 0; i < 9; i++) text(c, '' + i, 27 + i * 121, 32, 27)
      text(c, 'N', 499, 235, 243, amber)
      text(c, '0', 175, 184, 115)
      text(c, 'km/h', 175, 280, 42, amber)
      text(c, '900', 836, 188, 99)
      text(c, 'RPM', 836, 280, 42, amber)
      text(
        c,
        'OIL   3.7       WATER   86°C       FUEL    42 L       BAT    13.8 V',
        512,
        355,
        26,
        '#b5bbbd',
      )
    },
    0.33,
  )
  add(g, 'Motorsport LCD', new T.PlaneGeometry(0.215, 0.081), m, 0, 0.01, 0.012)
}
export function odometer(g: T.Group) {
  const m = printed(
    'Check control',
    512,
    96,
    (c) => {
      c.fillStyle = '#230e06'
      c.fillRect(0, 0, 512, 96)
      text(c, '000346  km      +21.5°C', 255, 49, 38, '#ff7f24')
    },
    0.37,
  )
  add(g, 'Odometer', new T.PlaneGeometry(0.088, 0.016), m, 0, -0.049, 0.009)
}

export function meter(
  g: T.Group,
  x: number,
  y: number,
  r: number,
  kind: 'fuel' | 'speed' | 'rpm' | 'temperature',
  value: number,
  rim: T.Material,
  dark: T.Material,
) {
  const big = r > 0.04,
    rpm = kind === 'rpm',
    n = rpm ? 9 : big ? 15 : 4
  const angle = (u: number) => (u - 0.5) * (big ? 4.47 : 2.65)
  const m = printed(
    'Dial • ' + kind,
    512,
    512,
    (c) => {
      const grad = c.createLinearGradient(0, 0, 0, 512)
      grad.addColorStop(0, '#4e535b')
      grad.addColorStop(0.8, '#282b30')
      grad.addColorStop(1, '#1b1d20')
      c.fillStyle = grad
      c.fillRect(0, 0, 512, 512)
      c.translate(256, big ? 256 : 302)
      for (let i = 0; i <= n * 4; i++) {
        const a = angle(i / (n * 4)),
          major = i % 4 === 0
        const d = big ? 230 : 251
        c.save()
        c.rotate(a)
        c.fillStyle = rpm && i >= 32 ? '#f82920' : '#f9f8f5'
        c.fillRect(major ? -3 : -1.7, -d, major ? 6 : 3.4, major ? 29 : 15)
        if (rpm && i >= 26) {
          c.fillStyle = i >= 32 ? '#fa3825' : '#fa9730'
          c.fillRect(-9, -243, 18, 9)
        }
        c.restore()
        if (major) {
          const label = big
            ? String(i * (rpm ? 0.25 : 5))
            : (kind === 'fuel' ? ['0', '', '½', '', '1'] : ['C', '', '', '', 'H'])[i / 4]
          text(c, label, 172 * Math.sin(a), -172 * Math.cos(a), rpm ? 34 : big ? 25 : 46)
        }
      }
      if (rpm) motor(c, 0, -86, 0.86)
      text(
        c,
        rpm ? '1/min × 1000' : big ? 'km/h' : kind === 'fuel' ? 'FUEL' : '°C',
        0,
        big ? 77 : 67,
        big ? 21 : 42,
      )
    },
    0.16,
  )
  add(
    g,
    'Gauge socket',
    new T.CylinderGeometry(r + 0.002, r + 0.002, 0.006, 48).rotateX(PI / 2),
    dark,
    x,
    y,
    0.003,
  )
  add(g, 'Brushed gauge ring', new T.TorusGeometry(r + 0.0005, 0.0015, 8, 56), rim, x, y, 0.006)
  add(g, kind + ' gauge', new T.CircleGeometry(r, 64), m, x, y, 0.0062)
  const needle = mat(0xff3615, 0.01, 0.51)
  needle.emissive.setHex(0x9b0d01)
  const a = angle(value),
    h = y - (big ? 0 : r * 0.18)
  patch(g, 'Needle • ' + kind, needle, 1, 1, (u, v) =>
    V((u - 0.5) * (0.003 - v * 0.002), r * (v - 0.064), 0),
  ).rotation.z = -a
  const obj = g.children[g.children.length - 1]
  obj.position.set(x, h, 0.0082)
  add(
    g,
    'Spindle',
    new T.CylinderGeometry(0.005, 0.005, 0.005, 24).rotateX(PI / 2),
    dark,
    x,
    h,
    0.009,
  )
}
