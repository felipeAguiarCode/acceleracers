import * as T from 'three'
import { type Finish, patch, tex } from './geometry'
import { createArt } from './art'

type Piece = 'deck' | 'left' | 'right'
type Ctx = CanvasRenderingContext2D
type Surface = (u: number, v: number) => T.Vector3
type Motif = keyof ReturnType<typeof createArt>
const WHITE = '#fffdf4'
export const schemes = [
  { label: 'Salzburg 23', swatch: '#e31719', ink: WHITE },
  { label: 'Azul e laranja', swatch: '#75c8ea', ink: '#ff650a' },
  { label: 'Verde e ouro', swatch: '#065140', ink: '#ffcc31' },
  { label: 'Prata e azul', swatch: '#b1b6bd', ink: '#143ca9' },
  { label: 'Amarelo e preto', swatch: '#ffbc07', ink: '#16181f' },
  { label: 'Preto e branco', swatch: '#16181f', ink: WHITE },
]
export function createLivery(f: Finish) {
  const art = createArt()
  const paint = f.paint
  const line = paint.clone()
  line.name = 'Coach line'
  const maps: { paint: T.MeshPhysicalMaterial; draw: () => void }[] = []
  let base = schemes[0].swatch,
    ink = schemes[0].ink,
    graphics = true
  function logo(c: Ctx, key: Motif, x: number, y: number, w: number, h: number, r = 0, flip = 1) {
    c.save()
    c.translate(x, y)
    c.rotate(r)
    c.scale(flip, 1)
    c.drawImage(art[key].map!.image, -w / 2, -h / 2, w, h)
    c.restore()
  }
  function top(c: Ctx) {
    c.save()
    for (const s of [1, -1]) {
      c.save()
      c.scale(1, s)
      c.fillStyle = ink
      const stripe = new Path2D(
        'M -2.113 .663 Q -2.104 .5 -1.846 .494 Q -1.412 .429 -.663 .596 C -.152 .712 .31 .643 .786 .65 Q 1.533 .656 2.065 .546 L 2.067 .553 C 1.44 .692 .37 .653 -.212 .705 Q -.944 .593 -1.447 .63 Q -1.567 .654 -1.443 .704 Q -.778 .775 -.461 .75 Q .318 .766 1.938 .835 L 2.073 .838 L 2.073 .846 Q .348 .843 -.377 .817 Q -.641 .822 -.724 .976 L -2.086 .957 Z',
      )
      c.fill(stripe)
      c.fillStyle = base
      c.fill(
        new Path2D(
          'M -1.574 .678 C -1.59 .614 -.967 .614 -.597 .711 Q -.254 .792 -1.493 .743 Q -1.565 .731 -1.574 .678 Z',
        ),
      )
      c.fill(
        new Path2D('M -1.711 .895 C -1.732 .785 -1.098 .78 -.83 .852 L -.677 1.032 L -1.736 1.04 Z'),
      )
      c.restore()
      logo(c, 'shell', 2.018, 0.662 * s, 0.328, 0.077, -Math.PI / 2)
    }
    // Continue the white field across each shoulder as the door curves inwards.
    for (const side of [-1, 1]) {
      c.save()
      c.scale(1, side)
      c.beginPath()
      c.rect(-0.71, 0.682, 0.779, 0.3)
      c.clip()
      c.beginPath()
      c.ellipse(-0.307, 1.019, 0.314, 0.199, 0, 0, 2 * Math.PI)
      c.fillStyle = WHITE
      c.fill()
      c.restore()
    }
    c.save()
    c.beginPath()
    c.rect(-1.84, -0.277, 0.479, 0.554)
    c.clip()
    logo(c, 'number', -1.612, 0, 0.486, 0.51, Math.PI / 2)
    c.restore()
    logo(c, 'porsche', -2.09, 0, 0.526, 0.044, Math.PI / 2)
    logo(c, 'crest', -2.016, 0, 0.044, 0.047, Math.PI / 2)
    logo(c, 'shell', -1.956, 0, 0.263, 0.068, Math.PI / 2)
    logo(c, 'number', 1.693, 0.594, 0.522, 0.529, -Math.PI / 2)
    c.restore()
  }
  function side(c: Ctx, s: number) {
    c.save()
    c.scale(1, -1)
    c.fillStyle = ink
    c.fill(
      new Path2D(
        'M -2.212 .209 Q -1.91 .253 -1.76 .342 C -1.635 .416 -1.456 .411 -1.462 .414 L -1.46 .458 Q -1.678 .469 -1.981 .343 Q -1.937 .64 -1.642 .992 L -2.24 .99 Z',
      ),
    )
    c.fill(new Path2D('M -2.15 .228 L -1.139 .225 L -1.139 .269 L -1.873 .272 Z'))
    c.fill(
      new Path2D(
        'M -1.452 .624 C -1.225 .672 -.964 .637 -.769 .573 Q -.573 .516 .074 .555 C .389 .571 1.447 .737 2.167 .782 L 2.171 .801 C 1.339 .774 .494 .618 .074 .597 Q -.4 .546 -.785 .602 L -1.454 .715 Z',
      ),
    )
    c.fill(
      new Path2D('M -1.164 .435 Q -.59 .424 .079 .459 Q .535 .485 .76 .521 Q .214 .536 -.756 .474 Z'),
    )
    c.fillRect(-0.849, 0.241, 0.419, 0.056)
    c.fillRect(0.379, 0.241, 0.461, 0.056)
    c.restore()
    logo(c, 'porsche', -0.023, -0.269, 0.787, 0.06, 0, s)
    c.save()
    c.beginPath()
    c.rect(-0.75, -0.617, 0.789, 0.311)
    c.clip()
    logo(c, 'number', -0.307, -0.443, 0.628, 0.391, 0, s)
    c.restore()
    if (s > 0) logo(c, 'lemans', 0.386, -0.369, 0.508, 0.147, 0, s)
    else logo(c, 'borg', 0.451, -0.359, 0.277, 0.053, 0, s)
    logo(c, 'shell', -1.741, -0.301, 0.356, 0.097, 0, s)
    logo(c, 'bosch', 1.69, -0.688, 0.236, 0.074, -0.068, s)
  }
  function material(piece: Piece) {
    const p = paint.clone()
    p.name = 'Salzburg • ' + piece
    p.color.setHex(0xffffff)
    const map = tex(4096, piece === 'deck' ? 2048 : 1024, () => {})
    const ctx = map.image.getContext('2d')!
    const draw = () => {
      ctx.save()
      ctx.fillStyle = base
      ctx.fillRect(0, 0, map.image.width, map.image.height)
      ctx.translate(2048, map.image.height)
      ctx.scale(4096 / 4.4, 4096 / 4.4)
      if (piece === 'deck') {
        ctx.translate(0, -1.1)
        if (graphics) top(ctx)
      } else if (graphics) side(ctx, piece === 'left' ? 1 : -1)
      ctx.restore()
      map.needsUpdate = true
    }
    p.map = map
    maps.push({ paint: p, draw })
    return p
  }
  const layers = { deck: material('deck'), left: material('left'), right: material('right') }
  const apply = (id: number, marked: boolean) => {
    const colors = schemes[id]
    base = colors.swatch
    ink = colors.ink
    graphics = marked
    paint.color.set(base)
    line.color.set(graphics ? ink : base)
    line.metalness = paint.metalness = id === 3 ? 0.56 : 0.204
    for (const layer of maps) {
      layer.paint.metalness = paint.metalness
      layer.draw()
    }
  }
  function panel(g: T.Group, name: string, s: number, n: number, m: number, fn: Surface, flip = false) {
    const surface = patch(
      g,
      name,
      s === 0 ? layers.deck : s > 0 ? layers.left : layers.right,
      n,
      m,
      fn,
      flip,
    )
    const position = surface.geometry.getAttribute('position')
    const uv = surface.geometry.getAttribute('uv')
    for (let i = 0; i < position.count; i++) {
      uv.setXY(
        i,
        0.5 + position.getX(i) / 4.4,
        s === 0 ? 0.5 - position.getZ(i) / 2.2 : position.getY(i) / 1.1,
      )
    }
    return surface
  }
  apply(0, true)
  return { apply, panel, art, line }
}
export type Livery = ReturnType<typeof createLivery>
