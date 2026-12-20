# Peugeot L750R HYbrid Vision Gran Turismo

Abra **dist/peugeot-l750r-vision-gt.html** em um navegador com WebGL 2. O arquivo funciona offline, sem instalação ou servidor. Se o navegador não oferecer WebGL 2, a galeria incorporada mostra seis vistas de cada versão.

## Compare as três versões

Pressione **2** para ver o perfil e depois **S** para alternar entre versões sem perder o enquadramento. Com **W**, experimente as rodas de uma variante em outra. Use **J** para aproximar a câmera da asa e **I** para comparar os acessórios aerodinâmicos das duas versões de corrida.

- **Normal · Prata Sport** tem leão nas laterais, degradê quadriculado no capô, faixas azul e vermelha e rodas escuras com porca central vermelha. As seis amostras no rodapé alteram a cor de base.
- **Héritage nº 3** homenageia o Peugeot 905 com pintura branca, faixas nas cores da Peugeot Talbot Sport e rodas claras do tipo turbofan. Uma lâmina dianteira e um pequeno perfil na borda da asa completam o conjunto.
- **Kryptonite nº 93** traz para o L750R as garras em amarelo-limão inspiradas no Peugeot 9X8. A carroceria grafite combina com rodas de raios triplos, defletores dianteiros e aletas na asa.

A modelagem foi feita em TypeScript e Three.js. As duas pinturas alternativas são criações para este projeto. A disposição dos componentes mecânicos e as articulações das tampas são interpretações visuais. O áudio é sintetizado com Web Audio.

## Explore a cabine e a mecânica

Use **5** para inspecionar o cockpit aberto e **8** para ver o banco central e os cintos. Na visão do piloto, pressione **T** e segure **A**. O conta-giros digital acompanha o som do motor enquanto o carro permanece parado. As teclas **Q** e **E** movem o volante e as rodas dianteiras.

Pressione **6** para ver o quatro-cilindros turbo traseiro ou **7** para examinar o conjunto elétrico dianteiro. **X** posiciona a câmera para mostrar a cabine e os dois compartimentos abertos, com a asa elevada. Selecione **Serra** e acenda os faróis com **L** para ver o carro em iluminação noturna.

## Atalhos

Arraste para girar e use a roda do mouse ou dois dedos para controlar o zoom. Para deslocar o enquadramento, arraste com o botão direito do mouse.

| Comando | Ação |
| --- | --- |
| S · C · Y | Alternar as versões, voltar à Normal ou selecionar Kryptonite |
| 1 · 2 · 3 · 4 | Três quartos dianteiro, perfil, traseira e topo |
| 5 · T · 0 · 8 | Cabine aberta, visão do piloto, instrumentos e banco |
| 6 · 7 · 9 · J | Motor turbo, propulsão elétrica, frente centralizada e detalhe da asa |
| X | Alternar a posição de exposição |
| D · O · K | Abrir ou fechar o cockpit, a tampa traseira e a tampa dianteira |
| Z · I | Elevar ou baixar a asa e alternar os acessórios traseiros das variantes |
| W · V | Trocar as rodas e alternar a visibilidade dos vidros |
| Q · E | Esterçar à esquerda ou à direita. Repita para centralizar |
| A · N | Acelerar enquanto pressiona A e tocar a buzina com N |
| U · L · H · B | Luzes de posição, faróis baixos, faróis altos e luzes de freio enquanto pressiona B |
| Setas · + · − | Mover a câmera e ajustar o zoom |
| M · F · R | Ocultar os controles, alternar a tela cheia e restaurar a pose e a câmera |
| P · G | Baixar a vista em PNG e exportar a configuração atual em GLB |

## Compilar e testar

Com Node.js e npm instalados, execute na raiz do projeto.

```sh
npm ci
npm run check
npm run build
npm test
```

O build reúne o código, os estilos, Three.js e as 18 imagens WebP de `posters/` em um único HTML. Para testar também os seis GLBs, extraia **peugeot-l750r-vision-gt-modelos.zip** na raiz do projeto, mantendo a pasta `dist/`. Em seguida, execute `npm test` novamente.

## Usar o carro em outra cena do Three.js

Importe o construtor de `src/car.ts` em um projeto para navegador. O exemplo pressupõe que a cena tenha luzes e um mapa de ambiente. As texturas dos grafismos e os mostradores usam Canvas 2D.

```ts
import type { Scene } from 'three'
import { buildL750R, type Style } from './src/car'

export function addPeugeot(scene: Scene, edition: Style = 'plain') {
  const model = buildL750R()
  model.setPaint(0xb5bec9, 0.71, edition)
  model.setWheels(edition)
  scene.add(model.car)
  return model
}
```

Escolha `'plain'`, `'heritage'` ou `'krypto'`. A cor e a metalicidade passadas a `setPaint` personalizam a versão normal. As duas variantes têm materiais próprios. Use `setWheels` para combinar pinturas e rodas de diferentes versões.

O nariz aponta para −X e o piso está em Y = 0. Os métodos `openCockpit`, `openFront`, `openEngine` e `raiseSpoiler` recebem valores de 0 a 1. Para girar o volante e esterçar as rodas em conjunto, use `steer` com valores entre −1 e 1.

### Organização do código

- `main.ts` controla o renderizador, as câmeras, os atalhos, os gestos e as exportações. `car.ts` monta o carro e agrupa malhas que compartilham materiais.
- `geometry.ts`, `surfaces.ts` e `profile.ts` definem as superfícies, curvas e seções da carroceria. `body.ts` constrói a estrutura, as tampas e a cobertura da cabine.
- `graphics.ts` desenha os grafismos e mapeia as pinturas sobre os painéis. `front.ts` e `tail.ts` constroem a dianteira e a traseira. `wheels.ts` separa as pinças fixas das rodas.
- `electric.ts` e `power.ts` criam o conjunto elétrico e o motor turbo. `rev.ts` sintetiza o áudio. `cabin.ts` e `display.ts` montam o cockpit e atualizam o painel.
- `light.ts`, `occlusion.ts` e `road.ts` cuidam da luz de estúdio, da oclusão nos vértices e da serra.

## Modelos e imagens de estúdio

Cada GLB tem texturas incorporadas e uma pose estática. Há três carros fechados e três abertos com o sufixo `-exposicao`. Os nós `Canopy`, `FrontCover`, `RearCover` e `ActiveSpoiler` identificam os pivôs das peças móveis. O áudio e a interface são exclusivos do HTML.

Para recriar as imagens de estúdio, deixe os arquivos GLB em `dist/` e use Blender 4.3 com Cycles. Os argumentos após `--` selecionam versão, largura e amostras por pixel.

```sh
blender -b -P render/studio.py -- normal 1440 24
blender -b -P render/studio.py -- heritage 1440 24
blender -b -P render/studio.py -- krypto 1440 24
```

O script grava as imagens em `render/`. As imagens finais receberam também redução de ruído com Open Image Denoise. A iluminação e os reflexos variam entre o visualizador e o estúdio do Blender.
