# Honda NSX Type S-Zero · NA2 · 1997

Abra **dist/nsx-s-zero-1997.html** diretamente no navegador. O carro é gerado em TypeScript e Three.js. O visualizador funciona offline e não depende de nenhum GLB externo. O modo interativo requer WebGL 2. Com a aceleração gráfica indisponível, o arquivo oferece seis imagens da própria cena.

## Pacotes

- **nsx-projeto.zip** inclui o HTML pronto, o código-fonte, a configuração de compilação, as prévias e os testes.
- **nsx-modelos.zip** traz os três modelos GLB com texturas e materiais incorporados.
- **nsx-imagens.zip** reúne 17 imagens de 1920 × 1080 pixels renderizadas pelo próprio visualizador.

Para reunir tudo, extraia os três pacotes na mesma pasta. O diretório dist receberá os modelos e as imagens ao lado do HTML.

## Explore o carro

Na configuração **Original**, a pintura é Imola Orange Pearl. Selecione **Perfil** e use **H** para erguer os faróis sem ligar as luzes. Use **L** para iluminar a pista. A opção **Circuito** aplica uma pintura branca personalizada com o número 97, rodas de seis raios em bronze e pinças vermelhas. Pressione **S** outra vez para recuperar a configuração anterior.

Em **Cabine**, selecione **Ver painel** e mantenha **Acelerar** pressionado. O ponteiro acompanha a rotação do motor. O som estéreo é sintetizado com a Web Audio API e muda de timbre em alta rotação. A faixa de 850 a 8.200 rpm é demonstrativa, com o carro parado. Use o ícone de banco ou a tecla **8** para olhar na direção dos bancos.

Escolha **Motor** para levantar o vidro e retirar a grade. Pressione **U** para ver a grade instalada. Na vista **Traseira**, selecione **Ver porta-malas** para ver o capacete e a bolsa sob a tampa com aerofólio. **Exposição** abre simultaneamente as portas, o porta-malas, o vidro traseiro e os faróis.

A carroceria, as peças mecânicas, as cores e o interior são aproximações artísticas. A configuração Circuito e os acessórios de pista são personalizações criadas para esta cena.

| Controle | Ação |
| --- | --- |
| Arrastar com o mouse ou um dedo | Girar em torno do carro |
| Roda do mouse, pinça ou teclas + e − | Ajustar o zoom |
| Arrastar com o botão direito, Shift ou dois dedos | Deslocar o enquadramento |
| 1 a 6 | Frente, perfil, traseira, topo, cabine e motor |
| 7, 8 e T | Porta-malas, bancos e painel |
| H e L | Mover os faróis e ligar ou desligar as luzes |
| D, O e K | Abrir ou fechar portas, vidro traseiro e porta-malas |
| U e V | Remover a grade do motor e baixar os vidros laterais |
| Q e E | Virar as rodas e o volante. Repita para centralizar |
| A, B e N | Acelerar, acender a luz de freio e buzinar |
| S, W e X | Alternar Circuito, rodas e Exposição |
| Espaço | Giro automático com a cena em foco |
| M, Esc e F | Ocultar controles, recuperá-los e usar tela cheia |
| R | Fechar os painéis e voltar à câmera frontal |
| P e G | Exportar imagem PNG e modelo GLB na configuração atual |

## Reutilizar o modelo

A unidade de comprimento é o metro, a frente aponta para −X e a altura usa +Y. Os eixos estão em X = ±1,265. Cada Hub_FL, Hub_FR, Hub_RL e Hub_RR contém um grupo Wheel correspondente. A roda gira em Z independentemente da pinça. O GLB original contém 833.238 triângulos. Para jogos com muitos carros, vale gerar versões simplificadas para as câmeras distantes.

Os arquivos GLB incluem somente as peças visíveis do carro. As câmeras, o cenário, os reflexos da pista, o áudio e os botões pertencem ao HTML. Use uma textura de ambiente para iluminar as superfícies metálicas em uma nova cena.

| Arquivo em dist | Conteúdo |
| --- | --- |
| nsx-s-zero-1997.glb | Configuração laranja com faróis fechados, vidros levantados e rodas BBS |
| nsx-s-zero-1997-circuito.glb | Configuração branca, faixas sobre capô e teto, vidros laterais baixados e faróis acesos |
| nsx-s-zero-1997-exposicao.glb | Pose aberta e animação de oito segundos com 12 canais, incluindo as hastes telescópicas do vidro traseiro |

Exemplo para carregar o GLB animado em um projeto Three.js servido por HTTP. Chame a função retornada a cada quadro com o tempo decorrido em segundos.

```ts
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export async function loadShowcase(scene: THREE.Scene) {
  const asset = await new GLTFLoader().loadAsync('./dist/nsx-s-zero-1997-exposicao.glb')
  scene.add(asset.scene)
  const mixer = new THREE.AnimationMixer(asset.scene)
  mixer.clipAction(asset.animations[0]).play()
  return (deltaSeconds: number) => mixer.update(deltaSeconds)
}
```

## Construir por código

O módulo de montagem usa Canvas para criar as texturas no navegador. Os painéis recebem valores de 0 a 1 para interpolar os movimentos. O esterçamento aceita valores entre −1 e 1.

```ts
import { buildNsx } from './src/car'

const model = buildNsx()
scene.add(model.car)
model.setPaint(0xf96d05, 0.384)
model.setPods(1)
model.lights(true, false)
model.openDoors(0)
model.openHood(1)
model.setScreen(false)
model.openTrunk(0)
model.setWindows(0)
model.steer(0)
model.setDisplay(850)
```

| Módulos em src | Responsabilidade |
| --- | --- |
| car.ts, geometry.ts | Construção, materiais e agrupamento das malhas |
| body.ts, canopy.ts, trim.ts | Superfícies externas, dutos, espelhos, vidros e articulações |
| front.ts, bumper.ts, deck.ts, tail.ts | Faróis, para-choques, lanternas, aerofólio e bagagem |
| wheels.ts e circuit.ts | Rodas, pneus, freios e adesivos opcionais |
| engine.ts, cabin.ts, rev.ts | V6, interior, instrumentos e áudio |
| display.ts, main.ts | Animação, câmeras, controles e exportação |
| road.ts, light.ts | Ambiente, iluminação e reflexos |

## Desenvolvimento

Com Node.js 22 ou superior e npm, execute na raiz do projeto extraído.

```sh
npm ci
npm run check
npm run build
npm test
```

A compilação recria o HTML com as imagens de posters. Os testes do HTML funcionam com o pacote de projeto. Os testes das malhas, rodas, materiais e da animação são habilitados quando os modelos estão presentes. Para atualizá-los, selecione cada configuração e exporte com **G** após completar o movimento das peças. Reponha os arquivos em dist antes de testar.

## Referências

- [Honda, apresentação do NSX de 1997](https://global.honda/content/dam/site/global-en/newsroom-new/cq_img/news/1997/02/4970206.pdf)
- [Honda, equipamentos do Type S](https://www.honda.co.jp/factbook/auto/NSX/19970206/ns97-007.html)
- [Honda, especificidades do Type S·Zero](https://www.honda.co.jp/factbook/auto/NSX/19970206/ns97-008.html)
- [GAZOO, dimensões e ficha técnica](https://gazoo.com/catalog/maker/HONDA/NSX/199009/2001369/)
