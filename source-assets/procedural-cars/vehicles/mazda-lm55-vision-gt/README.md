# Mazda LM55 Vision Gran Turismo

Abra **dist/mazda-lm55-vision-gt.html** no navegador. O arquivo funciona offline e contém o modelo procedural, as três pinturas, o estúdio e a serra. A cena usa WebGL 2. Em aparelhos sem aceleração gráfica, é possível escolher seis vistas fixas de cada versão.

## Comparar as versões

Use **2** para ver o carro de perfil e **S** para trocar de versão sem mover a câmera.

- **Normal · Branco Pérola** combina a carroceria clara com os canais de ar escuros, tampas aerodinâmicas nas rodas dianteiras e raios expostos nas traseiras. As seis amostras na parte inferior permitem mudar a cor dessa versão.
- **Renown nº 55** homenageia o Mazda 787B com losangos verdes e laranja, costuras brancas, tampas dianteiras brancas e rodas traseiras douradas de raios cruzados. Tem um splitter próprio e uma lâmina adicional na asa.
- **Soul Red** tem pintura vermelha metálica, faixas escuras com filetes dourados, rodas de bronze com raios bifurcados, faróis brancos e aletas dianteiras e traseiras.

O modelo foi criado em TypeScript como interpretação visual do LM55. As duas variantes são autorais. O motor rotativo de quatro rotores e o áudio sintetizado foram inspirados no 787B. O interior, a suspensão e a articulação dos painéis são representações ilustrativas.

## Explorar o carro

Arraste para girar, arraste com o botão direito para deslocar o enquadramento e use a roda do mouse ou dois dedos para ajustar o zoom. Para uma volta rápida pelos detalhes, aperte **X** para abrir as tampas, **6** para ver o motor e **7** para inspecionar a suspensão. Aperte **T** e mantenha **A** pressionada para ouvir o motor e ver o conta-giros no para-brisa. O carro fica parado e o velocímetro marca zero.

| Comando | Ação |
| --- | --- |
| S · C · Y | Percorrer as três versões, voltar à Normal ou selecionar Soul Red |
| 1 · 2 · 3 · 4 | Vista dianteira em três quartos, perfil, traseira e topo |
| 5 · T · 0 · 8 | Cabine aberta, visão do piloto, instrumentos e banco |
| 6 · 7 · 9 · J | Motor, suspensão, frente centralizada e detalhe da asa |
| X | Alternar o modo de exposição |
| D · O · K | Abrir ou fechar a cabine, a tampa do motor e a tampa dianteira |
| Z · I | Elevar a asa ou alternar os acessórios traseiros das variantes |
| W · V | Trocar o jogo de rodas ou ocultar os vidros |
| Q · E | Esterçar à esquerda ou à direita. Repita para centralizar |
| A · N | Acelerar enquanto pressiona A ou acionar a buzina com N |
| U · L · H · B | Luzes de posição, faróis baixos, faróis altos e freio enquanto pressiona B |
| Setas · + · − | Mover a câmera e ajustar o zoom |
| M · F · R | Ocultar os controles, alternar a tela cheia ou restaurar pose e câmera |
| P · G | Salvar foto em PNG ou modelo em GLB |

## Projeto e testes

Para editar o projeto, instale o Node.js com npm. Execute os comandos abaixo na pasta deste arquivo.

```sh
npm ci
npm run check
npm run build
npm test
```

O build reúne o código, os estilos, o Three.js e as 18 imagens de `posters/` em um único HTML. Para testar também os seis modelos, extraia **mazda-lm55-vision-gt-modelos.zip** na raiz deste projeto, preservando a pasta `dist/`, e execute novamente `npm test`.

- `src/main.ts` controla a cena, as câmeras, os eventos de entrada e as exportações. `src/car.ts` monta o carro, agrupa peças fixas e sincroniza o acabamento.
- `profile.ts`, `mantle.ts` e `body.ts` definem as seções da carroceria, os para-lamas, a célula central e as tampas. `geometry.ts` e `surfaces.ts` criam malhas e materiais.
- `livery.ts`, `badge.ts`, `front.ts`, `tail.ts` e `wheels.ts` definem pinturas, emblemas, entradas de ar, iluminação, asa e rodas.
- `power.ts`, `cabin.ts`, `display.ts` e `rev.ts` implementam o motor, a cabine, o painel e a síntese sonora com Web Audio.
- `light.ts`, `occlusion.ts` e `road.ts` cuidam dos reflexos de estúdio, da oclusão nos vértices e da serra.

## Integrar o carro em outra cena do Three.js

Copie a pasta `src/` para o projeto e importe o construtor de `car.ts`. O exemplo abaixo parte de uma cena com luzes e mapa de ambiente. Execute-o no navegador, pois os grafismos e instrumentos usam Canvas 2D.

```ts
import type { Scene } from 'three'
import { buildLM55, type Style } from './src/car'

export function addMazda(scene: Scene, edition: Style = 'plain') {
  const mazda = buildLM55()
  mazda.setPaint(0xe9ebee, 0.264, edition)
  mazda.setWheels(edition)
  scene.add(mazda.car)
  return mazda
}
```

Escolha `'plain'`, `'renown'` ou `'soul'`. A cor e a metalicidade passadas a `setPaint` personalizam a versão normal. As variantes já têm materiais próprios. Chame `setWheels` separadamente para misturar pinturas e rodas.

O nariz aponta para −X, a altura segue +Y e os pneus tocam o plano Y = 0. Os métodos `openCockpit`, `openFront`, `openEngine` e `raiseSpoiler` recebem valores de 0 a 1. Para esterçar as rodas e girar o volante juntos, use `steer` com valores entre −1 e 1.

## Usar os modelos e recriar as fotos

Cada GLB guarda uma pose estática do carro com as texturas incorporadas. As três versões têm uma posição fechada e outra com o sufixo `-exposicao`. Use os nós `Canopy`, `FrontCover`, `RearCover` e `ActiveSpoiler` para localizar a cabine, as tampas e a asa. O cenário, as interações e o áudio pertencem ao visualizador.

Com os GLBs em `dist/`, use Blender 4.3 e Cycles para gerar uma imagem de cada versão fechada. Os três argumentos após `--` indicam a versão, a largura e as amostras por pixel.

```sh
blender -b -P render/studio.py -- normal 1440 24
blender -b -P render/studio.py -- renown 1440 24
blender -b -P render/studio.py -- soul 1440 24
```

As imagens são gravadas em `render/`. As fotos de estúdio entregues receberam também redução de ruído com Open Image Denoise. A iluminação e os reflexos variam entre a cena WebGL e o estúdio do Blender.
