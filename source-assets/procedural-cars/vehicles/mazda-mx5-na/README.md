# Mazda MX-5 Miata NA · 1990

Abra `dist/mazda-mx5-na.html` no navegador. O arquivo funciona offline e inclui Three.js, o modelo procedural, a síntese de áudio e as três pinturas. A visualização interativa requer WebGL 2. Se o navegador não conseguir iniciá-lo, a página exibe uma galeria de seis imagens por pintura.

## Três pinturas

- **Normal** abre em Classic Red com as rodas originais de sete raios de 14 polegadas. Há cinco outras cores de rua.
- **Gulf** combina azul-claro, uma faixa laranja com bordas em azul-marinho e o número 6 em círculos brancos.
- **PAC-MAN** usa o número 80, trilhas de pastilhas, cerejas em pixel art, labirinto azul e faixas coloridas. A composição gráfica é própria e não inclui os personagens do jogo.

As duas pinturas de corrida são personalizadas. Ambas usam faróis com lentes amareladas e rodas esportivas de 15 polegadas com centro grafite e bordas polidas. É possível mudar as rodas de qualquer versão com W.

O modelo representa um NA americano com direção à esquerda e motor 1.6 de quatro cilindros. Escolhi um volante Nardi de madeira e manopla combinando como acessórios de época. O bagageiro, a placa californiana, as etiquetas e os detalhes mecânicos são interpretações para esta cena.

## Como explorar

Arraste para girar o carro. Use a roda do mouse ou uma pinça de dois dedos para ajustar o zoom. Arraste com o botão direito ou com Shift pressionado para deslocar o enquadramento. Os ambientes Serra e Estúdio mudam a iluminação. As amostras de cor restauram a pintura de rua.

| Tecla | Ação |
| --- | --- |
| C | Voltar ao vermelho Classic Red e às rodas originais |
| S / Y | Alternar a pintura Gulf ou PAC-MAN |
| Z | Levantar ou recolher os faróis |
| J | Fechar ou abrir a capota de lona |
| X | Abrir ou fechar ao mesmo tempo as portas, o capô e o porta-malas |
| 1 / 2 / 3 / 4 | Ver em três quartos dianteiro, de perfil, em três quartos traseiro ou por cima |
| 5 / 6 / 7 / 8 | Ver cabine, motor dianteiro, porta-malas ou bancos |
| 9 | Aproximar a câmera em frente ao para-choque |
| T | Ver o painel do motorista |
| A | Segurar para acelerar e observar a rotação e a pressão do óleo |
| Q / E | Esterçar para a esquerda ou direita. Repita para centralizar |
| L / H / U | Farol baixo, alto ou luzes de posição |
| B / N | Segurar para acender os freios ou tocar a buzina |
| D / O / K | Portas, capô dianteiro ou porta-malas traseiro |
| V / W | Vidros laterais ou acabamento das rodas |
| Espaço | Alternar o giro automático quando o foco estiver fora dos botões |
| Setas / + / − | Orbitar, aproximar ou afastar |
| R | Restaurar a câmera dianteira, fechar as portas e tampas e centralizar a direção |
| M / F | Ocultar a interface ou entrar em tela cheia |
| P / G | Salvar PNG ou exportar GLB |

Ao alternar a capota, os vidros acompanham o movimento. Use V para ajustar apenas os vidros depois. Acender os faróis também os levanta. Use Z para deixá-los levantados mesmo com as luzes apagadas.

Na vista do motorista, segure A para ver o conta-giros e o indicador de pressão do óleo reagirem à aceleração. O som é sintetizado em Web Audio e varia de acordo com a versão. Os instrumentos são uma simulação visual.

## Modelos GLB

O pacote inclui três modelos com as pinturas selecionáveis e uma versão Classic Red com o clipe **MX-5 • NA** de oito segundos. A animação de exposição tem 18 canais e movimenta os faróis, as portas, o capô e a tampa traseira com suas hastes. No visualizador, selecione qualquer pintura, pressione X, aguarde a abertura e pressione G para exportar o modelo com a animação.

A capota e os vidros são exportados na posição em que estiverem. O movimento da capota, o som, os controles e o ambiente pertencem ao visualizador HTML. O acabamento dos materiais e o reflexo dos vidros variam conforme a iluminação do programa de destino.

## Projeto TypeScript

A instalação requer Node.js e npm. Para reproduzir a compilação a partir do arquivo de projeto, abra um terminal na pasta que contém o package.json e execute os comandos abaixo.

```sh
npm ci
npm run check
npm run build
npm test
```

Os testes do visualizador verificam as prévias e os controles. Para incluir os testes de geometria, articulações, materiais e animação, extraia também o conteúdo de mazda-mx5-modelos.zip na pasta do projeto, deixando os quatro GLBs dentro de dist/.

### Organização

- `src/car.ts` monta os módulos. As peças estáticas são agrupadas por material, preservando os pivôs das partes móveis.
- `src/body.ts`, `canopy.ts`, `covers.ts`, `nose.ts` e `tail.ts` constroem os painéis e as superfícies por seções interpoladas. A unidade é o metro. A frente aponta para X negativo e o eixo Y é vertical.
- `src/livery.ts` desenha em Canvas os símbolos, números, faixas e grafismos. A projeção é calculada com os painéis fechados e permanece alinhada a cada malha enquanto ela se move.
- `src/wheels.ts`, `cabin.ts`, `engine.ts` e `luggage.ts` criam as rodas, o painel, as peças mecânicas e os acessórios.
- `src/light.ts` e `road.ts` geram o ambiente, o piso refletor e a iluminação.
- `src/main.ts`, `rev.ts` e `display.ts` controlam a câmera, a interação, o som e a exportação de animações.
- `posters/` contém as prévias geradas a partir do mesmo carro. O esbuild reúne a interface, o programa e as prévias no HTML final.


### Referências de projeto

A [ficha técnica do MX-5 Miata de 1990](https://www.miata.net/faq/First%2025%20Years/Pricing%20%26%20Specs%20-%20Model%20Year/Specifications/1990%20MX-5%20Miata%20Specifications.pdf) orientou as dimensões de referência. Consultei as [fotos da Car and Driver](https://www.caranddriver.com/news/a60872816/1990-mazda-miata-bring-a-trailer-auction/) para o exterior e as [fotos do Audrain Automobile Museum](https://www.audrainautomuseum.org/collecting-moving-forward-exhibition/1990-mazda-miata) para o interior. O programa gera a geometria e as texturas em código e funciona sem acessar esses sites.
