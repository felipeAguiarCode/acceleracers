---
name: rosso-new-car
description: Integrar carros originais da Garagem procedural ao Rosso Coast com carregamento sob demanda, variantes, animações e acerto de corrida.
---

# Adicionar um carro

O Evo VI do Haruna é a referência. Em `C:/apps/coast/Haruna/src/evo.js`, confira a carroceria, a geometria reutilizada nas rodas e o controle independente de luzes. Em `src/scene.js`, veja como o jogo constrói somente os carros em uso e reaproveita o jogador e o rival nos reinícios.

## Fonte e cadastro

1. Identifique geração, chassi, acabamento e especificações na fonte. Use a fábrica correspondente em `C:/apps/coast/asset-cars/assets-cars/<id>`. Registre autoria e revisão. Para material de terceiros, siga a skill `rosso-assets-licensing`.
2. Copie `car.json`, os módulos originais de `src` e suas dependências compartilhadas em `source-assets/procedural-cars`. Preserve a geometria, as texturas, o acabamento, a hierarquia e os jogos de rodas autorais. O adaptador de build liga a especificação do visualizador aos controles do Rosso em memória.
3. Cadastre a ficha em `src/content/proceduralGarage.ts`. Use o ID da fonte, as dimensões e marchas do carro e um som do mesmo tipo de motor. Atualize `dist/assets/vehicle-credits.json`, `dist/assets/VEHICLE_CREDITS.txt` e a procedência em `source-assets/procedural-cars/SOURCE.md`.

## Integração

- Carregue o módulo sob demanda. Dê a cada carro ativo seu próprio estado de pintura e movimento, reaproveite instâncias nos reinícios e libere recursos na troca. Preserve os materiais PBR com a iluminação Ultra da pista.
- Monte o grupo externo para orientar a frente de −X para +Z. Preserve o esterço dos `Hub_*`, o giro dos `Wheel_*` em Z e as pinças junto aos cubos. Refaça as referências ao trocar o conjunto autoral de rodas. Use a suspensão visual do Rosso para o shake.
- Cadastre as edições e opcionais em `src/content/vehicleSetup.ts`. O fluxo do seletor é carro, variante e cor. Use as paletas originais, incluindo decalques e pinturas em dois tons. Conecte cada peça articulada ao controle de ações do carro e os movimentos de condução à telemetria. No joystick, as ações usam L3 mais um botão da tabela.
- Meça lentes, lanternas e saídas de escape no espaço autoral e registre em `src/content/proceduralOptics.ts`. Nos escamoteáveis, marque o pivô e a posição local da lente. Confira os fachos, os freios e a chama nas posições reais durante a corrida.

## Validação

1. Rode `npm run build`, `node scripts/car-palettes.mjs`, `npm run typecheck` e `npm test`. Calibre a reta e a curva padronizadas, em câmbio manual e automático. Compare o tempo até 200 km/h, velocidade final e estabilidade com os carros da garagem.
2. Gere o retrato com `node development/headless/run.mjs car-portraits --serve --cars=<id>`. Confira pintura, variantes, os quatro cubos e as peças articuladas na garagem e na pista. Teste as ações com teclado, controle e toque.
3. Meça tempo até o primeiro quadro, FPS e memória em Ultra no duelo e na corrida de quatro carros. Confira a liberação dos recursos ao alternar a garagem e o reaproveitamento nos reinícios.
4. Depois do balanceamento, registre o carro nos rivais adequados e revise fichas, falas, cenas e fotos afetadas. Confira o mesmo modelo no carrossel e na corrida.
