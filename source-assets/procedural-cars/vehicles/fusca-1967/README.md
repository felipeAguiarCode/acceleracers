# Volkswagen Beetle 1967 · Segunda edição

Abra `dist/fusca-1967-v2.html` em um navegador moderno. O visualizador e os materiais do Fusca funcionam offline. A navegação 3D usa WebGL 2. Se a aceleração gráfica estiver indisponível, o arquivo oferece seis vistas fixas de cada versão.

## Três acabamentos

Esta versão segue a silhueta de um Fusca 1967 com para-brisa plano e faróis verticais. Para aproximar o modelo de uma fotografia automotiva, a câmera principal fica mais distante do carro, com um campo de visão mais estreito. A vista de perfil ajuda a conferir a abertura das janelas, o recuo das rodas e a curvatura do teto. A modelagem é uma interpretação artística, com medidas aproximadas.

| Versão | Exterior | Detalhes |
| --- | --- | --- |
| Normal | Azul Atlântico, teto de aço deslizante na cor da carroceria | Pneus de faixa branca fina, calotas com emblema em relevo e bancos conhaque |
| Herbie | Marfim, faixas vermelha, branca e azul, número 53 e teto de lona | Rodas de aço, bancos xadrez, placa OFP 857 e capacete na bagagem |
| Black Edition | Preto com filetes bronze, teto de lona escuro | Rodas de cinco pétalas, volante com costura contrastante e duas malas com alças de couro |

Escolha uma das seis amostras de cor para personalizar a versão normal. O botão da roda permite combinar qualquer um dos três conjuntos com a pintura em exibição. Clique em uma versão para restaurar sua pintura e suas rodas padrão.

## Modelagem e luz

- O capô, os arcos dos para-lamas, as aberturas das janelas e o teto usam superfícies paramétricas. A coluna central foi deslocada para a frente e o perfil do vidro traseiro acompanha a curvatura da carroceria.
- Cada farol tem lente estriada, refletor e aro cromado. A traseira usa uma grade vazada, placa, emblema em relevo e para-choques com acabamento polido.
- As texturas de pintura, borracha, bancos e instrumentos são geradas por código. O interior tem costuras, chave de ignição, indicadores e ponteiro em relevo.
- A iluminação de estúdio combina painéis de luz virtuais, sombras projetadas e um piso com reflexo difuso. A opção Serra preserva o cenário noturno da coleção.
- A oclusão ambiente é calculada sobre uma grade de volume na montagem do modelo e gravada nas cores dos vértices. Essas sombras de contato permanecem no GLB. Elas usam a configuração inicial das peças, enquanto a sombra da luz principal acompanha cada mudança de pose dentro do visualizador.

## Como explorar

Arraste o carro para mudar o ângulo da câmera. Use a roda do mouse ou a pinça de dois dedos para aproximar. Arraste com o botão direito, com Shift ou com dois dedos para mover o enquadramento. Alterne entre Serra e Estúdio nos controles de ambiente.

| Atalho | Ação |
| --- | --- |
| S | Passa para a próxima versão |
| C ou Y | Seleciona a normal azul ou a Black Edition |
| W | Troca o conjunto de rodas |
| 1, 2, 3, 4 | Mostra a diagonal dianteira, o perfil, a traseira ou a vista de cima |
| 5, T, 0, 8 | Mostra a cabine, o painel, o velocímetro em milhas por hora ou os bancos |
| 6, 7, 9 | Mostra o boxer traseiro, a bagagem dianteira ou a frente de perto |
| J, I | Enquadra o teto ou alterna entre teto fechado e aberto |
| X | Alterna entre carro fechado e exposição com portas e duas tampas abertas |
| D, O, K | Abre ou fecha as portas, o compartimento do motor ou o porta-malas |
| V | Baixa ou sobe os vidros das portas |
| Q, E | Vira a direção para esquerda ou direita. Repita a tecla para centralizar |
| L, H, U | Alterna farol baixo, alto ou luzes de posição |
| B, N | Segure B para as luzes de freio. Use N para a buzina |
| A | Segure para ouvir o som sintetizado do motor entre 850 e 5.200 rpm |
| Setas, + e − | Movem a câmera ou ajustam a distância |
| Espaço | Retorna à câmera inicial quando o foco está fora dos botões |
| R | Retorna à câmera inicial, centraliza a direção, apaga as luzes e fecha portas e tampas |
| F, M, Esc | Alterna tela cheia, oculta os controles ou restaura a interface |
| P, G | Salva uma imagem PNG sem os controles ou exporta a configuração atual para GLB |

Para uma vista do interior através da abertura do teto, pressione **J** e depois **I**. Experimente **X** e **3** para observar o conjunto traseiro aberto. Use **6** para aproximar o motor.

## Arquivos

- `fusca-1967-v2-projeto.zip` contém o código TypeScript, os testes, as prévias e o HTML pronto em `dist`.
- `fusca-1967-v2-modelos.zip` contém seis GLBs com materiais e texturas incorporados. Cada versão tem uma pose fechada e outra de exposição com o sufixo `-exposicao`. O teto está fechado nas duas poses. Para obter uma pose com o teto aberto, use I e exporte com G.
- `fusca-1967-v2-imagens.zip` contém 51 imagens PNG de 1920 × 1080 pixels, com 17 vistas de cada versão.

Os GLBs representam poses estáticas e conservam os pivôs das peças. A iluminação, os reflexos do piso, o ambiente, o áudio e os controles pertencem ao visualizador. Em outro programa 3D, a aparência do vidro, da pintura e dos cromados depende da luz ambiente e do suporte aos materiais físicos.

## Desenvolvimento

Use Node.js 22 ou posterior com npm. Dentro da pasta que contém `package.json`, execute os comandos abaixo.

```sh
npm ci
npm run check
npm run build
npm test
```

O build usa esbuild e reúne Three.js, CSS e as 18 prévias WebP em um único HTML. A primeira instalação das dependências requer acesso ao registro npm ou uma cópia no cache. Para incluir os testes de geometria e materiais, extraia o ZIP dos modelos na raiz do projeto, mantendo os seis arquivos em `dist`, e rode `npm test` novamente.

## Estrutura do modelo

| Módulo em src | Responsabilidade |
| --- | --- |
| car.ts | Montagem do grupo principal, agrupamento de malhas, esterçamento e acabamentos |
| geometry.ts, profile.ts | Superfícies paramétricas, curvas, materiais, texturas e seções da carroceria |
| body.ts, canopy.ts | Laterais, portas, quebra-ventos, vidros, pilares, forro e teto de lona |
| fenders.ts, front.ts, tail.ts | Para-lamas, iluminação, tampas, emblemas, para-choques e placas |
| livery.ts, wheels.ts | Grafismos em Canvas 2D, mapeamento UV e conjuntos de rodas |
| cabin.ts, cargo.ts, engine.ts | Bancos, instrumentos, bagagem, estepe e motor |
| main.ts, rev.ts | Câmera, controles, exportação e síntese de áudio |
| road.ts, light.ts | Piso, céu, iluminação e reflexos |
| occlusion.ts | Oclusão ambiente por vértice e amostragem dos outros jogos de rodas |
| index.html, style.css | Interface para computador e celular |

O eixo Y aponta para cima, a dianteira aponta para −X e o lado do motorista fica em +Z. A distância entre os eixos é de 2,40 unidades. Os grupos `Door_L` e `Door_R` representam as portas. `Trunk` identifica a tampa dianteira da bagagem e `Hood` a tampa traseira do motor.

## Usar em outra cena Three.js

A função abaixo usa o construtor procedural no navegador. Ela espera uma cena com luzes e mapa de ambiente para os reflexos. Salve o exemplo em um módulo ao lado de `src/car.ts`.

```ts
import type { Scene } from 'three'
import { buildBeetle, type Style } from './car'

export function addBeetle(scene: Scene, style: Style = 'plain') {
  const model = buildBeetle()
  model.setPaint(0x25465a, 0.095, style)
  model.setWheels(style)
  model.setRoof(false)
  scene.add(model.car)
  return model
}
```

Os valores de `style` são `plain`, `rally` e `black`. Os dois primeiros parâmetros de `setPaint` controlam a cor e a metalicidade da versão normal. Para reproduzir a pose de exposição use `openDoors(1)`, `openTrunk(1)` e `openHood(1)`. Passe zero aos três métodos para fechar. O método `setRoof(true)` seleciona o teto aberto.

## Prévias adicionais no Blender

Para reproduzir a segunda iluminação de estúdio, extraia os seis modelos GLB na pasta do projeto. Com Blender 4.3 instalado e disponível no terminal, rode na raiz do projeto um dos comandos abaixo.

```sh
blender -b -P render/studio.py -- normal 1536 36
blender -b -P render/studio.py -- herbie 1376 24
blender -b -P render/studio.py -- black 1376 24
```

Os parâmetros indicam a versão, a largura em pixels e o número de amostras. O script cria uma cena temporária com fundo infinito, ajusta o shader do vidro para o Cycles e salva o PNG em `render`. O nome inclui a versão e a largura. Rodar o mesmo comando novamente substitui a prévia daquele tamanho. A iluminação e a exposição diferem do HTML. A redução de ruído depende da disponibilidade do Open Image Denoise na instalação do Blender. Se necessário, aumente o número de amostras.
