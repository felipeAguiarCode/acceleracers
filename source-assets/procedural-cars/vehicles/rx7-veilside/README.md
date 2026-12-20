# Mazda RX-7 FD3S · VeilSide Fortune

Abra `dist/rx7-veilside.html` no navegador. O arquivo inclui o visualizador Three.js, as pinturas, o ambiente de iluminação e o áudio do motor rotativo. Funciona offline. Em dispositivos sem suporte a WebGL 2, use a galeria integrada para alternar entre seis vistas de cada versão.

## Escolha a pintura

- **Normal** abre em branco perolado com rodas prateadas, bancos esportivos com detalhes vermelhos e mais cinco cores na paleta.
- **Han** combina a carroceria laranja com capô, teto e recortes laterais em preto, centros de roda escuros com bordas polidas e bancos com detalhes laranja. O desenho é inspirado no carro do Han em *Velozes e Furiosos: Desafio em Tóquio*.
- **Renown nº 55** traz losangos verdes e laranja, filetes brancos, rodas douradas e cintos de quatro pontos. É uma homenagem ao Mazda 787B.

As três versões usam a mesma carroceria alargada VeilSide Fortune, com direção à direita, motor rotativo 13B-REW e rodas de 19 polegadas inspiradas nas Andrew V. As proporções, os grafismos, o cofre do motor e o interior são interpretações artísticas para este visualizador.

## Uma volta pelo carro

Arraste para girar o carro. Use a roda do mouse ou uma pinça de dois dedos para ajustar o zoom. Arraste com o botão direito ou com Shift pressionado para deslocar o enquadramento. Os ambientes Serra e Estúdio mudam a iluminação.

Pressione T e segure A para ouvir a aceleração e observar a rotação e as pressões de óleo e de turbo. O carro fica parado. Ao soltar A, você ouve o alívio da pressão do turbo e a rotação volta à marcha lenta. A buzina e o som do motor são sintetizados com Web Audio.

| Tecla | Ação |
| --- | --- |
| C | Voltar ao Pearl White e às rodas originais |
| S | Alternar entre Normal, Han e Renown |
| Y | Ir direto para Renown |
| X | Alternar o modo Exposição com as duas portas, o capô e o porta-malas abertos |
| 1 / 2 / 3 / 4 | Ver em três quartos dianteiro, de perfil, em três quartos traseiro ou por cima |
| 5 / 6 / 7 / 8 | Ver cabine, motor, sistema de som sob a tampa de vidro ou bancos |
| 9 | Aproximar a câmera em frente ao para-choque |
| T | Ver o painel do motorista |
| A | Segurar para acelerar e acompanhar a rotação no painel analógico |
| Q / E | Esterçar para a esquerda ou direita. Repita para centralizar |
| L / H / U | Farol baixo, alto ou luzes de posição |
| B / N | Segurar B para acender as luzes de freio ou apertar N para buzinar |
| I | Mostrar ou ocultar o aerofólio |
| D / O / K | Portas, capô ou porta-malas |
| V / W | Mover os vidros laterais ou trocar o acabamento das rodas |
| Espaço | Alternar o giro automático quando o foco estiver fora dos botões |
| Setas / + / − | Orbitar, aproximar ou afastar |
| R | Restaurar a câmera dianteira, fechar as portas e tampas e centralizar a direção |
| M / F | Ocultar a interface ou entrar em tela cheia |
| P / G | Salvar PNG ou exportar GLB |

Na câmera da cabine, as portas abrem e os vidros descem para facilitar a visão do interior. Use V para subir os vidros novamente. A câmera do motor levanta o capô, e a do porta-malas mostra dois subwoofers e o amplificador na plataforma de fibra de carbono. Em tela sensível ao toque, os botões de direção e acelerador aparecem nas vistas correspondentes.

## Exportar o modelo

Use G para salvar o carro em GLB com os materiais e as texturas embutidos. Para incluir o ciclo de abertura, ative o modo Exposição com X, espere as portas e as duas tampas abrirem e pressione G. As posições do volante, dos vidros e das rodas acompanham a configuração escolhida. A iluminação do estúdio, os reflexos do piso, o áudio e os instrumentos em tempo real pertencem ao visualizador. Em um editor 3D, carregue uma iluminação de ambiente para ver os reflexos dos materiais metálicos.

O pacote `rx7-veilside-modelos.zip` traz seis arquivos dentro de `dist/`. Cada pintura tem um GLB estático e um arquivo com o sufixo `-exposicao`. O segundo inclui um clipe de oito segundos com 16 canais que movimentam as portas, o capô, a tampa traseira e os quatro conjuntos de hastes telescópicas.

## Projeto TypeScript

A instalação requer Node.js e npm. Para reproduzir a compilação a partir do arquivo de projeto, abra um terminal na pasta que contém o package.json e execute os comandos abaixo.

```sh
npm ci
npm run check
npm run build
npm test
```

Os testes do visualizador verificam as prévias e os controles. Para incluir os testes de geometria, articulações, materiais e animação, extraia também o conteúdo de rx7-veilside-modelos.zip na pasta do projeto, deixando os seis GLBs dentro de dist/.

### Organização

- `src/car.ts` integra as peças e preserva os pivôs dos componentes móveis.
- `src/geometry.ts` e `src/body.ts` definem os materiais e as seções da carroceria. Cada unidade corresponde a um metro. A frente aponta para X negativo e Y é o eixo vertical.
- `src/canopy.ts`, `src/front.ts` e `src/trim.ts` constroem as superfícies da cabine, vidros, capô, entradas de ar e acabamentos.
- `src/bumper.ts`, `src/tail.ts` e `src/wheels.ts` geram os para-choques, luzes, tampa traseira, aerofólio e rodas.
- `src/cabin.ts`, `src/engine.ts` e `src/audioDeck.ts` modelam o interior, o cofre e a instalação de som.
- `src/graphics.ts` desenha as pinturas com Canvas 2D e `src/livery.ts` projeta as texturas com as portas fechadas para que os grafismos acompanhem o movimento das peças.
- `src/main.ts`, `src/display.ts` e `src/rev.ts` coordenam a câmera, os controles, a animação de exposição e o áudio.
- `src/light.ts` e `src/road.ts` geram o céu, o ambiente de reflexão, o asfalto e a iluminação.
- `posters/` contém as dezoito prévias renderizadas no próprio visualizador. O script `build.mjs` reúne tudo em um arquivo HTML.

## Referências visuais

A modelagem e os grafismos são procedurais. Estas referências orientaram as proporções da carroceria e as pinturas. O visualizador funciona sem acessar esses sites.

- [VeilSide Japan · Fortune RX-7](https://www.veilsidejpn.com/rx7_fortune.php)
- [Auto Bild · RX-7 VeilSide de Tokyo Drift](https://www.autobild.de/artikel/mazda-rx-7-veilside-aus-the-fast-and-the-furious-tokyo-drift-28222431.html)
- [Mazda · 787B em Le Mans](https://www.mazda.com/en/experience/mspr/motorsports/lemans/mazda787b/)

Cada GLB tem entre 1,36 e 1,37 milhão de triângulos, com detalhes para os enquadramentos próximos da cabine e do motor. Para usar vários carros simultaneamente em um jogo, considere criar malhas simplificadas para as vistas distantes.
