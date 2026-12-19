# RUF CTR Yellowbird 1987

Abra `dist/ruf-ctr-1987.html` no navegador. O arquivo funciona offline e inclui Three.js, as duas pinturas, toda a geometria procedural e a síntese de áudio. Use um navegador com WebGL 2 para controlar a câmera, abrir as peças e exportar modelos. Se o navegador não iniciar o renderizador, a página mostra uma galeria local com seis ângulos para cada pintura.

## Duas versões

- **Normal** abre em amarelo com rodas RUF prateadas de 17 polegadas e cinco raios. O seletor oferece mais cinco cores de rua.
- **REXY** traz o número 77 nas portas, no teto e no capô dianteiro, pintura verde com manchas, garras, retrovisores vermelhos, faróis amarelos e rodas pretas. O sorriso contorna a grade e as aberturas das luzes de neblina. Selecione essa versão e aperte **9** para ver o desenho de perto.

A carroceria segue o protótipo de 1987, com tomadas laterais de ar, aerofólio com borda preta e 2,273 m entre os eixos. A pintura REXY é uma adaptação artística do carro de corrida da AO Racing ao formato do CTR. A mecânica e os instrumentos são estilizados. Os cintos amarelos, a placa alemã, o conteúdo do porta-malas e as etiquetas de serviço são escolhas para esta versão.

## Como explorar

Arraste para girar o carro. Use a roda do mouse ou uma pinça de dois dedos para ajustar o zoom. Arraste com o botão direito ou com Shift pressionado para deslocar o enquadramento. Os ambientes Serra e Estúdio mudam a iluminação. As amostras de cor restauram a pintura de rua.

| Tecla | Ação |
| --- | --- |
| C | Voltar ao amarelo e às rodas prateadas |
| S | Alternar entre a versão normal e a REXY |
| X | Abrir ou fechar ao mesmo tempo as portas, o porta-malas e a tampa traseira |
| 1 / 2 / 3 / 4 | Ver em três quartos dianteiro, de perfil, em três quartos traseiro ou por cima |
| 5 / 6 / 7 / 8 | Ver cabine, motor traseiro, compartimento dianteiro ou bancos |
| 9 | Aproximar a câmera em frente ao para-choque |
| T | Ver o painel do motorista |
| A | Segurar para acelerar e observar a rotação e a pressão do turbo |
| Q / E | Esterçar para a esquerda ou direita. Repita para centralizar |
| L / H / U | Farol baixo, alto ou luzes de neblina |
| B / N | Segurar para acender os freios ou tocar a buzina |
| D / O / K | Portas, tampa do motor traseiro ou porta-malas dianteiro |
| V / W | Vidros laterais ou acabamento das rodas |
| Espaço | Alternar o giro automático quando o foco estiver fora dos botões |
| Setas / + / − | Orbitar, aproximar ou afastar |
| R | Restaurar a câmera dianteira, fechar as portas e tampas e centralizar a direção |
| M / F | Ocultar a interface ou entrar em tela cheia |
| P / G | Salvar PNG ou exportar GLB |

Na vista do motorista, segure A para ver os ponteiros reagirem à aceleração do motor 3.4 biturbo. A curva de pressão é ilustrativa. O som é sintetizado em Web Audio e varia de acordo com a versão. A iluminação da pista, o som e os comandos fazem parte do visualizador.

## Modelos GLB

O pacote inclui um GLB amarelo, um GLB REXY e um GLB amarelo com animação de exposição. Para gerar a mesma animação com a pintura verde, pressione S a partir da configuração inicial, depois X e, por fim, G.

O arquivo exportado pelo botão de download contém a configuração visível do carro, inclusive a cor, a posição dos vidros e o conjunto de rodas. Com ambas as portas e as duas tampas abertas, a exportação inclui a animação **RUF • CTR** de oito segundos. O clipe tem 16 canais para controlar as portas, as duas tampas, os quatro amortecedores e o deslocamento e extensão de suas hastes.

Para conferir a animação, importe o GLB de exposição em um visualizador com suporte a clipes glTF e pressione reproduzir. As pinturas externa e interna podem variar conforme a iluminação. O relevo do couro usa a extensão opcional EXT_materials_bump. Programas sem suporte a essa extensão podem mostrar o couro liso.

## Projeto TypeScript

A instalação requer Node.js e npm. Para reproduzir a compilação a partir do arquivo de projeto, abra um terminal na pasta que contém o package.json e execute os comandos abaixo.

```sh
npm ci
npm run check
npm run build
npm test
```

Os testes do visualizador verificam as prévias e os controles. Para incluir os testes de geometria, articulações, materiais e animação, extraia também o conteúdo de ruf-ctr-modelos.zip na pasta do projeto, deixando os três GLBs dentro de dist/.

### Organização

- `src/car.ts` monta os módulos. As peças estáticas são agrupadas por material, preservando os pivôs das partes móveis.
- `src/body.ts`, `canopy.ts`, `covers.ts`, `nose.ts` e `tail.ts` constroem os painéis e as superfícies por seções interpoladas. A unidade é o metro. A frente aponta para X negativo e o eixo Y é vertical.
- `src/livery.ts` desenha em Canvas os símbolos, números, faixas e grafismos. A projeção é calculada com os painéis fechados e permanece alinhada a cada malha enquanto ela se move.
- `src/wheels.ts`, `cabin.ts`, `engine.ts` e `luggage.ts` criam as rodas, o painel, as peças mecânicas e os acessórios.
- `src/light.ts` e `road.ts` geram o ambiente, o piso refletor e a iluminação.
- `src/main.ts`, `rev.ts` e `display.ts` controlam a câmera, a interação, o som e a exportação de animações.
- `posters/` contém as prévias geradas a partir do mesmo carro. O esbuild reúne a interface, o programa e as prévias no HTML final.


### Referências visuais

A [ficha do Yellowbird](https://www.ultimatecarpage.com/spec/7972/Ruf-CTR-Yellowbird.html) e a [referência de dimensões publicada pela NHTSA](https://vpic.nhtsa.dot.gov/mid/Manufacturer/ReplicaVehicleDetails/72) orientaram as proporções. A [vista do painel](https://upload.wikimedia.org/wikipedia/commons/2/2b/Ruf_CTR_Yellowbird_interior.jpg) serviu de referência para o volante e os instrumentos. A [foto do nº 77 na Speed Sport](https://speedsport.com/sports-cars/imsa/last-to-first-resurrection-for-rexy-ao-racing/) orientou os grafismos da REXY. O modelo e suas texturas são gerados em código e não dependem desses sites.
