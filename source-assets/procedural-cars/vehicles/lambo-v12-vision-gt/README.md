# Lamborghini Lambo V12 Vision Gran Turismo

Abra **dist/lambo-v12-vision-gt.html** no navegador. O HTML é autônomo e funciona sem internet. A cena interativa utiliza WebGL 2. Quando a aceleração gráfica está indisponível, a galeria oferece seis vistas fixas para cada acabamento.

## As três versões

- **Normal · Verde Gea**. Pintura verde acetinada, detalhes em cobre, rodas com seis aberturas hexagonais e iluminação em Y azul-clara.
- **Arancio**. Laranja metálico, grafite, rodas de raios em Y, pinças laranja, iluminação âmbar e aletas de carbono.
- **Corsa nº 63**. Pintura de competição branca, preta e verde-limão, rodas de 12 raios, defletores duplos, segundo splitter e ponte entre as duas partes da asa.

O modelo foi construído em TypeScript a partir de uma interpretação visual do conceito de 2019. As variantes Arancio e Corsa são criações próprias. Motor, suspensão, sistema de abertura e painel representam soluções ilustrativas. O som usa síntese Web Audio. A posição de exposição abre a cabine e os dois compartimentos e eleva a asa para que seja possível examinar o carro parado.

## Explorar o carro

Arraste para girar. Arraste com o botão direito para deslocar a câmera. Use a roda do mouse ou a pinça com dois dedos para aproximar. Dois cliques na cena recuperam o enquadramento inicial. Use **S** várias vezes para comparar os três carros no mesmo ângulo.

| Comando | Ação |
| --- | --- |
| S · C · Y | Alternar versões, voltar à Normal ou selecionar Corsa |
| 1 · 2 · 3 · 4 | Frente em três quartos, perfil, traseira e vista superior |
| 5 · T · 0 · 8 | Cabine aberta, visão do piloto, instrumentos e banco |
| 6 · 7 | V12 e molas da suspensão dianteira |
| 9 · J | Frente centralizada e detalhe da asa |
| X | Abrir ou fechar o conjunto em exposição |
| D · O · K | Mover a cobertura, a tampa do motor e a tampa do bico |
| Z · I | Elevar a asa ou alternar acessórios das versões especiais |
| W · V | Alternar rodas ou ocultar o vidro superior |
| Q · E | Esterçar para um lado. Repita para centralizar |
| A · N | Manter A pressionada para acelerar o V12. N aciona a buzina |
| U · L · H · B | Posição, farol baixo, farol alto e freio enquanto pressionado |
| M · F · R | Ocultar comandos, alternar tela cheia ou restaurar pose e câmera |
| P · G | Gerar PNG da cena ou GLB da configuração selecionada |

Para acompanhar a rotação no painel, pressione **T** e segure **A**. O indicador de velocidade permanece em zero. Selecione **Serra** e pressione **L** para ver os faróis refletidos na pista. As seis cores do rodapé personalizam a versão Normal.

## Código e testes

Na pasta do projeto, com Node.js e npm instalados, execute

```sh
npm ci
npm run check
npm run build
npm test
```

O processo incorpora no HTML a geometria procedural, estilos, scripts e as dezoito imagens de contingência de `posters/`. Os GLBs são opcionais. Para habilitar os testes dos seis modelos, extraia **lambo-v12-vision-gt-modelos.zip** na mesma raiz, mantendo os modelos em `dist/`, e repita `npm test`.

- `src/main.ts` configura o renderizador, as câmeras, a interface, a entrada por toque, mouse e teclado, e as exportações.
- `src/car.ts` monta os componentes, alterna materiais, aplica a direção e agrupa as superfícies fixas. `geometry.ts` e `surfaces.ts` oferecem os geradores de malhas e materiais.
- `body.ts`, `front.ts`, `pods.ts` e `tail.ts` definem a célula central, as carenagens, os faróis, o difusor e a asa.
- `power.ts`, `wheels.ts`, `cabin.ts` e `display.ts` constroem o conjunto híbrido, as rodas, o cockpit e os instrumentos. `rev.ts` gera áudio e envia rotações ao painel.
- `light.ts`, `occlusion.ts` e `road.ts` implementam o estúdio, a oclusão nos vértices e a serra.

## Modelos e imagens

O arquivo GLB guarda uma pose estática, com texturas incorporadas e sem o cenário. As peças móveis podem ser localizadas pelos nomes `Canopy`, `FrontCover`, `RearCover` e `ActiveSpoiler`. A interface e o áudio são exclusivos do HTML.

Para recriar as fotos de estúdio com os GLBs fechados, use Blender 4.3 com Cycles. O script aceita versão, largura e amostras por pixel.

```sh
blender -b -P render/studio.py -- normal 1440 24
blender -b -P render/studio.py -- arancio 1440 24
blender -b -P render/studio.py -- corsa 1440 24
```

Os arquivos são gravados em `render/`. As imagens finais de estúdio também receberam redução de ruído externa com Open Image Denoise. Iluminação e reflexos variam entre a cena WebGL e o estúdio do Blender.
