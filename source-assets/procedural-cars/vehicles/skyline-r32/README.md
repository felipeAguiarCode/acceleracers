# Nissan Skyline GT-R R32 · 1991

Abra `dist/skyline-r32.html` no navegador. O arquivo inclui o visualizador Three.js, os grafismos e o som sintetizado do RB26DETT. Funciona offline. Se o navegador não iniciar a cena WebGL 2, uma galeria integrada permite alternar entre seis vistas de cada versão.

## Escolha a pintura

- **Normal** abre em Gun Grey com rodas de cinco raios grafite de 16 polegadas. Há mais cinco cores na paleta. Use os botões para experimentar outras rodas ou remover o aerofólio.
- **Godzilla** traz escamas azul-marinho, espinhos em azul elétrico, olhos no capô, a inscrição ゴジラ e o número 32. Pressione L na Serra para acender os faróis e realçar o brilho da pintura e o reflexo azul no piso.
- **Calsonic** traz carroceria azul, rodas brancas, faixa amarela no para-brisa e o número 12 nas portas, teto e capô. O desenho foi inspirado nos Skyline de corrida do Grupo A.

As três versões usam a mesma base BNR32, com setas âmbar, entradas de ar no estilo Nismo e uma barra de amarração polida no cofre. As skins são interpretações visuais. O interior tem volante à direita e câmbio manual.

## Uma volta pelo carro

Arraste para girar o carro. Use a roda do mouse ou uma pinça de dois dedos para ajustar o zoom. Arraste com o botão direito ou com Shift pressionado para deslocar o enquadramento. Os ambientes Serra e Estúdio mudam a iluminação.

Pressione T e segure A para ouvir a aceleração e observar a rotação e as pressões de óleo e de turbo. O carro fica parado. Ao soltar A, você ouve o alívio da pressão das turbinas e a rotação volta à marcha lenta. A buzina e o som do motor são sintetizados com Web Audio.

| Tecla | Ação |
| --- | --- |
| C | Voltar ao Gun Grey e às rodas originais |
| S | Alternar entre Normal, Godzilla e Calsonic |
| Y | Ir direto para Calsonic |
| X | Alternar o modo Exposição com as duas portas, o capô e o porta-malas abertos |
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

Na câmera da cabine, as portas abrem e os vidros descem para facilitar a visão do interior. Use V para subir os vidros novamente. A câmera do motor levanta o capô, e a do porta-malas revela uma bolsa e um estojo de ferramentas. Em tela sensível ao toque, os botões de direção e acelerador aparecem nas vistas correspondentes.

## Exportar o modelo

Use G para salvar o carro em GLB com os materiais e as texturas embutidos. Para incluir o ciclo de abertura, ative o modo Exposição com X, espere as portas e as duas tampas abrirem e pressione G. As posições do volante, dos vidros e das rodas acompanham a configuração escolhida. A iluminação do estúdio, os reflexos do piso, o áudio e os instrumentos em tempo real pertencem ao visualizador. Em um editor 3D, carregue uma iluminação de ambiente para ver os reflexos dos materiais metálicos.

O pacote `skyline-r32-modelos.zip` traz seis arquivos dentro de `dist/`. Cada pintura tem um GLB estático e um arquivo com o sufixo `-exposicao`. O segundo inclui um clipe de oito segundos com 16 canais que movimentam as portas, o capô, a tampa traseira e os quatro conjuntos de hastes telescópicas.

## Projeto TypeScript

A instalação requer Node.js e npm. Para reproduzir a compilação a partir do arquivo de projeto, abra um terminal na pasta que contém o package.json e execute os comandos abaixo.

```sh
npm ci
npm run check
npm run build
npm test
```

Os testes do visualizador verificam as prévias e os controles. Para incluir os testes de geometria, articulações, materiais e animação, extraia também o conteúdo de skyline-r32-modelos.zip na pasta do projeto, deixando os seis GLBs dentro de dist/.

### Organização

- `src/car.ts` integra as peças e preserva os pivôs dos componentes móveis.
- `src/geometry.ts` e `src/body.ts` definem os materiais e as seções da carroceria. Cada unidade corresponde a um metro. A frente aponta para X negativo e Y é o eixo vertical.
- `src/canopy.ts`, `src/front.ts`, `src/trunk.ts` e `src/trim.ts` constroem o teto, os vidros, as portas, o capô, o porta-malas e os acabamentos.
- `src/bumper.ts`, `src/tail.ts`, `src/wing.ts` e `src/wheels.ts` geram os faróis, as lanternas, os para-choques, a asa e os dois conjuntos de rodas.
- `src/cabin.ts`, `src/engine.ts` e `src/luggage.ts` modelam o interior, o RB26DETT e a bagagem.
- `src/graphics.ts` desenha as pinturas com Canvas 2D e `src/livery.ts` projeta as texturas com as portas fechadas para que os grafismos acompanhem o movimento das peças.
- `src/main.ts`, `src/display.ts` e `src/rev.ts` coordenam a câmera, os controles, a animação de exposição e o áudio.
- `src/light.ts` e `src/road.ts` geram o céu, o ambiente de reflexão, o asfalto e a iluminação.
- `posters/` contém as dezoito prévias renderizadas no próprio visualizador. O script `build.mjs` reúne tudo em um arquivo HTML.

## Referências visuais

A modelagem usa como referência a [dianteira restaurada pela NISMO](https://www.nismo.co.jp/products/restored_car/img/img_01-pc.jpg), [um GT-R de 1991](https://collectingcars.com/for-sale/1991-nissan-skyline-r32-gt-r-10) e [o nº 12 da coleção Nissan](https://www2.nissan.co.jp/HERITAGE/COMMON/IMAGES/CAR/640/249.jpg). Os modelos e as texturas são procedurais. O HTML não acessa esses links.

Os GLBs foram preparados para observação de perto. Se for usar vários carros ao mesmo tempo em um jogo, considere preparar versões simplificadas para a distância.
