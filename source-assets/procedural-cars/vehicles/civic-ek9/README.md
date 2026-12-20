# Honda Civic Type R EK9 • 1999

Abra `dist/civic-ek9.html` em um navegador com WebGL 2. A cena funciona offline e tem duas opções de luz, Serra e Estúdio. Se o navegador não conseguir iniciar o 3D, você ainda poderá alternar entre as três versões e seis vistas de cada carro.

## Três versões

- **Normal** abre em Championship White com rodas brancas de 15 polegadas, bancos vermelhos e a tampa de válvulas vermelha. Os seis círculos oferecem opções de cor. Ao escolher uma delas, você volta à configuração de rua.
- **Spoon nº 95** combina amarelo e azul com capô de aparência de fibra de carbono, rodas pretas SW388 de 15 polegadas, bancos azuis, cintos amarelos e filtro de ar exposto.
- **Mugen nº 16** tem faixas vermelhas, pretas e douradas, rodas MF10 de 16 polegadas, retrovisores vermelhos, asa alta e caixa de ar com acabamento de carbono.

A base é uma interpretação 3D do hatch japonês de três portas, com volante à direita, câmbio manual e motor B16B. As duas pinturas de competição foram desenhadas para esta coleção. Os números, as marcas e a disposição das faixas são escolhas artísticas. Os acessórios são decorativos. Abra a tampa traseira para ver a bagagem na configuração de rua e os capacetes e as ferramentas nas versões de pista.

## Painel e som

Aperte **T** para ver o painel e **0** para aproximar o conta-giros. Segure **A** ou toque e segure **Acelerar**. O motor começa em 900 rpm. Aos 6.000 rpm, o timbre muda para simular a entrada do VTEC. Nas versões de pista, observe a luz verde do conta-giros auxiliar e a indicação vermelha de troca a 8.400 rpm. A simulação chega a 9.000 rpm. Solte o acelerador para voltar à marcha lenta.

A buzina e o som do motor são sintetizados localmente com Web Audio. A rotação serve para animar os instrumentos e o som enquanto o carro permanece parado.

## Uma volta pelo carro

Arraste para girar o carro. Use a roda do mouse ou uma pinça de dois dedos para ajustar o zoom. Arraste com o botão direito ou com Shift pressionado para deslocar o enquadramento. Os ambientes Serra e Estúdio mudam a iluminação.

| Tecla | Ação |
| --- | --- |
| C | Voltar ao Championship White e às rodas originais |
| S | Alternar entre Normal, Spoon e Mugen |
| Y | Ir direto para a Mugen |
| X | Alternar o modo Exposição com as duas portas, o capô e o porta-malas abertos |
| 1 / 2 / 3 / 4 | Ver em três quartos dianteiro, de perfil, em três quartos traseiro ou por cima |
| 5 / 6 / 7 / 8 | Ver cabine, motor, porta-malas ou bancos |
| 9 | Aproximar a câmera em frente ao para-choque |
| 0 | Alternar entre o conta-giros e o painel |
| T | Ver o painel do motorista |
| A | Segurar para acelerar e acompanhar a rotação no painel analógico |
| Q / E | Esterçar para a esquerda ou direita. Repita para centralizar |
| L / H / U | Farol baixo, alto ou luzes de posição |
| B / N | Segurar B para acender as luzes de freio ou apertar N para buzinar |
| I | Mostrar ou ocultar o aerofólio |
| D / O / K | Portas, capô ou porta-malas |
| V / W | Mover os vidros laterais ou alternar entre as rodas Honda, Spoon e Mugen |
| Espaço | Alternar o giro automático quando o foco estiver fora dos botões |
| Setas / + / − | Orbitar, aproximar ou afastar |
| R | Restaurar a câmera dianteira, fechar as portas e tampas e centralizar a direção |
| M / F | Ocultar a interface ou entrar em tela cheia |
| P / G | Salvar PNG ou exportar GLB |

Na câmera da cabine, as portas abrem e os vidros descem para facilitar a visão do interior. Use V para subir os vidros novamente. A câmera do motor levanta o capô, e a do porta-malas abre a tampa traseira com o vidro e a asa. Em tela sensível ao toque, os botões de direção e acelerador aparecem nas vistas correspondentes.

## Exportar o modelo

Use **P** para salvar a imagem da câmera sem a interface e **G** para exportar o carro em GLB com os materiais e as texturas embutidos. Para incluir a animação, ative o modo Exposição com **X**, espere o carro abrir e pressione **G**. As posições do volante, dos vidros e das rodas acompanham a configuração escolhida.

O pacote `civic-ek9-modelos.zip` traz seis arquivos dentro de `dist/`. Cada versão tem um GLB estático e um arquivo com o sufixo `-exposicao`. Este último inclui um clipe de oito segundos com 12 canais para as portas, o capô, a tampa traseira, a vareta dianteira e os amortecedores da tampa. No Blender ou Three.js, adicione uma iluminação de ambiente para ver os reflexos da pintura. O piso, a luz da cena, o áudio e a simulação em tempo real do painel pertencem ao visualizador HTML.

## Projeto TypeScript

A instalação requer Node.js e npm. Para reproduzir a compilação a partir do arquivo de projeto, abra um terminal na pasta que contém o package.json e execute os comandos abaixo.

```sh
npm ci
npm run check
npm run build
npm test
```

Os testes do visualizador verificam as prévias e os controles. Para incluir os testes de geometria, articulações, materiais e animação, extraia também o conteúdo de civic-ek9-modelos.zip na pasta do projeto, deixando os seis GLBs dentro de `dist/`.

### Organização

- `src/car.ts` integra as peças e preserva os pivôs dos componentes móveis.
- `src/geometry.ts` e `src/body.ts` definem os materiais e as seções da carroceria. Cada unidade corresponde a um metro. A frente aponta para X negativo e Y é o eixo vertical.
- `src/canopy.ts`, `src/front.ts` e `src/trim.ts` constroem o teto, os vidros, as portas, o capô, o porta-malas e os acabamentos.
- `src/bumper.ts`, `src/tail.ts` e `src/wheels.ts` geram os faróis, as lanternas, os para-choques, a asa e as rodas.
- `src/cabin.ts`, `src/engine.ts` e `src/cargo.ts` modelam o interior, o B16B e o conteúdo do porta-malas.
- `src/graphics.ts` desenha as pinturas com Canvas 2D e `src/livery.ts` projeta as texturas com as portas fechadas para que os grafismos acompanhem o movimento das peças.
- `src/main.ts`, `src/display.ts` e `src/rev.ts` coordenam a câmera, os controles, a animação de exposição e o áudio.
- `src/light.ts` e `src/road.ts` geram o céu, o ambiente de reflexão, o asfalto e a iluminação.
- `posters/` contém as dezoito prévias renderizadas no próprio visualizador. O script `build.mjs` reúne tudo em um arquivo HTML.

### Modelagem e desempenho

Cada carro tem cerca de 1,24 milhão de triângulos para mostrar o interior, o motor e os acessórios em close. Para exibir muitos carros simultaneamente, use cópias com menos polígonos nos planos distantes.

A geometria, os logotipos, o áudio e a iluminação são gerados em código. O arquivo HTML contém as bibliotecas necessárias. O modelo é uma interpretação visual e as medidas são aproximadas.

### Referências visuais

- [Honda Civic Type R EK9 • JDM Expo](https://jdm-expo.com/vehicle-inventory/1141-civic-type-r-ek9-sale.html)
- [Catálogo de dezembro de 1999 • Nengun](https://www.nengun.com/oem/honda/civic-type-r-ek9/civic-type-r-december-1999-brochure)
