# Subaru Impreza WRX STI GDB · 2006

Abra `dist/impreza-wrx.html` no navegador. O arquivo inclui a cena em Three.js, os grafismos e o som sintetizado do boxer. Funciona offline. Para girar o carro e usar os controles, habilite WebGL 2. Em dispositivos sem esse recurso, a galeria permite alternar entre seis vistas de cada pintura.

## Escolha a pintura

- **Normal** abre em WR Blue Pearl, com rodas douradas de 17 polegadas e bancos com detalhes azuis. A paleta oferece mais cinco cores.
- **Han** adapta o laranja e preto do RX-7 VeilSide de *Desafio em Tóquio* ao sedã Subaru. O grafismo ocupa as quatro portas. Capô e teto têm acabamento escuro. As rodas de 18 polegadas têm centro grafite e borda polida.
- **Rally nº 5** traz as seis estrelas em amarelo, rodas douradas com pneus de competição, antenas, para-barros e cintos de quatro pontos.

As três versões usam a mesma carroceria de quatro portas com frente Hawkeye, volante à direita, câmbio manual e motor boxer turbo EJ207. As skins são interpretações artísticas para o WRX. A pintura Han foi criada para este projeto e a de rali combina elementos da equipe Subaru da década de 2000.

## Uma volta pelo carro

Arraste para girar o carro. Use a roda do mouse ou uma pinça de dois dedos para ajustar o zoom. Arraste com o botão direito ou com Shift pressionado para deslocar o enquadramento. Os ambientes Serra e Estúdio mudam a iluminação.

Pressione T e segure A para ouvir a aceleração e observar a rotação e as pressões de óleo e de turbo. O carro fica parado. Ao soltar A, você ouve o alívio da pressão do turbo e a rotação volta à marcha lenta. A buzina e o som do motor são sintetizados com Web Audio.

| Tecla | Ação |
| --- | --- |
| C | Voltar ao WR Blue Pearl e às rodas originais |
| S | Alternar entre Normal, Han e Rally |
| Y | Ir direto para Rally |
| X | Alternar o modo Exposição com as quatro portas, o capô e o porta-malas abertos |
| 1 / 2 / 3 / 4 | Ver em três quartos dianteiro, de perfil, em três quartos traseiro ou por cima |
| 5 / 6 / 7 / 8 | Ver cabine, motor, porta-malas ou bancos |
| 9 | Aproximar a câmera em frente ao para-choque |
| T | Ver o painel do motorista |
| A | Segurar para acelerar e acompanhar a rotação no painel analógico |
| Q / E | Esterçar para a esquerda ou direita. Repita para centralizar |
| L / H / U | Farol baixo, alto ou luzes de posição |
| B / N | Segurar B para acender as luzes de freio ou apertar N para buzinar |
| I | Mostrar ou ocultar o aerofólio |
| D / O / K | Portas, capô ou porta-malas |
| V / W | Mover os vidros laterais ou trocar o conjunto de rodas |
| Espaço | Alternar o giro automático quando o foco estiver fora dos botões |
| Setas / + / − | Orbitar, aproximar ou afastar |
| R | Restaurar a câmera dianteira, fechar as portas e tampas e centralizar a direção |
| M / F | Ocultar a interface ou entrar em tela cheia |
| P / G | Salvar PNG ou exportar GLB |

Na câmera da cabine, as portas abrem e os vidros descem para facilitar a visão do interior. Use V para subir os vidros novamente. A câmera do motor levanta o capô, e a do porta-malas revela uma bolsa e um kit de emergência. Em tela sensível ao toque, os botões de direção e acelerador aparecem nas vistas correspondentes.

## Exportar o modelo

Use G para salvar o carro em GLB com os materiais e as texturas embutidos. Para incluir o ciclo de abertura, ative o modo Exposição com X, espere as portas e as duas tampas abrirem e pressione G. As posições do volante, dos vidros e das rodas acompanham a configuração escolhida. A iluminação do estúdio, os reflexos do piso, o áudio e os instrumentos em tempo real pertencem ao visualizador. Em um editor 3D, carregue uma iluminação de ambiente para ver os reflexos dos materiais metálicos.

O pacote `impreza-wrx-modelos.zip` traz seis arquivos dentro de `dist/`. Cada pintura tem um GLB estático e um arquivo com o sufixo `-exposicao`. O segundo inclui um clipe de oito segundos com 18 canais que movimentam as portas, o capô, a tampa traseira e os quatro conjuntos de hastes telescópicas.

## Projeto TypeScript

A instalação requer Node.js e npm. Para reproduzir a compilação a partir do arquivo de projeto, abra um terminal na pasta que contém o package.json e execute os comandos abaixo.

```sh
npm ci
npm run check
npm run build
npm test
```

Os testes do visualizador verificam as prévias e os controles. Para incluir os testes de geometria, articulações, materiais e animação, extraia também o conteúdo de impreza-wrx-modelos.zip na pasta do projeto, deixando os seis GLBs dentro de dist/.

### Organização

- `src/car.ts` integra as peças e preserva os pivôs dos componentes móveis.
- `src/geometry.ts` e `src/body.ts` definem os materiais e as seções da carroceria. Cada unidade corresponde a um metro. A frente aponta para X negativo e Y é o eixo vertical.
- `src/canopy.ts`, `src/front.ts`, `src/trunk.ts` e `src/trim.ts` constroem o teto, os vidros, as portas, o capô, o porta-malas e os acabamentos.
- `src/bumper.ts`, `src/tail.ts`, `src/wing.ts` e `src/wheels.ts` geram os faróis, as lanternas, os para-choques, a asa e os dois conjuntos de rodas.
- `src/cabin.ts`, `src/engine.ts` e `src/luggage.ts` modelam o interior, o EJ207 e a bagagem.
- `src/graphics.ts` desenha as pinturas com Canvas 2D e `src/livery.ts` projeta as texturas com as portas fechadas para que os grafismos acompanhem o movimento das peças.
- `src/main.ts`, `src/display.ts` e `src/rev.ts` coordenam a câmera, os controles, a animação de exposição e o áudio.
- `src/light.ts` e `src/road.ts` geram o céu, o ambiente de reflexão, o asfalto e a iluminação.
- `posters/` contém as dezoito prévias renderizadas no próprio visualizador. O script `build.mjs` reúne tudo em um arquivo HTML.


### Modelagem e desempenho

`src/rallyKit.ts` monta os para-barros, as antenas e os números nas janelas traseiras. As mudanças de pintura preservam o ângulo da câmera. Os desenhos são aplicados à carroceria antes da animação, o que permite abrir e fechar as portas sem deslocar a pintura.

Cada GLB tem entre 1,31 e 1,34 milhão de triângulos, com detalhes para a câmera interna e o motor. Se o projeto for usado com muitos veículos em cena, convém criar versões simplificadas das malhas para as vistas distantes.

### Referências de proporções e acabamento

- [Subaru Impreza WRX STI de 2006 · Collecting Cars](https://collectingcars.com/for-sale/2006-subaru-impreza-wrx-sti-1)
- [Interior do Impreza STI · Built for Backroads](https://www.builtforbackroads.com/listing/2007-subaru-sti-32)

O código cria a geometria, os grafismos, os sons e a iluminação localmente. O visualizador funciona sem acessar esses sites.
