import * as T from 'three'
import { mat, trimTexture, gridTexture } from './geometry'

// Padrão visual da garagem. Todo carro usa estes materiais, com os mesmos
// parâmetros PBR do Zonda F, para que a pintura, os metais, os vidros e as
// borrachas tenham o mesmo acabamento em qualquer modelo.

export const STANDARD_PAINTS = [
  { label: 'Prata titânio', finish: 0xb3bac5, swatch: '#c7d0da' },
  { label: 'Vermelho Ímola', finish: 0xc30a16, swatch: '#e61a20' },
  { label: 'Amarelo Modena', finish: 0xffb809, swatch: '#ffc221' },
  { label: 'Azul meia-noite', finish: 0x124699, swatch: '#226cce' },
  { label: 'Grafite', finish: 0x232733, swatch: '#353945' },
]

function lacquer(color: number) {
  return new T.MeshPhysicalMaterial({
    color,
    metalness: 0.715,
    roughness: 0.242,
    clearcoat: 0.77,
    clearcoatRoughness: 0.16,
    side: T.DoubleSide,
  })
}

export function createFinish() {
  const paint = lacquer(STANDARD_PAINTS[0].finish)
  const carbon = mat(0xcacaca, 0.46, 0.34)
  carbon.map = trimTexture()
  const dark = mat(0x0b0e13, 0.23, 0.45)
  const seal = mat(0x030408, 0.02, 0.71)
  const chrome = mat(0xc1c4c9, 0.94, 0.18)
  const glass = new T.MeshPhysicalMaterial({
    color: 0x091625,
    metalness: 0.29,
    roughness: 0.15,
    clearcoat: 0.58,
    clearcoatRoughness: 0.14,
    transparent: true,
    opacity: 0.825,
    side: T.FrontSide,
    depthWrite: false,
  })
  const grille = mat(0xffffff, 0.1, 0.45)
  grille.map = gridTexture()
  grille.map.repeat.set(7, 2)
  for (const [name, m] of Object.entries({ paint, carbon, dark, seal, chrome, glass, grille }))
    m.name = name
  return { paint, carbon, dark, seal, chrome, glass, grille }
}
export type Finish = ReturnType<typeof createFinish>

// Segunda cor fixa para carros bicolores: mesma laca da pintura, sempre preta.
export function createLowerPaint() {
  const lower = lacquer(0x0b0c10)
  lower.name = 'paint_lower'
  return lower
}

function wheelMaterial(name: string, color: number, metalness: number, roughness: number) {
  const m = new T.MeshStandardMaterial({ color, metalness, roughness })
  m.name = name
  return m
}

// Acabamento das rodas. Só as cores e os nomes podem mudar de um carro para outro.
export function createWheelFinish(
  options: {
    colors?: Partial<Record<WheelPart, number>>
    names?: Partial<Record<WheelPart, string>>
  } = {},
) {
  const make = (part: WheelPart, name: string, color: number, metalness: number, roughness: number) =>
    wheelMaterial(options.names?.[part] ?? name, options.colors?.[part] ?? color, metalness, roughness)
  return {
    rims: make('rims', 'Lega • forgiato', 0xeee9dc, 0.8, 0.225),
    calipers: make('calipers', 'Pinze • rosso', 0xe2120d, 0.21, 0.265),
    tire: make('tire', 'Pneumatico', 0x17181c, 0.03, 0.63),
    molded: make('molded', 'Rilievi', 0x24262a, 0.01, 0.52),
    dark: make('dark', 'Incavi', 0x060709, 0.06, 0.81),
    hub: make('hub', 'Mozzo', 0x38383b, 0.62, 0.38),
    rotor: make('rotor', 'Disco • carboceramica', 0x777472, 0.5, 0.43),
    silver: make('silver', 'Finitura lucida', 0xe6e8e9, 0.85, 0.175),
    lettering: make('lettering', 'Firma', 0xffeed7, 0.25, 0.44),
  }
}
export type WheelPart =
  | 'rims'
  | 'calipers'
  | 'tire'
  | 'molded'
  | 'dark'
  | 'hub'
  | 'rotor'
  | 'silver'
  | 'lettering'
export type WheelFinish = ReturnType<typeof createWheelFinish>
