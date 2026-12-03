# Specs do Midnight Miami Drift (ROSSO COAST)

Todo pedido do usuário vira uma entrada numa spec, com o texto original, a data, o status e os critérios de aceite.
Processo: (1) a cada pedido novo, registrar aqui antes de implementar; (2) de tempos em tempos e sempre antes de encerrar um trabalho, revisar esta tabela e implementar tudo o que estiver ⏳ Pendente ou 🟡 Parcial; (3) ao concluir, marcar ✅ e anotar como ficou.
Pedidos enviados enquanto um trabalho estava em andamento também entram (eles ficam na fila da sessão).

| Status | Quantidade |
| --- | ---: |
| ✅ Feito | 126 |
| 🟡 Parcial | 0 |
| ⏳ Pendente | 14 |
| ↪️ Substituído | 6 |
| ⏸️ Adiado | 1 |
| 📌 Regra permanente | 1 |

## Specs por tema

| Spec | Pedidos | Abertos |
| --- | ---: | ---: |
| [Menus e telas (título, licença, montadora, car select, setup, pausa)](01-menus-e-telas.md) | 32 | R140 |
| [Direção, física, drift e controles](02-direcao-fisica-controles.md) | 9 | R139, R146 |
| [Câmera e sensação de velocidade](03-camera-e-velocidade.md) | 18 | R138, R142, R144, R147 |
| [Efeitos de drift, fumaça, faíscas, fogo e colisões](04-efeitos-drift-e-colisao.md) | 15 | R135, R136, R137, R143 |
| [Iluminação, sol e horário das fases](05-iluminacao-e-horario.md) | 6 | — |
| [HUD, pontuação, skill chain e ranking](06-hud-e-pontuacao.md) | 32 | R145, R148 |
| [Onomatopeias de mangá e foto de capa no goal](07-onomatopeias-e-capa.md) | 11 | — |
| [Áudio: motor, efeitos, menus e rádio](08-audio.md) | 5 | — |
| [Carros e modelos 3D](09-carros.md) | 11 | — |
| [Pistas, cenários, cursos e objetivos](10-pistas-e-fases.md) | 7 | R141 |
| [Sistema, desempenho e regras gerais](11-sistema.md) | 2 | — |

## Em aberto

- **R135** (⏳ Pendente, [04-efeitos-drift-e-colisao](04-efeitos-drift-e-colisao.md)): Vamos melhorar os efeitos de fumaça deixando o efeito mais refinado e saindo a partir dos pneus mesmo como nas imagens d
- **R136** (⏳ Pendente, [04-efeitos-drift-e-colisao](04-efeitos-drift-e-colisao.md)): Mandando outra referência de fumaças para deixar mais refinado no nosso game também
- **R137** (⏳ Pendente, [04-efeitos-drift-e-colisao](04-efeitos-drift-e-colisao.md)): Deixe as marcas de pneus mais parecidos com essa referência
- **R138** (⏳ Pendente, [03-camera-e-velocidade](03-camera-e-velocidade.md)): Quero implementar mais algumas coisas para melhorarmos a sensação de velocidade 
- **R139** (⏳ Pendente, [02-direcao-fisica-controles](02-direcao-fisica-controles.md)): Nos controles, ofereça vibração de diferentes níveis dependendo da ação como bater, derrapar ou até para efeitos de alta
- **R140** (⏳ Pendente, [01-menus-e-telas](01-menus-e-telas.md)): A tela de marker select está com as caixas muito apertadas, deixe carrossel o que não couber vai apertando pro lado e va
- **R141** (⏳ Pendente, [10-pistas-e-fases](10-pistas-e-fases.md)): Hoje as placas de setas nos guardrails estão todas invertidas em todas as pistas, arrume elas
- **R142** (⏳ Pendente, [03-camera-e-velocidade](03-camera-e-velocidade.md)): Quero adicionar um efeito de Camera Roll Inclinação lateral de leve da câmera durante curvas.
- **R143** (⏳ Pendente, [04-efeitos-drift-e-colisao](04-efeitos-drift-e-colisao.md)): Se precisar baixar alguma lib para desenhar melhor as fumaças baixe
- **R144** (⏳ Pendente, [03-camera-e-velocidade](03-camera-e-velocidade.md)): Quero duas novas câmeras, cada uma inspirada nas imagens em anexo 
- **R145** (⏳ Pendente, [06-hud-e-pontuacao](06-hud-e-pontuacao.md)): Na hora de combar os drift e ir surgindo os textos e ir trocando por outros use as animações como nesse vídeo 
- **R146** (⏳ Pendente, [02-direcao-fisica-controles](02-direcao-fisica-controles.md)): Crie um repo do jogo e versione antes, na sequência implemente essa spec abaixo (mas não versione)
- **R147** (⏳ Pendente, [03-camera-e-velocidade](03-camera-e-velocidade.md)): Use as linhas de efeito em anexo como referência para as linhas de efeito de alta velocidade
- **R148** (⏳ Pendente, [06-hud-e-pontuacao](06-hud-e-pontuacao.md)): No canto inferior esquerdo eu quero uma caixa de marchas (de acordo com a quantidade de marchas que aquele carro tiver, 
