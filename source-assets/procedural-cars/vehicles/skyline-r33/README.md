# Nissan Skyline GT-R R33 · 1997

Abra `dist/skyline-r33.html` no navegador. O arquivo inclui o visualizador Three.js, os grafismos e o som sintetizado do RB26DETT. Funciona offline. Se o navegador não iniciar a cena WebGL 2, uma galeria integrada permite alternar entre seis vistas de cada versão.

## Escolha a pintura

- **Normal** abre em Midnight Purple com acabamento perolizado e rodas prateadas de cinco raios de 17 polegadas. Há mais cinco cores na paleta.
- **400R** combina carroceria vermelha, faixas prateadas, rodas de 18 polegadas com borda polida, bancos com detalhes vermelhos e lâmina escura no aerofólio.
- **Pennzoil** tem pintura amarela e preta com o nº 23, aros de competição pretos, inscrições brancas nos pneus, cintos amarelos de quatro pontos e bancos bordados.

As três versões compartilham a geometria do GT-R BCNR33 com volante à direita, câmbio manual e o motor RB26DETT. As duas skins são interpretações das pinturas do NISMO 400R e do Pennzoil de 1998. Preservam o cofre e a carroceria do modelo de rua. A placa 33-97 é um detalhe de identificação da série de modelos.

## Uma volta pelo carro

Arraste para girar o carro. Use a roda do mouse ou uma pinça de dois dedos para ajustar o zoom. Arraste com o botão direito ou com Shift pressionado para deslocar o enquadramento. Os ambientes Serra e Estúdio mudam a iluminação.

Pressione T e segure A para ouvir a aceleração e observar a rotação e as pressões de óleo e de turbo. O carro fica parado. Ao soltar A, você ouve o alívio da pressão das turbinas e a rotação volta à marcha lenta. A buzina e o som do motor são sintetizados com Web Audio.

| Tecla | Ação |
| --- | --- |
| C | Voltar ao Midnight Purple e às rodas originais |
| S | Alternar entre Normal, 400R e Pennzoil |
| Y | Ir direto para Pennzoil |
| X | Alternar o modo Exposição com as duas portas, o capô e o porta-malas abertos |
| 1 / 2 / 3 / 4 | Ver em três quartos dianteiro, de perfil, em três quartos traseiro ou por cima |
| 5 / 6 / 7 / 8 | Ver cabine, motor, porta-malas ou bancos |
| 9 | Aproximar a câmera em frente ao para-choque |
| T | Ver o painel do motorista |
| A | Segurar para acelerar e acompanhar a rotação no painel analógico |
| Q / E | Esterçar para a esquerda ou direita. Repita para centralizar |
| L / H / U | Farol baixo, alto ou luzes de posição |
| B / N | Segurar B para acender as luzes de freio ou apertar N para buzinar |
| I | Mostrar ou ocultar o aerofólio |
| D / O / K | Portas, capô ou porta-malas |
| V / W | Mover os vidros laterais ou trocar o conjunto de rodas |
| Espaço | Alternar o giro automático quando o foco estiver fora dos botões |
| Setas / + / − | Orbitar, aproximar ou afastar |
| R | Restaurar a câmera dianteira, fechar as portas e tampas e centralizar a direção |
| M / F | Ocultar a interface ou entrar em tela cheia |
| P / G | Salvar PNG ou exportar GLB |

Na câmera da cabine, as portas abrem e os vidros descem para facilitar a visão do interior. Use V para subir os vidros novamente. A câmera do motor levanta o capô, e a do porta-malas revela uma bolsa e um estojo de ferramentas. Em tela sensível ao toque, os botões de direção e acelerador aparecem nas vistas correspondentes.

## Exportar o modelo

Use G para salvar o carro em GLB com os materiais e as texturas embutidos. Para incluir o ciclo de abertura, ative o modo Exposição com X, espere as portas e as duas tampas abrirem e pressione G. As posições do volante, dos vidros e das rodas acompanham a configuração escolhida. A iluminação do estúdio, os reflexos do piso, o áudio e os instrumentos em tempo real pertencem ao visualizador. Em um editor 3D, carregue uma iluminação de ambiente para ver os reflexos dos materiais metálicos.

O pacote `skyline-r33-modelos.zip` traz seis arquivos dentro de `dist/`. Cada pintura tem um GLB estático e um arquivo com o sufixo `-exposicao`. O segundo inclui um clipe de oito segundos com 16 canais que movimentam as portas, o capô, a tampa traseira e os quatro conjuntos de hastes telescópicas.

## Projeto TypeScript

A instalação requer Node.js e npm. Para reproduzir a compilação a partir do arquivo de projeto, abra um terminal na pasta que contém o package.json e execute os comandos abaixo.

```sh
npm ci
npm run check
npm run build
npm test
```

Os testes do visualizador verificam as prévias e os controles. Para incluir os testes de geometria, articulações, materiais e animação, extraia também o conteúdo de skyline-r33-modelos.zip na pasta do projeto, deixando os seis GLBs dentro de dist/.

### Organização

- `src/car.ts` integra as peças e preserva os pivôs dos componentes móveis.
- `src/geometry.ts` e `src/body.ts` definem os materiais e as seções da carroceria. Cada unidade corresponde a um metro. A frente aponta para X negativo e Y é o eixo vertical.
- `src/canopy.ts`, `src/front.ts`, `src/trunk.ts` e `src/trim.ts` constroem o teto, os vidros, as portas, o capô, o porta-malas e os acabamentos.
- `src/bumper.ts`, `src/tail.ts`, `src/wing.ts` e `src/wheels.ts` geram os faróis, as lanternas, os para-choques, a asa e os dois conjuntos de rodas.
- `src/cabin.ts`, `src/engine.ts` e `src/luggage.ts` modelam o interior, o RB26DETT e a bagagem.
- `src/graphics.ts` desenha as pinturas com Canvas 2D e `src/livery.ts` projeta as texturas com as portas fechadas para que os grafismos acompanhem o movimento das peças.
- `src/main.ts`, `src/display.ts` e `src/rev.ts` coordenam a câmera, os controles, a animação de exposição e o áudio.
- `src/light.ts` e `src/road.ts` geram o céu, o ambiente de reflexão, o asfalto e a iluminação.
- `posters/` contém as dezoito prévias renderizadas no próprio visualizador. O script `build.mjs` reúne tudo em um arquivo HTML.

## Referências visuais

A modelagem e os grafismos são procedurais. Estas referências orientaram as proporções da carroceria e as pinturas. O visualizador funciona sem acessar esses sites.

- [GT-R R33 em Midnight Purple](https://insider.hagerty.com/trends/sale-of-the-week-2021-08-22/)
- [NISMO e o 400R](https://www.nismo.co.jp/nismo_history/complete_car/vol_02/index.html)
- [Pennzoil NISMO GT-R nº 23 na coleção Nissan](https://www.nissan.co.jp/HERITAGE/DETAIL/190.html)

Cada GLB tem cerca de 1,04 milhão de triângulos, com detalhes para os enquadramentos próximos da cabine e do motor. Para usar vários carros simultaneamente em um jogo, considere criar malhas simplificadas para as vistas distantes.
