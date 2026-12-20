# Lamborghini Aventador LP 700-4 · 2012

Abra `dist/lamborghini-aventador.html` no navegador. O HTML funciona offline e inclui Three.js, o carro procedural, a síntese do V12 e as duas pinturas. A visualização 3D usa WebGL 2. Quando o navegador não consegue iniciar o WebGL, a página oferece uma galeria com seis vistas por versão.

## Normal e Polícia

- **Normal** abre em Arancio Argos com rodas Iperione em tom de titânio, aro 19 na dianteira e 20 na traseira. Você pode escolher uma das seis cores de carroceria e trocar as rodas.
- **Polícia** é uma versão conceitual inspirada na Polizia di Stato italiana. A pintura azul e branca acompanha as portas em tesoura e inclui o tricolor italiano, o número 113 e placas personalizadas. O pacote traz rodas escuras com pinças azuis, um mapa ilustrativo no console e uma barra de luzes no teto.

Pressione **S** para alternar as versões. Ao selecionar Polícia, as luzes azuis começam ligadas e a sirene fica em silêncio. Controle as luzes com **J** e a sirene com **I**. A sirene para quando a página perde o foco ou ao trocar para Normal. Se a preferência de movimento reduzido estiver ativa, as luzes permanecem acesas sem pulsar.

Para ver o conta-giros digital chegar perto de 8.500 rpm, pressione **T** e segure **A**. Solte para voltar à marcha lenta. O programa sintetiza o V12, a buzina e a sirene com Web Audio. A geometria, os timbres, a bagagem e os instrumentos são interpretações para este modelo 3D.

## Como explorar

Arraste para girar o carro. Use a roda do mouse ou uma pinça de dois dedos para ajustar o zoom. Arraste com o botão direito ou com Shift pressionado para deslocar o enquadramento. Os ambientes Serra e Estúdio mudam a iluminação. As amostras de cor restauram a pintura de rua.

| Tecla | Ação |
| --- | --- |
| C | Voltar ao Arancio Argos e às rodas originais |
| S | Alternar entre Polícia e Normal |
| J / I | Ligar ou desligar o giroflex e a sirene de forma independente na versão Polícia |
| X | Abrir ou fechar ao mesmo tempo as portas em tesoura, a tampa do motor e o porta-malas |
| 1 / 2 / 3 / 4 | Ver em três quartos dianteiro, de perfil, em três quartos traseiro ou por cima |
| 5 / 6 / 7 / 8 | Ver cabine, motor traseiro, porta-malas ou bancos |
| 9 | Aproximar a câmera em frente ao para-choque |
| T | Ver o painel do motorista |
| A | Segurar para acelerar e acompanhar a rotação no painel digital |
| Q / E | Esterçar para a esquerda ou direita. Repita para centralizar |
| L / H / U | Farol baixo, alto ou luzes de posição |
| B / N | Segurar B para acender as luzes de freio ou pressionar N para buzinar |
| D / O / K | Portas, tampa traseira do V12 ou porta-malas dianteiro |
| V / W | Mover os vidros laterais ou trocar o conjunto de rodas |
| Espaço | Alternar o giro automático quando o foco estiver fora dos botões |
| Setas / + / − | Orbitar, aproximar ou afastar |
| R | Restaurar a câmera dianteira, fechar as portas e tampas e centralizar a direção |
| M / F | Ocultar a interface ou entrar em tela cheia |
| P / G | Salvar PNG ou exportar GLB |

Na câmera da cabine, as portas abrem e os vidros descem para facilitar a visão do interior. Use V para subir os vidros novamente. A vista do motor abre a tampa de vidro traseira e a vista do porta-malas abre a tampa dianteira.

## Modelos GLB

O pacote `lamborghini-aventador-modelos.zip` traz quatro arquivos na pasta `dist/`. Cada pintura tem um GLB estático e um de exposição com um clipe de oito segundos. A animação de 24 canais movimenta as portas em tesoura, as duas tampas e seis hastes telescópicas. Para exportar uma animação personalizada, escolha a pintura e as rodas, pressione X e aguarde a abertura antes de pressionar G.

Os vidros e a direção são exportados na posição atual. A pulsação do giroflex, os controles, o som, a iluminação da cena e o efeito do piso pertencem ao HTML. Os reflexos metálicos dependem do ambiente do aplicativo 3D que estiver exibindo o GLB.

## Projeto TypeScript

A instalação requer Node.js e npm. Para reproduzir a compilação a partir do arquivo de projeto, abra um terminal na pasta que contém o package.json e execute os comandos abaixo.

```sh
npm ci
npm run check
npm run build
npm test
```

Os testes do visualizador verificam as prévias e os controles. Para incluir os testes de geometria, articulações, materiais e animação, extraia também o conteúdo de lamborghini-aventador-modelos.zip na pasta do projeto, deixando os quatro GLBs dentro de dist/.

### Organização

- `src/car.ts` reúne as peças fixas por material e preserva os pivôs dos componentes móveis.
- `src/geometry.ts` e `src/shape.ts` definem as superfícies parametrizadas, os materiais e as seções do carro. Uma unidade corresponde a um metro. A frente aponta para X negativo e Y é o eixo vertical.
- `src/body.ts`, `src/canopy.ts`, `src/doors.ts` e `src/covers.ts` constroem a carroceria e as articulações.
- `src/nose.ts`, `src/tail.ts` e `src/wheels.ts` geram os faróis, as lanternas, os para-choques e os dois jogos de rodas.
- `src/cabin.ts`, `src/engine.ts` e `src/luggage.ts` modelam a cabine, o V12 e o compartimento de bagagem.
- `src/livery.ts` e `src/beacons.ts` geram os grafismos da Polícia, as placas dianteiras e a iluminação do teto.
- `src/main.ts`, `src/display.ts` e `src/rev.ts` coordenam a câmera, os controles, a exportação e o som.
- `src/light.ts` e `src/road.ts` geram o céu, o ambiente de reflexão, a estrada e a iluminação.
- `posters/` contém as doze prévias renderizadas no próprio visualizador. O script `build.mjs` reúne as prévias, a interface e o código compilado em um HTML.

### Referências visuais

A [ficha do LP 700-4](https://www.allcarcentral.com/Lamborghini_pdf/lamborghini_aventador_lp_700-4_2012.pdf) orientou as proporções do cupê. Adaptei as cores e os grafismos do [Huracán da Polizia](https://www.thenewsmarket.com/lamborghini-hurac-n---italian-police/a/3c20b86e-ee5a-4b2a-8573-559e788f17ee) ao Aventador. A geometria e as texturas são geradas por código. O visualizador funciona sem acessar esses links.
