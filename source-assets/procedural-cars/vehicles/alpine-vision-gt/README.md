# Alpine Vision GT · série de estúdio

Abra `dist/alpine-vision-gt.html` em um navegador com WebGL 2. A malha, as texturas, os reflexos e os controles são gerados localmente. O HTML funciona sozinho e pode ser copiado para outro computador. Se o navegador não iniciar o WebGL, ele mostra seis vistas fixas de cada versão. O modo de imagens permite trocar a câmera e a versão.

## Versões

| Versão | Acabamento | O que muda |
| --- | --- | --- |
| Normal nº 05 | Branco pérola e azul | Rodas de quatro raios recortados e assinatura circular dos faróis |
| Gulf nº 36 | Azul-claro e laranja | Rodas com raios em pares, faróis em X e uma aleta de cada lado na dianteira |
| Noir nº 75 | Grafite e cobre | Rodas de turbina, aletas duplas e acabamento cobre |

A Gulf e a Noir são criações para esta série. O conjunto mecânico, a abertura dos painéis e o cockpit são interpretações visuais. A geometria é construída em TypeScript, sem carregar um modelo 3D externo. O som é sintetizado.

## Exploração

Arraste o carro para girar. Use a roda do mouse ou a pinça de dois dedos para aproximar. Clique duas vezes no carro para recuperar a vista inicial. Selecione uma das seis amostras de tinta para personalizar a versão Normal.

| Teclas | Ação |
| --- | --- |
| S, C, Y | Alternar entre as três versões, voltar à Normal ou selecionar a Noir |
| 1, 2, 3, 4 | Três quartos dianteiro, perfil, traseira e vista superior |
| 5, 6, 7, 8, 9 | Cockpit, V8, suspensão dianteira, banco e vista frontal |
| T, 0, J | Visão do piloto, instrumentos e aleta superior |
| D, O, K | Acesso ao cockpit, tampa do V8 e tampa da suspensão |
| Z, X | Abrir os aerofreios ou alternar o conjunto de exposição |
| I, V, W | Alternar a aleta superior, a bolha do cockpit e o jogo de rodas |
| Q, E | Esterçar as rodas e o volante. Repita a tecla para centralizar |
| L, H, U, B | Farol baixo, alto, luzes de posição e freio enquanto a tecla estiver pressionada |
| A, N | Segurar para acelerar o som do motor ou tocar a buzina |
| Setas, +, − | Girar a câmera e ajustar o zoom |
| Espaço, R | Recuperar a vista inicial ou também fechar os painéis, centralizar a direção e apagar as luzes |
| M, Esc, F | Ocultar os controles, exibi-los ou alternar a tela cheia |
| P, G | Salvar uma foto em PNG sem os controles ou exportar o carro atual em GLB |

Para comparar os aerofreios, pressione **3** e depois **Z**. Para uma foto do motor, pressione **6** e depois **P**. Os botões Serra e Estúdio mudam ambiente e iluminação.

## Projeto

Use Node.js 22 ou mais recente com npm. Execute na raiz do projeto.

```sh
npm ci
npm run check
npm run build
npm test
```

O empacotador incorpora o JavaScript, o CSS, as licenças e as 18 prévias WebP no arquivo de saída. Para executar também os testes dos seis GLBs, extraia `alpine-vision-gt-modelos.zip` na raiz do projeto, preservando a pasta `dist`, e repita `npm test`.

- `src/car.ts` monta os subconjuntos, coordena os acabamentos e agrupa malhas.
- `src/profile.ts`, `src/body.ts`, `src/deck.ts`, `src/front.ts` e `src/tail.ts` constroem o exterior, os canais laterais e os painéis móveis.
- `src/cabin.ts`, `src/display.ts`, `src/engine.ts`, `src/suspension.ts` e `src/wheels.ts` detalham o interior e a mecânica.
- `src/brand.ts` e `src/graphics.ts` desenham emblemas, números e faixas.
- `src/geometry.ts`, `src/occlusion.ts`, `src/light.ts` e `src/road.ts` tratam de superfícies, materiais, sombras e ambiente.
- `src/main.ts` controla as câmeras, a configuração e as exportações. `src/rev.ts` produz o áudio.

## Uso dos modelos

O pacote de modelos contém dois GLBs estáticos por versão. O sufixo `-exposicao` indica que o acesso ao cockpit, as duas tampas e os dois aerofreios estão abertos. Os GLBs incluem materiais e texturas. Cenário, interface e som ficam no visualizador. As rodas, os cubos, os aerofreios e os painéis têm nós separados. A unidade de trabalho é o metro, com Y para cima e a frente em −X.

Para gerar uma imagem com iluminação de estúdio, use o Blender em segundo plano, a partir da raiz, depois de extrair os modelos.

```sh
blender -b -P render/studio.py -- normal 1440 20
blender -b -P render/studio.py -- gulf 1440 20
blender -b -P render/studio.py -- noir 1440 20
```

A saída é gravada em `render/`. Os dois últimos argumentos definem a largura em pixels e o número de amostras do Cycles. Para as imagens de estúdio entregues, também usei o Open Image Denoise na etapa final.
