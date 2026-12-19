import type * as T from 'three'

// O que cada carro entrega ao visualizador.
export interface BuiltCar {
  car: T.Group
  // Material principal; as amostras de pintura trocam a cor dele.
  paint: T.MeshStandardMaterial
  lights(on: boolean, brake: boolean): void
  // Animações próprias (faróis escamoteáveis ligados às luzes, por exemplo). Retorna true enquanto houver movimento.
  tick?(dt: number, now: number): boolean
  // Coloca o carro na pose de exportação e devolve a função que restaura o estado anterior.
  restPose?(): () => void
  // Peças articuladas acionadas por botão e tecla (portas, capô, tampa do motor, faróis).
  parts?: Part[]
  // Troca de pintura feita pelo próprio carro (ex.: esquemas de decoração do 917K); recebe o índice em paints.
  setPaint?(index: number): void
  // Botões extras que aparecem só em algumas vistas (painel, acelerador). Os botões vêm do car.json (campo controls).
  controls?: Control[]
  // Botões de ação na barra, depois do botão das luzes (car.json → tools), como a buzina do Superbird.
  actions?: Action[]
  // Chamado depois de cada troca de peça, pintura ou luzes (e ao abrir): as edições prontas do car.json
  // (campo editions) marcam ali o botão da combinação atual.
  changed?(): void
  // Nome da foto e do GLB, sem extensão (ex.: ferrari-enzo-sport). Padrão: o id do carro.
  fileName?(): string
  // Animações gravadas no GLB; root é a cópia que vai ser exportada (ex.: portas e tampa da Enzo).
  animations?(root: T.Group): T.AnimationClip[]
  // Chamado a cada troca de vista ou pose (botões, teclas, controles), com o índice em presets.
  onView?(index: number): void
}

// O que o visualizador oferece ao carro durante a montagem.
export interface ViewerContext {
  request(): void // pede um novo quadro (animações próprias do carro, como o conta-giros do Supra)
  // Para os botões próprios do carro (edições prontas, modo exposição). Só valem depois da montagem.
  note(message: string): void // aviso na parte de baixo da tela
  go(view: number, animated?: boolean): void // leva a câmera a uma pose, como os botões de câmera
  isOpen(button: string): boolean // estado pedido da peça (botão marcado)
  amount(button: string): number // posição linear da peça, 0..1
  setPart(button: string, open: boolean): void // abre ou fecha a peça sem aviso (como ao trocar de vista)
  paintIndex(): number // pintura escolhida
  lit(): boolean // luzes acesas
  selected(view: number): boolean // botão de câmera marcado
}

// Peça articulada. O botão com o id `button` vem do car.json (campo parts).
export interface Part {
  button: string
  key: string // tecla de atalho, em minúscula
  duration: number // ms para abrir ou fechar por completo; 0 = troca instantânea
  set(amount: number): void // recebe 0..1 já suavizado (ou linear, com linear: true)
  initial?: boolean // começa aberta (ex.: faróis do RX-7)
  linear?: boolean // sem suavização: set recebe a posição linear
  // Vistas que abrem a peça; sair da primeira (a do botão) fecha a peça.
  view?: number | number[]
  closeOn?: number[] // vistas que fecham a peça ao entrar
  notes?: { on: string; off: string } // aviso ao ligar ou desligar pelo botão
  // Ao abrir, a câmera recua e sobe para enquadrar a peça. Peso da peça:
  // suave(aberta) × (1 − fadeTop·topo) × (1 − clamp((zoom − zoomFrom) / zoomSpan)).
  // Com riseWith, a subida também soma peso × peso da outra peça × valor (Enzo: a tampa sobe menos com as portas abertas).
  camera?: {
    fadeTop: number
    zoomFrom: number
    zoomSpan: number
    distance: number
    rise: number
    riseLow?: number
    riseWith?: [button: string, rise: number]
    // O peso usa a maior abertura entre esta peça e as listadas (MR2: capô e porta-malas recuam a mesma câmera).
    maxWith?: string[]
  }
  // A luz dos faróis no asfalto acompanha a peça: fator = beam + (1 − beam) × posição.
  beam?: number
  engage?: boolean // false: acionar a peça não marca a página como usada (a dica continua até os 6,2 s)
  resetOnR?: boolean // R também fecha a peça
  followLights?: boolean // o botão das luzes leva a peça junto: abre ao acender e fecha ao apagar
  darkWhenClosed?: boolean // fechar a peça apaga as luzes (MR2: recolher os faróis)
  closeOnLeave?: boolean // sair da vista da peça fecha a peça, também numa pose extra sem botão (porta-malas do MR2)
  press?(): void // clique próprio do botão (no lugar de abrir ou fechar); o carro usa o contexto do visualizador
}

// Botão extra: aparece nas vistas de showOn e some ao girar a câmera ou trocar de vista.
// Com view, o clique leva a câmera a essa pose (sem animação); com states, cada clique passa ao
// próximo rótulo e chama set. Sem view, o carro cuida do clique (ex.: acelerador do Supra).
export interface Control {
  id: string // id do botão no car.json
  showOn: number[]
  key?: string // tecla que aciona o clique
  view?: number // pose (em geral extra, sem botão de câmera)
  states?: string[] // o rótulo inicial é o texto do botão no HTML
  set?(state: number): void // estado escolhido; 0 ao sair da pose view
}

// Botão de ação: o clique (ou a tecla) chama run e mostra note, se houver.
export interface Action {
  button: string // id do botão no car.json (campo tools)
  key?: string
  run(): void
  note?: string
}

export interface Pose {
  angle: number
  height: number
  zoom: number
  // Deslocamento do alvo da câmera (vistas de detalhe e arrasto com o botão direito).
  centerX?: number
  centerY?: number
  centerZ?: number
  select?: number // botão de câmera marcado nesta pose (poses extras, sem botão próprio)
}

export interface Paint {
  label: string
  finish?: number // cor da laca; sem ela, quem pinta é setPaint do carro
  swatch: string
  metalness?: number // quando definido, a amostra também ajusta o metal da laca
  iridescence?: number // idem, para a iridescência (laca MeshPhysicalMaterial)
  vars?: Record<string, string> // variáveis CSS da amostra (ex.: --lower da pintura em dois tons do Silvia)
}

// Enquadramento e imagem. Os valores padrão são os do Zonda F (4,445 m × 1,14 m).
export interface ViewTuning {
  x: number // centro do carro em X
  y: number // altura do alvo da câmera
  yTop: number // quanto o alvo sobe na vista superior
  sway: number // deslocamento lateral do alvo nas vistas de três quartos
  span: number // largura enquadrada em telas largas
  spanTall: number // largura enquadrada em telas altas
  spanMin: number // largura mínima em retrato
  zoomMax: number // aproximação máxima
  tone: 'aces' | 'neutral' // tone mapping do renderizador
  exposure: number
  // Opcionais, para vistas de detalhe muito próximas (R34):
  swayFar?: [amount: number, zoomFrom: number, zoomSpan: number] // sway extra com zoom abaixo de zoomFrom
  fovClose?: [zoomFrom: number, zoomSpan: number, degrees: number] // abre o campo de visão de perto
  deepZoom?: [above: number, max: number] // acima de `above`, o zoom vai até `max`
  jumpZoom?: number // a partir deste zoom, trocar de vista não anima
  jumpCancels?: boolean // uma troca de vista sem animação cancela a transição em curso
  // De perto (zoom abaixo de zoomFrom), o deslocamento lateral passa a seguir o lado da câmera (MR2).
  swayFlip?: [zoomFrom: number, zoomSpan: number]
}

// Posições de sombras e reflexos de luz no asfalto (p = x/z do mundo).
export interface RoadTuning {
  box: [halfLength: number, halfWidth: number]
  boxShift?: number // desloca a sombra da caixa em X (o centro vai para −boxShift)
  wheel: [x: number, z: number, rx: number, rz: number]
  tail: [x: number, z: number, rx: number, rz: number]
  beam: [x: number, z: number, rx: number, rz: number, start: number, end: number]
  bulb: [x: number, z: number, rx: number, rz: number]
  beamColor: [r: number, g: number, b: number]
  // Opcional: cor própria para o brilho dos faróis baixos (bulb) e ganhos do facho e do bulbo (padrão .197 e .22).
  bulbColor?: [r: number, g: number, b: number]
  beamGain?: number
  bulbGain?: number
}

// Softbox do ambiente: centro e meia largura em ângulo (rad) e cor linear.
export type Softbox = [cx: number, cy: number, dx: number, dy: number, r: number, g: number, b: number]
type Directional = [x: number, y: number, z: number, color: number]

// Iluminação. Os valores padrão são os do Zonda F.
export interface LightTuning {
  boxes: Record<number, Softbox> // substitui softboxes da lista padrão pelo índice
  extra: Softbox[] // softboxes acrescentados
  key: Directional
  rim: Directional
  front?: [...Directional, power: number] // luz frontal fixa opcional
  // [noite, estúdio]
  intensity: { key: [number, number]; rim: [number, number]; fill: [number, number]; env: [number, number] }
}

export interface CarSpec {
  id: string
  build(viewer: ViewerContext): BuiltCar
  presets?: Pose[] // 4 vistas padrão + as extras do car.json (views), na mesma ordem; depois, poses extras
  paints?: Paint[] // padrão da garagem: STANDARD_PAINTS
  view?: Partial<ViewTuning>
  road?: Partial<RoadTuning>
  light?: Partial<LightTuning>
  pruneEmpty?: boolean // remove grupos vazios do GLB exportado
}
