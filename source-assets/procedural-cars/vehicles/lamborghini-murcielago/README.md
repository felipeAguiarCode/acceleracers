# Lamborghini Murciélago LP 640-4 · 2007

Abra `dist/lamborghini-murcielago.html` no navegador. O HTML funciona offline e inclui o carro criado em Three.js, os três acabamentos e o som do V12. O modo interativo usa WebGL 2. Se o navegador não conseguir iniciar a cena 3D, o mesmo arquivo mostra uma galeria com seis ângulos por versão.

## Escolha a pintura

- **Normal** abre em amarelo Giallo Orion com rodas Hermera prateadas de 18 polegadas. A paleta também oferece laranja, vermelho, azul, branco e preto.
- **SV** combina carroceria branca, grafismos pretos, filetes tricolores, pinças vermelhas e um aerofólio traseiro fixo. Ao selecionar a skin, as duas aletas de admissão de ar se levantam. Use o botão Aletas ou a tecla I para recolhê-las.
- **Midnight** usa violeta com filetes dourados que acompanham os arcos dos para-lamas, luas crescentes nas portas e no teto, estrelas e rodas douradas.

As duas skins são interpretações visuais sobre o mesmo LP 640-4. A SV mantém a base mecânica e o interior do LP 640-4. O cenário da serra, os grafismos e as peças foram construídos por código.

## Uma volta pelo carro

Arraste para girar o carro. Use a roda do mouse ou uma pinça de dois dedos para ajustar o zoom. Arraste com o botão direito ou com Shift pressionado para deslocar o enquadramento. Os ambientes Serra e Estúdio mudam a iluminação.

Pressione T e segure A para ouvir a aceleração e acompanhar o movimento dos ponteiros do conta-giros e da pressão de óleo. O carro fica parado. Ao soltar A, a rotação volta à marcha lenta. A buzina e o som do motor são sintetizados com Web Audio.

| Tecla | Ação |
| --- | --- |
| C | Voltar ao Giallo Orion e às rodas originais |
| S | Alternar entre Normal, SV e Midnight |
| Y | Ir direto para Midnight |
| X | Alternar o modo Exposição com portas em tesoura, aletas e tampas abertas |
| 1 / 2 / 3 / 4 | Ver em três quartos dianteiro, de perfil, em três quartos traseiro ou por cima |
| 5 / 6 / 7 / 8 | Ver cabine, motor traseiro, porta-malas ou bancos |
| 9 | Aproximar a câmera em frente ao para-choque |
| T | Ver o painel do motorista |
| A | Segurar para acelerar e acompanhar a rotação no painel analógico |
| Q / E | Esterçar para a esquerda ou direita. Repita para centralizar |
| L / H / U | Farol baixo, alto ou luzes de posição |
| B / N | Segurar B para acender as luzes de freio ou apertar N para buzinar |
| I | Levantar ou recolher as aletas de admissão laterais |
| D / O / K | Portas, tampa traseira do V12 ou porta-malas dianteiro |
| V / W | Mover os vidros laterais ou trocar o conjunto de rodas |
| Espaço | Alternar o giro automático quando o foco estiver fora dos botões |
| Setas / + / − | Orbitar, aproximar ou afastar |
| R | Restaurar a câmera dianteira, fechar as portas e tampas e centralizar a direção |
| M / F | Ocultar a interface ou entrar em tela cheia |
| P / G | Salvar PNG ou exportar GLB |

Na câmera da cabine, as portas abrem e os vidros descem para facilitar a visão do interior. Use V para subir os vidros novamente. A vista do motor abre a tampa de vidro traseira e a vista do porta-malas abre a tampa dianteira.

## Exportar o modelo

Use G para salvar o carro em GLB com os materiais e as texturas embutidos. Para incluir o ciclo de abertura, ative o modo Exposição com X, espere as portas e as duas tampas abrirem e pressione G. As posições do volante, dos vidros e das rodas acompanham a configuração escolhida. A iluminação do estúdio, os reflexos do piso, o áudio e os instrumentos em tempo real pertencem ao visualizador. Em um editor 3D, carregue uma iluminação de ambiente para ver os reflexos dos materiais metálicos.

O pacote `lamborghini-murcielago-modelos.zip` traz seis arquivos dentro de `dist/`. Cada pintura tem um GLB estático e um arquivo com o sufixo `-exposicao`. O segundo inclui um clipe de oito segundos com 26 canais que movimentam as portas, as duas aletas, as duas tampas e os seis conjuntos de hastes telescópicas.

## Projeto TypeScript

A instalação requer Node.js e npm. Para reproduzir a compilação a partir do arquivo de projeto, abra um terminal na pasta que contém o package.json e execute os comandos abaixo.

```sh
npm ci
npm run check
npm run build
npm test
```

Os testes do visualizador verificam as prévias e os controles. Para incluir os testes de geometria, articulações, materiais e animação, extraia também o conteúdo de lamborghini-murcielago-modelos.zip na pasta do projeto, deixando os seis GLBs dentro de dist/.

### Organização

- `src/car.ts` reúne as peças fixas por material e preserva os pivôs dos componentes móveis.
- `src/geometry.ts` e `src/shape.ts` definem as superfícies parametrizadas, os materiais e as seções do carro. Uma unidade corresponde a um metro. A frente aponta para X negativo e Y é o eixo vertical.
- `src/body.ts`, `src/canopy.ts`, `src/doors.ts`, `src/covers.ts` e `src/intakes.ts` constroem a carroceria e as articulações.
- `src/nose.ts`, `src/tail.ts` e `src/wheels.ts` geram os faróis, as lanternas, os para-choques e os dois jogos de rodas.
- `src/cabin.ts`, `src/engine.ts` e `src/luggage.ts` modelam a cabine, o V12 e o compartimento de bagagem.
- `src/livery.ts` desenha as faixas, as luas, as estrelas e as inscrições com Canvas 2D, projeta as texturas nas peças e constrói o aerofólio. A projeção ocorre com as portas fechadas para que os grafismos permaneçam nas peças durante o movimento.
- `src/main.ts`, `src/display.ts` e `src/rev.ts` coordenam a câmera, os controles, a exportação e o som.
- `src/light.ts` e `src/road.ts` geram o céu, o ambiente de reflexão, a estrada e a iluminação.
- `posters/` contém as dezoito prévias renderizadas no próprio visualizador. O script `build.mjs` reúne as prévias, a interface e o código compilado em um HTML.

### Referências visuais

A modelagem tomou como referência o [perfil do cupê](https://www.lamborghini.com/es-en/historia/murcielago-lp-640-coupe), a [ficha técnica do LP 640](https://www.lamborghiniclubwest.com/la_press_kit06.pdf#page=21) e [fotos de um exemplar da mesma geração](https://www.drivingemotions.com/2008-lamborghini-murcielago-lp640-lp-640-coupe-c-418.htm). A geometria é uma interpretação para visualização e o som é sintetizado. O HTML funciona sem consultar esses links.
