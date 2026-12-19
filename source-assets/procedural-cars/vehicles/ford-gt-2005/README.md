# Ford GT · 2005

Abra **dist/ford-gt-2005.html** diretamente no navegador. O visualizador gera o carro com TypeScript e Three.js, funciona offline e inclui tudo que precisa para a apresentação. Com WebGL 2, é possível girar, aproximar e personalizar o modelo. Sem aceleração gráfica, o HTML oferece 14 imagens incorporadas com as três pinturas, a cabine e o motor.

## As três pinturas

| Opção | Tecla | Acabamento inicial |
| --- | --- | --- |
| Normal | C | Mark IV Red liso, sem adesivos |
| Gulf | S | Azul-claro, laranja, círculos brancos e número 6 |
| Duas faixas | J | Midnight Blue com duas faixas brancas do para-choque dianteiro ao traseiro e grafismos laterais Ford GT |

O carro de referência é o Ford GT de 2005. A pintura Gulf é uma interpretação da Heritage Edition de 2006 aplicada à mesma carroceria. As dimensões, cores, peças e sons são aproximações para visualização.

Para criar outra combinação, escolha **Duas faixas** e clique em uma das seis cores. Em branco, prata ou amarelo, as faixas passam para azul-escuro. Nas outras cores, elas ficam brancas. A opção Gulf tem paleta própria. Escolher uma cor durante a exibição da Gulf muda o acabamento para Normal. Clique novamente em uma versão para recuperar a pintura padrão. Os botões preservam a posição da câmera e a abertura das portas.

## Uma volta pelo carro

Use a câmera **Topo** para conferir os desenhos. Abra as portas com **D** para acompanhar o movimento dos recortes do teto. Selecione **Motor** para levantar a tampa traseira e ver o V8 com compressor entre os dois cabeçotes azuis. Pressione **7** para ver a bolsa sob o capô dianteiro.

Na opção **Cabine**, clique em **Ver painel**. Segure **Acelerar** e observe o conta-giros, o indicador de pressão do compressor e o manômetro de óleo. O áudio estéreo é sintetizado em tempo real com a Web Audio API. A demonstração de acelerador com o carro parado usa uma faixa de 800 a 6.500 rpm.

| Controle | Ação |
| --- | --- |
| Arrastar com o mouse ou um dedo | Girar a câmera |
| Roda do mouse, gesto de pinça ou teclas + e − | Aproximar e afastar |
| Arrastar com botão direito, Shift ou dois dedos | Deslocar o enquadramento |
| 1 a 6 | Frente, perfil, traseira, topo, cabine e motor |
| 7, 8 e T | Porta-malas dianteiro, bancos e painel |
| D, O e K | Portas, tampa do motor e capô dianteiro |
| X | Abrir ou fechar o carro para exposição |
| W e V | Alternar rodas e mover os vidros |
| L, H e U | Faróis baixos, altos e de neblina |
| A, B e N | Acelerar, acender luzes de freio e buzinar |
| Q e E | Esterçar o volante e as rodas. Repita para centralizar |
| Espaço com a cena em foco | Giro automático |
| F, M e Esc | Tela cheia, alternar a interface e recuperar os controles |
| R | Fechar o carro e centralizar direção e câmera |
| P | Salvar uma imagem PNG sem a interface |
| G | Exportar o modelo GLB na configuração atual |

## Arquivos

Extraia os pacotes na mesma pasta para reunir os arquivos em **dist**.

- **ford-gt-projeto.zip** contém o HTML pronto, as prévias, o código-fonte e os testes.
- **ford-gt-modelos.zip** contém quatro GLBs com texturas incorporadas. Há um modelo fechado para cada pintura e um vermelho de exposição com animação de oito segundos. Para gerar a animação em outra pintura, escolha a versão no HTML, pressione X, aguarde a abertura e pressione G.
- **ford-gt-imagens.zip** reúne 20 imagens em 1920 × 1080 obtidas da cena.

O áudio, os controles, as câmeras e os ambientes de serra e estúdio pertencem ao visualizador. Para ver os reflexos em outro aplicativo, adicione iluminação de ambiente à cena importada.

## Compilação e testes

Use Node.js 22 ou superior com npm. A instalação inicial das dependências de desenvolvimento requer acesso ao registro npm.

```sh
npm ci
npm run check
npm run build
npm test
```

O build atualiza o HTML e preserva os modelos e as imagens. Dois testes verificam o visualizador isolado. Extraia os modelos na raiz do projeto para executar a suíte completa. Os testes adicionais verificam as pinturas, a hierarquia, as dimensões dos eixos, as articulações, a animação e o contato dos quatro pneus com o chão em cada GLB.

### Modelo

A unidade é o metro, a origem fica no chão entre os eixos e a distância entre eixos é 2,71 m. A frente aponta para −X, o teto para +Y e o lado esquerdo para +Z. O modelo inclui os pivôs Door_L, Door_R, FrontHood e Clamshell. Nos conjuntos Hub_FL, Hub_FR, Hub_RL e Hub_RR, os filhos Wheel_FL, Wheel_FR, Wheel_RL e Wheel_RR giram independentemente das pinças.

**src/car.ts** monta a hierarquia. Os perfis e superfícies estão em shape, body, nose, canopy, deck e tail. O módulo livery desenha os grafismos em Canvas e calcula coordenadas UV com a carroceria fechada. As texturas acompanham as peças articuladas. Os módulos cabin, engine, wheels e frunk modelam a cabine, o motor, as rodas e o bagageiro. O arquivo display cria a animação e rev sintetiza o som. O módulo main controla a cena, as câmeras e a exportação.

### Referências visuais e técnicas

- [Manual do Ford GT 2005](https://www.fordservicecontent.com/Ford_Content/Catalog/owner_information/2005-Ford-GT-Owners-Manual-version-1_om_EN-US_05_2004.pdf)
- [Ford GT em Mark IV Red](https://www.canepa.com/photo-gallery/2005-ford-gt7481/)
- [Heritage Edition com o número 6](https://barrettjacksoncdn.azureedge.net/staging/Content/Pages/InventoryDetails/213435.html)
- [Ford GT azul com duas faixas](https://www.westcoastexoticcars.com/used-vehicle-2005-ford-gt-c-610/)
