import * as T from 'three'
import { mat, trimTexture, gridTexture } from '../../../shared/geometry'

// Funções de superfície comuns da garagem.
export * from '../../../shared/geometry'

// Acabamento próprio deste carro (fora do padrão Zonda de shared/finish.ts, mantido como veio).
export function createFinish() {
  const paint = new T.MeshPhysicalMaterial({
    color: 0xdf0710,
    metalness: 0.31,
    roughness: 0.267,
    clearcoat: 0.485,
    clearcoatRoughness: 0.175,
    side: T.DoubleSide,
  })
  const carbon = mat(0xcacaca, 0.46, 0.34)
  carbon.map = trimTexture()
  const dark = mat(0x0b0e13, 0.23, 0.45)
  const seal = mat(0x030408, 0.02, 0.71)
  const chrome = mat(0xc1c4c9, 0.94, 0.18)
  const glass = new T.MeshPhysicalMaterial({
    color: 0x050b14,
    metalness: 0.29,
    roughness: 0.15,
    clearcoat: 0.4,
    clearcoatRoughness: 0.14,
    transparent: true,
    opacity: 0.814,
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
