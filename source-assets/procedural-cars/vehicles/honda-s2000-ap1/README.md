# Honda S2000 AP1 · 2002

Abra `dist/honda-s2000-ap1.html` no navegador. O HTML inclui o Three.js, a geometria procedural, as texturas, o áudio sintetizado e as pinturas. Funciona offline. A visualização 3D requer WebGL 2. Se o navegador não conseguir iniciá-lo, a página apresenta uma galeria de seis vistas por pintura.

## Três versões

- **Normal** abre em Grand Prix White com bancos vermelhos, capota recolhida e rodas de 16 polegadas. A paleta oferece outras cinco cores.
- **Gulf nº 6** combina azul-claro e uma faixa laranja de contorno azul-marinho, com círculos brancos para a numeração.
- **Spoon Sports nº 95** combina amarelo e azul, rodas grafite, spoiler dianteiro e aerofólio alto que se move com a tampa traseira. A capota começa fechada.

O modelo usa como referência o AP1 americano de 2002, com direção à esquerda, motor F20C e 2,40 m entre os eixos. As duas pinturas de competição são interpretações personalizadas. As rodas de 17 polegadas, a placa, os itens do porta-malas e as peças do motor foram desenhados para esta cena.

## Como explorar

Arraste para girar o carro. Use a roda do mouse ou uma pinça de dois dedos para ajustar o zoom. Arraste com o botão direito ou com Shift pressionado para deslocar o enquadramento. Os ambientes Serra e Estúdio mudam a iluminação. As amostras de cor restauram a pintura de rua.

| Tecla | Ação |
| --- | --- |
| C | Voltar ao branco Grand Prix White e às rodas originais |
| S / Y | Alternar a pintura Gulf ou Spoon |
| J | Fechar ou abrir a capota de lona |
| X | Abrir ou fechar ao mesmo tempo as portas, o capô e o porta-malas |
| 1 / 2 / 3 / 4 | Ver em três quartos dianteiro, de perfil, em três quartos traseiro ou por cima |
| 5 / 6 / 7 / 8 | Ver cabine, motor dianteiro, porta-malas ou bancos |
| 9 | Aproximar a câmera em frente ao para-choque |
| T | Ver o painel do motorista |
| A | Segurar para acelerar e acompanhar a rotação no painel digital |
| Q / E | Esterçar para a esquerda ou direita. Repita para centralizar |
| L / H / U | Farol baixo, alto ou luzes de posição |
| B / N | Segurar para acender os freios ou tocar a buzina |
| D / O / K | Portas, capô dianteiro ou porta-malas traseiro |
| V / W | Vidros laterais ou rodas de 16 ou 17 polegadas |
| Espaço | Alternar o giro automático quando o foco estiver fora dos botões |
| Setas / + / − | Orbitar, aproximar ou afastar |
| R | Restaurar a câmera dianteira, fechar as portas e tampas e centralizar a direção |
| M / F | Ocultar a interface ou entrar em tela cheia |
| P / G | Salvar PNG ou exportar GLB |

Ao alternar a capota, os vidros acompanham o movimento. Use V para ajustar apenas os vidros depois. Para experimentar a mudança de timbre perto de 6.000 rpm, pressione T e segure A. O conta-giros digital acompanha a simulação até 9.000 rpm. O programa sintetiza o som em Web Audio.

## Modelos GLB

O arquivo honda-s2000-modelos.zip contém um GLB para cada pintura e uma versão Grand Prix White com o clipe **S2000 • AP1** de oito segundos. Os 16 canais de animação movimentam as portas, o capô e a tampa traseira com as respectivas hastes. Para exportar outra configuração animada, selecione a pintura no visualizador, pressione X, aguarde a abertura e pressione G.

A capota e os vidros são exportados na posição em que estiverem. O movimento da capota, o som, os controles e o ambiente pertencem ao visualizador HTML. Os reflexos dos materiais dependem da iluminação do programa de destino.

## Projeto TypeScript

A instalação requer Node.js e npm. Para reproduzir a compilação a partir do arquivo de projeto, abra um terminal na pasta que contém o package.json e execute os comandos abaixo.

```sh
npm ci
npm run check
npm run build
npm test
```

Os testes do visualizador verificam as prévias e os controles. Para incluir os testes de geometria, articulações, materiais e animação, extraia também o conteúdo de honda-s2000-modelos.zip na pasta do projeto, deixando os quatro GLBs dentro de dist/.

### Organização

- `src/car.ts` monta os módulos. As peças estáticas são agrupadas por material, preservando os pivôs das partes móveis.
- `src/body.ts`, `canopy.ts`, `covers.ts`, `nose.ts` e `tail.ts` constroem os painéis e as superfícies por seções interpoladas. A unidade é o metro. A frente aponta para X negativo e o eixo Y é vertical.
- `src/aero.ts` acrescenta o aerofólio e o spoiler da Spoon.
- `src/livery.ts` desenha em Canvas os símbolos, números, faixas e grafismos. A projeção é calculada com os painéis fechados e permanece alinhada a cada malha enquanto ela se move.
- `src/wheels.ts`, `cabin.ts`, `engine.ts` e `luggage.ts` criam as rodas, o painel, as peças mecânicas e os acessórios.
- `src/light.ts` e `road.ts` geram o ambiente, o piso refletor e a iluminação.
- `src/main.ts`, `rev.ts` e `display.ts` controlam a câmera, a interação, o som e a exportação de animações.
- `posters/` contém as prévias geradas a partir do mesmo carro. O esbuild reúne a interface, o programa e as prévias no HTML final.


### Referências de projeto

A [ficha técnica da Honda](https://hondanews.com/en-US/honda-automobiles/releases/release-ac6c52b46473ca4f83631d004c34c7ed-2002-honda-s2000-specifications) orientou as dimensões e a [descrição do motor](https://hondanews.com/en-US/releases/release-5cf69ff7f30a01d81cc648004c34c870-honda-s2000-powertrain) orientou a simulação do F20C. As [fotos do S2000 ST4 da Spoon](https://delessencedansmesveines.com/2018/01/honda-nsx-r-gt-s2000-st4-made-in-spoon/) serviram de referência visual para a divisão de cores e a numeração. O programa gera as superfícies e as texturas em código e funciona sem acessar esses sites.
