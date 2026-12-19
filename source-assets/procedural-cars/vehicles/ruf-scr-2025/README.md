# RUF SCR 2025

Abra `dist/ruf-scr-2025.html` no navegador. O arquivo funciona offline e inclui Three.js, a geometria procedural, a síntese de áudio e as três pinturas. Use um navegador com WebGL 2 para controlar a câmera, manipular as peças e exportar modelos. Se o navegador não iniciar o renderizador, a página mostra uma galeria local com seis ângulos para cada pintura.

## Três versões

- **Normal** abre em verde com rodas prateadas de cinco raios. O seletor de cores oferece outras cinco pinturas de rua.
- **Gulf** usa azul-claro, uma faixa central laranja com contorno azul-marinho, círculos brancos com o número 6 e rodas douradas.
- **Castrol** combina branco, verde e vermelho com o número 36. Os grafismos acompanham o movimento das tampas e das portas.

As versões Gulf e Castrol são propostas gráficas personalizadas para este modelo. O interior em couro conhaque, o tecido xadrez verde, a placa alemã fictícia e as malas foram escolhidos para esta interpretação. As medidas seguem as proporções de referência do SCR, com 2,342 m de entre-eixos. A visualização é estilizada, com detalhes mecânicos simplificados.

## Como explorar

Arraste para girar o carro. Use a roda do mouse ou uma pinça de dois dedos para ajustar o zoom. Arraste com o botão direito ou com Shift pressionado para deslocar o enquadramento. Os ambientes Serra e Estúdio mudam a iluminação. As amostras de cor restauram a pintura de rua.

| Tecla | Ação |
| --- | --- |
| C | Voltar ao verde e às rodas prateadas |
| S / J | Alternar a pintura Gulf ou Castrol |
| X | Abrir ou fechar ao mesmo tempo as portas, o porta-malas e a tampa traseira |
| 1 / 2 / 3 / 4 | Ver de frente, de perfil, por trás ou por cima |
| 5 / 6 / 7 / 8 | Ver cabine, motor traseiro, compartimento dianteiro ou bancos |
| T | Ver o painel do motorista |
| A | Segurar para acelerar e observar a rotação e a pressão do óleo |
| Q / E | Esterçar para a esquerda ou direita. Repita para centralizar |
| L / H / U | Farol baixo, alto ou luzes diurnas |
| B / N | Segurar para acender os freios ou tocar a buzina |
| D / O / K | Portas, tampa do motor traseiro ou porta-malas dianteiro |
| V / W | Vidros laterais ou acabamento das rodas |
| Espaço | Alternar o giro automático quando o foco estiver fora dos botões |
| Setas / + / − | Orbitar, aproximar ou afastar |
| R | Restaurar a câmera dianteira, fechar as portas e tampas e centralizar a direção |
| M / F | Ocultar a interface ou entrar em tela cheia |
| P / G | Salvar PNG ou exportar GLB |

O motor responde ao acelerador em ponto morto. O som é sintetizado em Web Audio e varia de acordo com a versão. A iluminação da pista, o som e os comandos fazem parte do visualizador.

## Modelos GLB

O arquivo exportado pelo botão de download contém a configuração visível do carro, inclusive a cor, a posição dos vidros e o conjunto de rodas. Com ambas as portas e as duas tampas abertas, a exportação inclui a animação **RUF • SCR** de oito segundos. O clipe tem 16 canais para controlar as portas, as duas tampas, os quatro amortecedores e o deslocamento e extensão de suas hastes.

Para conferir a animação, importe o GLB de exposição em um visualizador com suporte a clipes glTF e pressione reproduzir. As pinturas externa e interna podem variar conforme a iluminação. O relevo do couro usa a extensão opcional EXT_materials_bump. Programas sem suporte a essa extensão podem mostrar o couro liso.

## Projeto TypeScript

A instalação requer Node.js e npm. Para reproduzir a compilação a partir do arquivo de projeto, abra um terminal na pasta que contém o package.json e execute os comandos abaixo.

```sh
npm ci
npm run check
npm run build
npm test
```

Os testes do visualizador verificam as prévias e os controles. Para incluir os testes de geometria, articulações, materiais e animação, extraia também o conteúdo de ruf-scr-modelos.zip na pasta do projeto, deixando os quatro GLBs dentro de dist/.

### Organização

- `src/car.ts` monta os módulos. As peças estáticas são agrupadas por material, preservando os pivôs das partes móveis.
- `src/body.ts`, `canopy.ts`, `covers.ts`, `nose.ts` e `tail.ts` constroem os painéis e as superfícies por seções interpoladas. A unidade é o metro. A frente aponta para X negativo e o eixo Y é vertical.
- `src/livery.ts` desenha em Canvas os símbolos, números, faixas e grafismos. A projeção é calculada com os painéis fechados e permanece alinhada a cada malha enquanto ela se move.
- `src/wheels.ts`, `cabin.ts`, `engine.ts` e `luggage.ts` criam as rodas, o painel, as peças mecânicas e os acessórios.
- `src/light.ts` e `road.ts` geram o ambiente, o piso refletor e a iluminação.
- `src/main.ts`, `rev.ts` e `display.ts` controlam a câmera, a interação, o som e a exportação de animações.
- `posters/` contém as prévias geradas a partir do mesmo carro. O esbuild reúne a interface, o programa e as prévias no HTML final.

### Referências

Usei a [ficha do SCR publicada pela RUF no Japão](https://www.ruf-web.co.jp/com/SCR/) e a [apresentação da RUF North America](https://rufnorthamerica.com/scr/) para as proporções e a configuração mecânica. As [fotos da RUF no Reino Unido](https://www.rufautomobile.co.uk/new-scr) orientaram a silhueta.
