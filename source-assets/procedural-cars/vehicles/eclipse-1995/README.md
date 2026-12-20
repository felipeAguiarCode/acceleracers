# Mitsubishi Eclipse GS-T · 1995

Abra `dist/eclipse-1995.html` no navegador. A cena em Three.js, o som e os grafismos funcionam offline. Para interagir em 3D, use um navegador com WebGL 2. Sem esse recurso, você pode navegar por uma galeria de seis vistas para cada pintura.

## Escolha a pintura

- **Normal** abre em Radiant Red, com rodas prateadas de 16 polegadas e aerofólio baixo. Os círculos na base da tela dão acesso a outras cinco cores.
- **Brian** traz o verde-limão de *Velozes e Furiosos* com grafismos azuis e prateados, capô com acabamento de carbono, para-choque com faróis auxiliares, tomada de ar no teto e aerofólio duplo. Completei a versão com rodas de sete raios de 18 polegadas, iluminação verde sob o carro, bancos azuis e brancos, notebook e dois cilindros decorativos de NOS.
- **Ralliart nº 95** é uma criação para esta série. As faixas em vermelho e laranja atravessam a carroceria branca, com rodas de competição, asa de carbono e cintos esportivos. O número faz referência ao ano do Eclipse.

As três versões compartilham a carroceria de duas portas do Eclipse de segunda geração, volante à esquerda, câmbio manual e motor 4G63 turbo. A pintura do Brian é uma interpretação visual do carro do filme aplicada ao GS-T. A mecânica segue a base escolhida para a coleção.

## Notebook do Brian

A tecla **0** seleciona o carro verde e aproxima a câmera da tela do notebook no banco do passageiro. Segure **A** ou o botão Acelerar para ver os dados simulados do motor. Observe as curvas de rotação e pressão ao soltar o acelerador. Pressione **0** novamente para ver o painel ou **7** para ver o sistema de som e os cilindros no porta-malas.

## Uma volta pelo carro

Arraste para girar o carro. Use a roda do mouse ou uma pinça de dois dedos para ajustar o zoom. Arraste com o botão direito ou com Shift pressionado para deslocar o enquadramento. Os ambientes Serra e Estúdio mudam a iluminação.

Pressione T e segure A para ouvir a aceleração e observar a rotação e as pressões de óleo e de turbo. O carro fica parado. Ao soltar A, você ouve o alívio da pressão do turbo e a rotação volta à marcha lenta. A buzina e o som do motor são sintetizados com Web Audio.

| Tecla | Ação |
| --- | --- |
| C | Voltar ao Radiant Red e às rodas originais |
| S | Alternar entre Normal, Brian e Ralliart |
| Y | Ir direto para Ralliart |
| X | Alternar o modo Exposição com as duas portas, o capô e o porta-malas abertos |
| 1 / 2 / 3 / 4 | Ver em três quartos dianteiro, de perfil, em três quartos traseiro ou por cima |
| 5 / 6 / 7 / 8 | Ver cabine, motor, porta-malas ou bancos |
| 9 | Aproximar a câmera em frente ao para-choque |
| 0 | Alternar entre o notebook do Brian e o painel |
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

Na câmera da cabine, as portas abrem e os vidros descem para facilitar a visão do interior. Use V para subir os vidros novamente. A câmera do motor levanta o capô, e a do porta-malas abre a tampa traseira com o vidro e a asa. Em tela sensível ao toque, os botões de direção e acelerador aparecem nas vistas correspondentes.

## Exportar o modelo

Use G para salvar o carro em GLB com os materiais e as texturas embutidos. Para incluir o ciclo de abertura, ative o modo Exposição com X, espere as portas e as duas tampas abrirem e pressione G. As posições do volante, dos vidros e das rodas acompanham a configuração escolhida. A iluminação do estúdio, o brilho do neon no piso, o áudio e os instrumentos em tempo real pertencem ao visualizador. No GLB, a tela do notebook é uma textura estática. Em um editor 3D, carregue uma iluminação de ambiente para ver os reflexos dos materiais metálicos.

O pacote `eclipse-1995-modelos.zip` traz seis arquivos dentro de `dist/`. Cada pintura tem um GLB estático e um arquivo com o sufixo `-exposicao`. O segundo inclui um clipe de oito segundos com 16 canais que movimentam as portas, o capô, a tampa traseira e os quatro conjuntos de hastes telescópicas.

## Projeto TypeScript

A instalação requer Node.js e npm. Para reproduzir a compilação a partir do arquivo de projeto, abra um terminal na pasta que contém o package.json e execute os comandos abaixo.

```sh
npm ci
npm run check
npm run build
npm test
```

Os testes do visualizador verificam as prévias e os controles. Para incluir os testes de geometria, articulações, materiais e animação, extraia também o conteúdo de eclipse-1995-modelos.zip na pasta do projeto, deixando os seis GLBs dentro de dist/.

### Organização

- `src/car.ts` integra as peças e preserva os pivôs dos componentes móveis.
- `src/geometry.ts` e `src/body.ts` definem os materiais e as seções da carroceria. Cada unidade corresponde a um metro. A frente aponta para X negativo e Y é o eixo vertical.
- `src/canopy.ts`, `src/front.ts` e `src/trim.ts` constroem o teto, os vidros, as portas, o capô, o porta-malas e os acabamentos.
- `src/bumper.ts`, `src/tail.ts`, `src/wing.ts` e `src/wheels.ts` geram os faróis, as lanternas, os para-choques, a asa e as rodas.
- `src/cabin.ts`, `src/engine.ts` e `src/audioDeck.ts` modelam o interior, o 4G63T e o conteúdo do porta-malas.
- `src/brian.ts` e `src/graphics.ts` desenham as pinturas com Canvas 2D e `src/livery.ts` projeta as texturas com as portas fechadas para que os grafismos acompanhem o movimento das peças.
- `src/main.ts`, `src/display.ts` e `src/rev.ts` coordenam a câmera, os controles, a animação de exposição e o áudio.
- `src/light.ts` e `src/road.ts` geram o céu, o ambiente de reflexão, o asfalto e a iluminação.
- `posters/` contém as dezoito prévias renderizadas no próprio visualizador. O script `build.mjs` reúne tudo em um arquivo HTML.

### Modelagem e desempenho

As mudanças de pintura preservam o ângulo da câmera nas vistas compartilhadas. Os grafismos acompanham o movimento das peças. Cada GLB tem entre 1,20 e 1,28 milhão de triângulos para permitir a inspeção do interior, do porta-malas e do motor. Para exibir vários carros na mesma cena, convém simplificar as malhas usadas em planos distantes.

### Referências visuais

- [Eclipse GS-T de 1995 · DSMtuners](https://www.dsmtuners.com/threads/prubingsts-1995-eclipse-gs-t.546835/)
- [Eclipse de Velozes e Furiosos · Petersen Automotive Museum](https://www.petersen.org/news/this-mitsubishi-eclipse-sold-fast-for-a-furious-170500)
- [Grafismos · Robocar Motorsports](https://www.robocarmotorsports.com/p/graphics-kit/)

O código cria a geometria, os desenhos, o áudio e a iluminação localmente. O visualizador funciona sem acessar esses sites.
