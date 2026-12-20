# Mercedes-Benz AMG Vision GT

Abra `dist/mercedes-amg-vision-gt.html` no navegador. O arquivo já inclui o código, os materiais, os controles e a galeria. Você pode copiá-lo para outro computador e abrir offline, sem instalar o projeto.

O visualizador usa WebGL 2. Quando esse recurso está indisponível, a galeria permite alternar entre três versões e seis ângulos fixos por versão.

## As três versões

| Versão | Exterior | Rodas e interior |
| --- | --- | --- |
| Normal | Prata Irídio, grade de LED e filetes vermelhos | Cinco raios em alumínio polido, pinças amarelas e bancos vermelhos |
| Apex nº 63 | Preto grafite, turquesa, faixas, aletas duplas e asa alta | Raios cruzados, pinças turquesa, bancos pretos e cintos turquesa |
| Rubi | Vermelho metálico, linhas champanhe e pequeno prolongamento do spoiler | Raios duplos champanhe, bancos claros e acabamento marrom |

A Apex e a Rubi são versões autorais. As superfícies externas foram construídas em código a partir de proporções e referências visuais do conceito. A mecânica, a divisão dos painéis móveis, o painel de instrumentos e os detalhes do interior são interpretações para exposição. O áudio do motor é sintetizado.

## Primeiras vistas

- Pressione **9** e depois **D** para ver as portas asa de gaivota abertas de frente.
- Use **3** e depois **Z** para comparar as duas posições do spoiler. Na Apex e na Rubi, a tecla **I** também alterna a peça aerodinâmica adicional.
- Pressione **5** para inspecionar a cabine, **T** para sentar ao volante e **0** para aproximar o painel.
- Pressione **X** para abrir as duas portas e o capô e elevar o spoiler. Use **G** para salvar essa configuração no formato GLB.
- Escolha Estúdio ou Serra para mudar a luz e o ambiente. Use **P** para salvar um PNG do carro sem a interface.

## Controles

| Entrada | Ação |
| --- | --- |
| Arrastar ou usar as setas | Girar a vista |
| Roda do mouse, pinça ou + e − | Ajustar o zoom |
| Botão direito ou Shift ao arrastar | Mover o enquadramento |
| Clique duplo ou Espaço | Recuperar o ângulo inicial |
| S, C, Y | Próxima versão, Normal e Rubi |
| W | Trocar de rodas sem alterar a pintura |
| 1, 2, 3, 4 | Três quartos dianteiro, perfil, traseira e vista superior |
| 5, 6, 7, 8, 9 | Cabine, V8, acesso do motorista, bancos e frente |
| T, 0, J | Vista do piloto, instrumentos e detalhe traseiro |
| D, K, O | Duas portas, porta do motorista e capô |
| V | Vidros laterais |
| Z, I, X | Elevar o spoiler, alternar o acessório traseiro e abrir o conjunto de exposição |
| L, H, U, B | Farol baixo, alto, luzes de posição e luz de freio enquanto pressionada |
| Q, E | Esterçar à esquerda ou à direita. Repita para centralizar |
| A, N | Segurar para ouvir o motor ou tocar a buzina |
| P, G | Baixar a foto em PNG ou o carro em GLB |
| M, Esc, F | Ocultar os controles, exibi-los ou alternar a tela cheia |
| R | Fechar os painéis, alinhar a direção, apagar as luzes e restaurar a vista |

As seis amostras de pintura aplicam-se à configuração Normal. Os controles de rotação e zoom também funcionam por toque. Para compartilhar o modelo já configurado, baixe o GLB antes de fechar a página.

## Modelos GLB

O arquivo de modelos traz dois GLBs estáticos para cada versão. Os arquivos com o sufixo `-exposicao` mostram portas e capô abertos, com spoiler elevado. Os demais têm o conjunto fechado. Texturas e materiais ficam dentro do GLB. O cenário, a iluminação de estúdio, os controles e o som pertencem ao visualizador.

- A unidade de trabalho é o metro, o eixo Y aponta para cima e a frente está em −X.
- `Door_L` e `Door_R` usam pivôs longitudinais. `Hood` é o capô e `ActiveSpoiler` agrupa a superfície móvel da traseira.
- Sob cada cubo `Hub_FL`, `Hub_FR`, `Hub_RL` ou `Hub_RR`, a roda pode girar separadamente da pinça.
- Os modelos de exposição têm de 664 mil a 679 mil triângulos. Para cenas com muitos carros, considere produzir níveis de detalhe específicos para a distância de câmera.

## Código-fonte

A partir da raiz do projeto, com Node.js 22 ou mais recente e npm, execute os comandos abaixo.

```sh
npm ci
npm run check
npm run build
npm test
```

O projeto inclui as 18 prévias WebP e o HTML pronto. O empacotador gera um HTML autocontido com as licenças de terceiros incorporadas. Os testes do visualizador funcionam sem baixar os GLBs. Para executar também os testes de geometria, materiais, texturas, rodas e articulações, extraia `mercedes-amg-vision-gt-modelos.zip` na raiz do projeto, mantendo a pasta `dist`, e repita `npm test`.

| Arquivos em src | Responsabilidade |
| --- | --- |
| car.ts | Montagem, materiais, rodas intercambiáveis, esterçamento e iluminação do carro |
| profile.ts e body.ts | Seções da carroceria, para-lamas, capô, teto, portas, vidros e grafismos |
| front.ts e tail.ts | Grade de LEDs, estrela, faróis, escapamentos, difusor e spoiler |
| wheels.ts e engine.ts | Pneus, aros, freios e V8 biturbo |
| cabin.ts e display.ts | Bancos, console, volante e instrumentos |
| geometry.ts e occlusion.ts | Superfícies, curvas, texturas e oclusão nos vértices |
| road.ts e light.ts | Piso, paisagem, luzes e reflexos |
| main.ts, rev.ts, style.css e index.html | Configuração, áudio, interface, câmera e exportação |

## Imagens no Blender

Depois de extrair os modelos, use a linha de comando do Blender na raiz do projeto para renderizar as vistas de estúdio.

```sh
blender -b -P render/studio.py -- normal 1440 20
blender -b -P render/studio.py -- apex 1440 20
blender -b -P render/studio.py -- rubi 1440 20
```

A largura em pixels e a contagem de amostras do Cycles são os dois últimos argumentos. As imagens ficam em `render/`. Nas três imagens de estúdio incluídas na galeria, a limpeza de ruído foi feita com Open Image Denoise.
