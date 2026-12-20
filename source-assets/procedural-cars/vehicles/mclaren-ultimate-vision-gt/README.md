# McLaren Ultimate Vision Gran Turismo

Abra **dist/mclaren-ultimate-vision-gt.html** no navegador. O carro, os materiais, o estúdio, o ambiente noturno e a síntese de áudio estão no próprio arquivo. O modo 3D usa WebGL 2. Se esse recurso estiver indisponível, o visualizador oferece uma galeria offline com seis ângulos por versão.

## Três configurações

Use **2** para ver o perfil. Pressione **S** para comparar os carros no mesmo enquadramento. Use **W** para trocar as rodas sem alterar a pintura.

- **Normal · Performance nº 91** combina Prata Polar, grafite e laranja-papaia. As rodas têm 36 aletas, duto fixo e travamento central vermelho. As seis amostras no rodapé permitem mudar a cor principal.
- **Gulf nº 4** combina azul-claro e azul-marinho com faixas laranja. Tem rodas de raios duplos com bordas polidas, uma lâmina frontal adicional e um flap na asa traseira.
- **Noir nº 91** combina preto, carbono e detalhes vermelhos e azuis. Tem discos aerodinâmicos, 20 aletas de passo invertido, defletores dianteiros e aletas adicionais na asa.

Esta é uma interpretação visual feita em TypeScript e Three.js. A Gulf é uma homenagem autoral. A disposição dos componentes mecânicos, as soluções de abertura das tampas e os acessórios das variantes são ilustrativos. O áudio é sintetizado com Web Audio.

## Conhecer o cockpit e o conjunto híbrido

Pressione **5** para levantar a cobertura e inspecionar os comandos. A tecla **8** aproxima a câmera do apoio sobre o qual o piloto se inclina para a frente. Para ver a projeção no para-brisa, escolha **T** e mantenha **A** pressionada. O conta-giros acompanha o som do V8. O carro permanece parado e o velocímetro marca zero.

A tecla **6** abre o compartimento traseiro e mostra o V8 biturbo por cima. A tecla **7** revela o par de motores elétricos sob a tampa dianteira. Pressione **X** para ver todas as partes móveis abertas ao mesmo tempo.

## Atalhos

Arraste para girar e use a roda do mouse ou dois dedos para controlar o zoom. Para deslocar o enquadramento, arraste com o botão direito do mouse.

| Comando | Ação |
| --- | --- |
| S · C · Y | Alternar as versões, voltar à Normal ou selecionar Noir |
| 1 · 2 · 3 · 4 | Vista dianteira em três quartos, perfil, traseira e topo |
| 5 · T · 0 · 8 | Cabine aberta, visão do piloto, instrumentos e apoio central |
| 6 · 7 · 9 · J | V8, motores dianteiros, frente centralizada e detalhe da asa |
| X | Alternar a posição de exposição |
| D · O · K | Abrir ou fechar a cabine, a tampa do V8 e a tampa dianteira |
| Z · I | Elevar a asa ou alternar os elementos aerodinâmicos traseiros da Gulf e da Noir |
| W · V | Trocar o jogo de rodas ou mostrar e ocultar o vidro da cabine |
| Q · E | Esterçar à esquerda ou à direita. Repita para centralizar |
| A · N | Acelerar enquanto pressiona A ou tocar a buzina com N |
| U · L · H · B | Luzes de posição, faróis baixos, faróis altos e luzes de freio enquanto pressiona B |
| Setas · + · − | Mover a câmera e ajustar o zoom |
| M · F · R | Ocultar os controles, alternar a tela cheia ou restaurar pose e câmera |
| P · G | Baixar a vista em PNG ou a configuração atual em GLB |

## Compilar e testar

Com Node.js e npm instalados, execute estes comandos na raiz do projeto.

```sh
npm ci
npm run check
npm run build
npm test
```

O build reúne código, estilos, Three.js e os 18 arquivos WebP de `posters/` em um único HTML. Para testar também os seis GLBs, extraia **mclaren-ultimate-vision-gt-modelos.zip** na raiz do projeto, mantendo a pasta `dist/`. Execute `npm test` novamente.

## Usar o carro em outra cena do Three.js

Copie os módulos de `src/` e importe o construtor de `car.ts` no navegador. O exemplo considera uma cena com iluminação e mapa de ambiente. Os grafismos das pinturas e os mostradores usam Canvas 2D.

```ts
import type { Scene } from 'three'
import { buildMcLaren, type Style } from './src/car'

export function addMcLaren(scene: Scene, edition: Style = 'plain') {
  const model = buildMcLaren()
  model.setPaint(0xd5e5f1, 0.476, edition)
  model.setWheels(edition)
  scene.add(model.car)
  return model
}
```

Escolha `'plain'`, `'gulf'` ou `'noir'`. A cor e a metalicidade passadas a `setPaint` personalizam a versão normal. As duas variantes têm materiais próprios. Use `setWheels` para combinar pinturas e rodas de diferentes versões.

O nariz aponta para −X e o plano do piso é Y = 0. Os métodos `openCockpit`, `openFront`, `openEngine` e `raiseSpoiler` recebem valores de 0 a 1. Para girar o volante e esterçar as rodas em conjunto, use `steer` com valores entre −1 e 1.

### Organização do código

- `main.ts` controla o renderizador, as câmeras, os atalhos, os gestos de toque e as exportações. `car.ts` monta o carro e agrupa malhas que usam o mesmo material.
- `geometry.ts`, `surfaces.ts` e `profile.ts` definem os geradores de superfícies, as curvas e as seções que dão forma ao carro.
- `body.ts`, `pods.ts` e `graphics.ts` definem o monocoque, a cobertura em gota, as carenagens das rodas e os grafismos.
- `front.ts` e `tail.ts` constroem os elementos aerodinâmicos e as luzes. `wheels.ts` separa as peças fixas dos componentes que giram.
- `electric.ts` e `power.ts` constroem a propulsão elétrica dianteira e o V8 traseiro. `rev.ts` sintetiza o áudio. `cabin.ts` e `display.ts` montam o cockpit e atualizam os instrumentos.
- `light.ts`, `occlusion.ts` e `road.ts` cuidam da luz de estúdio, da oclusão nos vértices e da serra.

## Modelos e imagens de estúdio

Cada GLB tem texturas incorporadas e uma pose estática. Há três modelos fechados e três com o sufixo `-exposicao`. Os nós `Canopy`, `FrontCover`, `RearCover` e `ActiveSpoiler` identificam os pivôs das peças móveis. O áudio e a interface são exclusivos do HTML.

Para recriar as imagens de estúdio, deixe os GLBs em `dist/` e use Blender 4.3 com Cycles. Os argumentos após `--` selecionam versão, largura e amostras por pixel.

```sh
blender -b -P render/studio.py -- normal 1440 24
blender -b -P render/studio.py -- gulf 1440 24
blender -b -P render/studio.py -- noir 1440 24
```

O script grava as imagens em `render/`. As imagens finais receberam também redução de ruído com Open Image Denoise. A iluminação e os reflexos variam entre o visualizador e o estúdio do Blender.
