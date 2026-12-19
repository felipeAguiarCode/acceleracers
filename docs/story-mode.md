# Story Mode · Black List

Entre em **MODE SELECT → STORY** e escolha **Nova campanha**. A garagem inicial usa a Ferrari F40, a Nissan Skyline GT-R R34 G87 e o Toyota Sprinter Trueno GT-APEX do catálogo. O carro escolhido fica vinculado ao piloto da campanha. A próxima entrada oferece **Continuar campanha**. Os capítulos principais, as histórias complementares, a oficina e o Tuning Card ficam no hub.

Em **Episódios da campanha**, a faixa superior escolhe o capítulo e a grade inferior mostra os retratos dos rivais disponíveis e dos que você já venceu. Os confrontos bloqueados aparecem com um **?** e mostram os requisitos no painel ao lado do mapa. Use **←/→** para selecionar um episódio e **↓** ou **Confirmar** para passar aos rivais. **Q/E** ou os botões de ombro trocam de episódio a partir de qualquer faixa. A mesma organização vale para histórias complementares e Endless Midnight.

## Integração

| Área | Implementação |
| --- | --- |
| Entrada, controles e apresentação | O menu de arcade encaminha os mesmos eventos de teclado e controle para `src/ui/storyHub.ts`. O showroom usa a vaga 3D existente. Retratos, fotos de pista e miniaturas vêm dos módulos de rostos e do catálogo. |
| Catálogo e narrativa | `src/battle/story.ts` e `src/battle/storyScript.ts` vinculam 100 episódios principais, 36 extras e 10 reencontros a IDs existentes. O validador verifica pistas, carros, rivais, diálogos e a ordem das dependências. O primeiro confronto reutiliza Mercant Man na C1 Inner. |
| Corridas e rivais | Os encontros usam o duelo Point-to-Point, a IA, os níveis de dificuldade, o rádio e os cursos de tráfego existentes. Um carro alternativo é aplicado à cópia do rival para aquele encontro. As falas de campanha e a memória usada em corrida são locais ao Story. |
| Tuning | A sessão deriva uma cópia do carro original. Power chega a +24% de aceleração e +12% de velocidade, com retorno decrescente. Handling chega a +12% no multiplicador de aderência do duelo. A potência em cv usa o catálogo como referência. Cada rival tem suas próprias barras de Power e Handling, definidas pelo episódio e pelo estilo de pilotagem. O [nivelamento dos duelos](battle-balance.md) usa os carros de fábrica como ponto de partida. |
| Pinturas e aura | Dress-up usa a paleta disponível para o carro. A pintura de corrida é local à instância renderizada e a prévia usa o showroom. Os marcos concedem títulos e indicam aura no Tuning Card. Rodas, adesivos e kits são substituídos por pinturas compatíveis ou recompensas de título dos arcos. |
| Distância | O odômetro integra a velocidade em km/h a cada passo fixo do duelo e persiste metros em corridas concluídas. Pausa, largada, câmera de colisão, teleporte e abandono ficam fora do cálculo persistido. |
| Save | `src/battle/storySave.ts` grava `rosso-story-v2-<piloto>` em uma operação de armazenamento, com campanha, sessão ativa, resultado e recibo. A sessão começa no verde. Uma interrupção recuperada conta como abandono. O erro de gravação no resultado permite tentar de novo antes de sair. Reset exige confirmação e mantém um backup. |
| Histórico anterior | O contador de 0 a 9 da campanha anterior fica preservado e aparece na entrada do Story. Os episódios da Black List têm uma progressão própria, pois o contador antigo não identifica as novas corridas. |
| Retorno ao Arcade | A saída do duelo restaura carro, pista, curso, câmbio, dificuldade e rival locais. Recompensas e vitórias Story ficam no próprio perfil. |

A curva mecânica é de 100, 50, 10 ou 5 TP por vitória, conforme a fase. Replays usam a faixa atual. A recuperação da fase anterior usa a taxa mais alta até liquidar a diferença e descarta o excedente dessa taxa ao alcançar seu teto. Pontos já conquistados ficam pendentes até a escolha na oficina. A troca de alocação vale para a próxima sessão.

## Rivais da campanha

| Card inicial | Rival |
| --- | --- |
| #10 | Mafuni |
| #9 | Slow Burn |
| #8 | Requiem |
| #7 | Redline |
| #6 | Nana F. |
| #5 | Silver Eye |
| #4 | Agent Nitro |
| #3 | Racer V |
| #2 | Ivory Don |
| #1 | Nameless Leader |

Mercant Man, Blue Chip, Straight A, Bancho Blaze e Golden Hour são os cinco recorrentes principais. Os encontros consultam o mesmo registro que fornece nomes, retratos, expressões, carros e perfis ao seletor Arcade. As poses, pinturas e falas da prévia são compostas no Story.

## Verificação

- `npm run build` monta a distribuição.
- `npm run typecheck` verifica os tipos.
- `npm test` inclui a simulação dos 100 episódios com cada carro inicial, progressão paralela, replays, quadro, perda de partida, save e isolamento de configuração.
- `node development/headless/run.mjs story --serve --mute` percorre a entrada, a seleção inicial, o bloqueio do episódio 5, o briefing, a corrida, o resultado, o upgrade, a retomada do save e o retorno a Time Attack.
- `node development/headless/run.mjs story --serve --mute --w=1024 --h=768 --briefOnly=true` confere a entrada e o briefing em 4:3.

O balanceamento da campanha completa foi simulado por estado. O teste de navegador cobre um percurso representativo, sem medir ainda taxas de vitória por capítulo com jogadores ou comparar todos os estágios de tuning em todas as pistas.
