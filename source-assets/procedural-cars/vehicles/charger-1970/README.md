# Dodge Charger R/T 1970

Abra `dist/charger-1970.html` no navegador. A página funciona offline e contém o visualizador em Three.js, as duas configurações do carro, o áudio e uma galeria com seis vistas de cada versão para quando WebGL 2 estiver indisponível.

## As duas versões

O **Normal** representa um R/T com 426 HEMI, rodas Rallye de 15 polegadas, pneus com letras brancas, painel com acabamento de madeira e alavanca tipo pistol grip. O modelo começa em Hemi Orange, com a faixa preta atravessando o porta-malas e as laterais. Os seis seletores de cor mudam a pintura da versão de fábrica. Use a tecla I para revelar os quatro faróis sem os acender.

O **Toretto** foi modelado a partir do visual do Charger preto do primeiro *Velozes e Furiosos*. Tem faróis sempre expostos, pneus traseiros mais largos, rodas polidas de cinco raios, capô recortado, compressor com três borboletas e uma gaiola interna. A placa é 2JRI424. Na cabine, procure a cruz no retrovisor e a luz de troca de marcha no conta-giros extra.

Trata-se de uma interpretação artística. O motor, o painel e a mecânica foram criados por código. O cilindro e a caixa de ferramentas do porta-malas são personalizações para esta coleção.

## Como explorar

Arraste para orbitar e use a roda do mouse ou uma pinça de dois dedos para ajustar o zoom. Para mover o enquadramento, arraste com o botão direito ou com Shift pressionado. Toque duas vezes no cenário para voltar à vista inicial. Alterne entre Serra e Estúdio para comparar os reflexos.

Experimente **0** e depois segure **A**. As três borboletas do compressor e as alavancas laterais respondem à aceleração. Pressione **T** para acompanhar a rotação na cabine. O áudio do V8 e o assobio do compressor são sintetizados pelo Web Audio. A simulação mantém o carro parado.

| Tecla | Ação |
| --- | --- |
| C / Y | Selecionar Normal ou Toretto |
| S | Alternar versão |
| X | Abrir ou fechar as duas portas, o capô e a tampa traseira |
| 1 / 2 / 3 / 4 | Frente em três quartos, perfil, traseira ou topo |
| 5 / 6 / 7 / 8 | Cabine, motor, porta-malas ou bancos |
| 9 | Frente centralizada |
| 0 | Ver o compressor e selecionar Toretto. Repita para voltar à frente |
| T / A | Ver painel / segurar para acelerar |
| Q / E | Virar o volante para a esquerda ou direita. Repita para centralizar |
| I | Mover as tampas dos faróis na versão de fábrica |
| L / H / U | Farol baixo, farol alto ou lanternas |
| B / N | Segurar para frear ou tocar a buzina |
| D / O / K | Abrir e fechar as portas, o capô ou a tampa traseira |
| V / W | Mover os vidros ou alternar rodas |
| Espaço | Ligar ou desligar o giro automático com o foco na cena |
| Setas / + / − | Orbitar, aproximar ou afastar |
| R | Voltar à frente, fechar portas e tampas, desligar luzes e centralizar direção |
| M / F | Ocultar os controles ou entrar em tela cheia |
| P / G | Baixar imagem PNG ou exportar modelo GLB |

## Modelos e animação

Pressione **G** para salvar a configuração atual em GLB. Para incluir o ciclo de abertura, ative **X**, aguarde a abertura das portas e tampas e pressione **G**. A iluminação de ambiente, o piso com reflexos, as câmeras, o áudio e a resposta ao acelerador são recursos do HTML. Ao importar o GLB em um editor 3D, use um ambiente iluminado para realçar os cromados.

O pacote `charger-1970-modelos.zip` contém dois modelos estáticos e dois com sufixo `-exposicao`. Os animados trazem um clipe de oito segundos. As quatro articulações principais e os quatro braços do capô usam 16 canais de animação. A versão de fábrica inclui mais quatro canais para as tampas dos faróis. Cada GLB tem cerca de 1,33 milhão de triângulos e todas as texturas incorporadas. Para exibir muitos carros, crie níveis de detalhe simplificados para as câmeras distantes.

## Desenvolvimento

Use Node.js com npm. Extraia o projeto e abra o terminal na pasta que contém `package.json`. Para incluir a validação dos modelos, extraia o pacote de GLBs nessa mesma pasta. Os quatro modelos ficarão ao lado do HTML em `dist/`.

```sh
npm ci
npm run check
npm run build
npm test
```

- `src/car.ts` monta o veículo, muda os equipamentos das versões e agrupa componentes fixos por material.
- `src/geometry.ts`, `body.ts`, `canopy.ts` e `trim.ts` definem os perfis, a carroceria, os vidros e os acabamentos. A unidade é o metro. A frente fica em X negativo, com Y para cima.
- `src/nose.ts`, `tail.ts` e `wheels.ts` criam as grades, os para-choques, os faróis, as lanternas e os conjuntos de rodas.
- `src/engine.ts` e `hood.ts` geram o V8, a admissão, a transmissão por correia e as duas versões de capô.
- `src/cabin.ts`, `cargo.ts` e `trunk.ts` modelam a cabine, os instrumentos, o porta-malas e os acessórios.
- `src/main.ts`, `display.ts` e `rev.ts` coordenam as câmeras, a animação, a exportação, o som e a rotação do motor.
- `src/light.ts` e `road.ts` geram a iluminação e os cenários. `build.mjs` incorpora os módulos, os estilos e as 12 imagens de reserva em um único HTML.

## Referências visuais

- [Vista da versão de fábrica · Autoevolution](https://www.autoevolution.com/news/this-1970-dodge-charger-r-t-is-vintage-detroit-metal-in-tip-top-shape-143569.html)
- [Charger de cinema · Volo Museum](https://www.volocars.com/the-attraction/vehicles/14973/1970-dodge-charger)
- [Placas de cena · Propstore](https://propstore.com/product/fast-and-the-furious-the-2001/lot-719-set-of-three-dominic-toretto-vin-diesel-license-plates/)

O visualizador desenha as peças e as texturas localmente e dispensa conexão com esses sites.
