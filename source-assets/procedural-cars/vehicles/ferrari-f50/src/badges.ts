import { mat, tex } from './geometry'
export function badge() {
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
  return badge
}
export function shield() {
  const m = mat(0xffffff, 0.31, 0.26)
  m.name = 'Scuderia Ferrari'
  m.alphaTest = 0.35
  m.map = tex(384, 480, (c) => {
    c.scale(2, 2)
    const shape = new Path2D(
      'M5 19 Q45 15 95 4 Q143 15 186 19 L175 120 Q172 189 95 236 Q20 189 16 120 Z',
    )
    c.fillStyle = '#fdd013'
    c.fill(shape)
    c.clip(shape)
    ;['#008453', '#ffffff', '#db1023'].forEach((color, i) => {
      c.strokeStyle = color
      c.lineWidth = 6
      c.beginPath()
      c.moveTo(0, 21 + i * 6)
      c.lineTo(95, 7 + i * 6)
      c.lineTo(192, 21 + i * 6)
      c.stroke()
    })
    c.strokeStyle = '#130f13'
    c.lineWidth = 9
    c.stroke(shape)
    c.fillStyle = '#161216'
    c.font = 'italic bold 34px serif'
    c.fillText('S     F', 49, 190)
    c.translate(37, 36)
    c.scale(0.817, 0.741)
    drawHorse(c)
  })
  return m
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
