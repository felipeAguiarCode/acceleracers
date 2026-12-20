# Lamborghini Huracán LP 610-4 · 2015

Abra `dist/lamborghini-huracan.html` no navegador. O HTML funciona offline e inclui Three.js, o carro procedural, a síntese do V10 e as duas pinturas. A visualização 3D usa WebGL 2. Quando o navegador não consegue iniciar o WebGL, a página oferece uma galeria com seis vistas por versão.

## Normal e Gold

- **Normal** abre em Verde Mantis, com rodas prateadas de 20 polegadas. Escolha outra cor na paleta para mudar a pintura e os detalhes da cabine.
- **Gold** aplica uma pintura metálica dourada, pinças de freio douradas e rodas pretas com filete dourado. O acabamento interno e o timbre da aceleração também mudam.

Usei o cupê de 2015 com volante à esquerda como referência. O acabamento Gold, a bagagem e os detalhes da placa são personalizados. O programa sintetiza o som e a aceleração em Web Audio. Para ver o conta-giros digital chegar perto dos 8.500 rpm, pressione T e segure A. Solte para voltar à marcha lenta.

## Como explorar

Arraste para girar o carro. Use a roda do mouse ou uma pinça de dois dedos para ajustar o zoom. Arraste com o botão direito ou com Shift pressionado para deslocar o enquadramento. Os ambientes Serra e Estúdio mudam a iluminação. As amostras de cor restauram a pintura de rua.

| Tecla | Ação |
| --- | --- |
| C | Voltar ao Verde Mantis e às rodas originais |
| S | Alternar entre Gold e Normal |
| X | Abrir ou fechar ao mesmo tempo as portas, o capô e o porta-malas |
| 1 / 2 / 3 / 4 | Ver em três quartos dianteiro, de perfil, em três quartos traseiro ou por cima |
| 5 / 6 / 7 / 8 | Ver cabine, motor traseiro, porta-malas ou bancos |
| 9 | Aproximar a câmera em frente ao para-choque |
| T | Ver o painel do motorista |
| A | Segurar para acelerar e acompanhar a rotação no painel digital |
| Q / E | Esterçar para a esquerda ou direita. Repita para centralizar |
| L / H / U | Farol baixo, alto ou luzes de posição |
| B / N | Segurar para acender os freios ou tocar a buzina |
| D / O / K | Portas, tampa traseira do V10 ou porta-malas dianteiro |
| V / W | Vidros laterais ou rodas prateadas ou pretas de 20 polegadas |
| Espaço | Alternar o giro automático quando o foco estiver fora dos botões |
| Setas / + / − | Orbitar, aproximar ou afastar |
| R | Restaurar a câmera dianteira, fechar as portas e tampas e centralizar a direção |
| M / F | Ocultar a interface ou entrar em tela cheia |
| P / G | Salvar PNG ou exportar GLB |

Na câmera da cabine, as portas abrem e os vidros descem para facilitar a visão do interior. Use V para subir os vidros novamente. A vista do motor abre a tampa de vidro traseira e a vista do porta-malas abre a tampa dianteira.

## Modelos GLB

O pacote `lamborghini-huracan-modelos.zip` traz quatro arquivos na pasta `dist/`. Cada pintura tem um GLB estático e um de exposição com um clipe de oito segundos. A animação de 16 canais movimenta as portas, as duas tampas e as hastes. Para exportar uma animação personalizada, escolha a pintura e as rodas, pressione X e aguarde a abertura antes de pressionar G.

Os vidros e a direção são exportados na posição atual. Os controles, o som, a iluminação da cena e o efeito do piso pertencem ao HTML. Os reflexos metálicos dependem do ambiente do aplicativo 3D que estiver exibindo o GLB.

## Projeto TypeScript

A instalação requer Node.js e npm. Para reproduzir a compilação a partir do arquivo de projeto, abra um terminal na pasta que contém o package.json e execute os comandos abaixo.

```sh
npm ci
npm run check
npm run build
npm test
```

Os testes do visualizador verificam as prévias e os controles. Para incluir os testes de geometria, articulações, materiais e animação, extraia também o conteúdo de lamborghini-huracan-modelos.zip na pasta do projeto, deixando os quatro GLBs dentro de dist/.

### Organização

- `src/car.ts` reúne as peças fixas por material e preserva os pivôs dos componentes móveis.
- `src/geometry.ts` e `src/shape.ts` definem as superfícies parametrizadas, os materiais e as seções do carro. Uma unidade corresponde a um metro. A frente aponta para X negativo e Y é o eixo vertical.
- `src/body.ts`, `src/canopy.ts`, `src/doors.ts` e `src/covers.ts` constroem a carroceria e as articulações.
- `src/nose.ts`, `src/tail.ts` e `src/wheels.ts` geram os faróis, as lanternas, os para-choques e os dois jogos de rodas.
- `src/cabin.ts`, `src/engine.ts` e `src/luggage.ts` modelam a cabine, o V10 e o compartimento de bagagem.
- `src/main.ts`, `src/display.ts` e `src/rev.ts` coordenam a câmera, os controles, a exportação e o som.
- `src/light.ts` e `src/road.ts` geram o céu, o ambiente de reflexão, a estrada e a iluminação.
- `posters/` contém as doze prévias renderizadas no próprio visualizador. O script `build.mjs` reúne as prévias, a interface e o código compilado em um HTML.

### Referências visuais

Usei a [apresentação do LP 610-4](https://preview.thenewsmarket.com/Previews/lamb/DocumentAssets/321603.pdf) para orientar dimensões, proporções e iluminação. As [fotos do cupê verde](https://www.lamborghinilongisland.com/2015-lamborghini-huracan-lp610-4-coupe-c-1498/) serviram de referência para formas e acabamentos. A geometria e as texturas são geradas por código. O visualizador funciona sem acessar esses links.
