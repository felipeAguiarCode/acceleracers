# Core 01 — Glossário, políticas e unidades

## Vocabulário canônico

| Termo | Definição |
|---|---|
| Progress | Distância longitudinal acumulada na rota válida em m |
| Race rank | Posição esportiva validada pelo Race Manager |
| Gap | Progresso da referência − progresso do competidor (positivo quando atrás) |
| Leader | Competidor ativo válido com maior progresso na rota, desempate determinístico |
| Previous | Competidor ativo elegível imediatamente à frente na ordenação |
| Relative speed | Velocidade longitudinal do perseguidor − velocidade longitudinal da referência, em m/s; positivo quando aproxima |
| Dead zone | Região de distância sem auxílio novo |
| Saturation distance | Distância na qual a curva atinge 1 |
| Target intensity | Demanda de assistência [0,1] após fatores contextuais |
| Applied intensity | Estado filtrado [0,1] efetivamente autorizado |
| Momentum | Velocidade real acumulada, mantida pela física, não reserva de boost |
| Acceleration bonus | Fração adicional de capacidade de aceleração longitudinal positiva, não alteração de velocidade instantânea |
| Speed-cap bonus | Fração extra de teto de velocidade arcade, se suportada |
| Efficiency | Fração de assistência utilizável, com gates de segurança e impacto |
| Shadow mode | Calcula e registra, não aplica modificadores |

## Políticas mutuamente exclusivas

| Política | Elegíveis | Referência | Saída |
|---|---|---|---|
| OFF | Nenhum | Nenhuma | Neutra |
| BATTLE | Humanos e NPCs que não lideram, conforme allowlist | Líder + predecessor elegível | Bônus positivo apenas |
| CLASSIC_AI (opcional) | NPCs | Humano de referência | Bônus atrás, redução limitada à frente |
| PURSUIT (opcional) | Conforme papel | Distância polícia-fugitivo | Assistência assimétrica, sem negar captura |

Story não é política física: usa BATTLE ou CLASSIC_AI e, se autorizado, um diretor narrativo com orçamento compartilhado. Time Attack força OFF. Ghost com autoridade física pode usar BATTLE se explicitamente configurado, replay passivo não deve ser modificado. Só uma política ativa por sessão.

## Convenções

- m, m/s, m/s², s, frações [0,1] no domínio. km/h apenas apresentação e fixtures rotuladas. 1 m/s = 3,6 km/h.
- Tempo de simulação monotônico; pausa congela relógio. `deltaTime` em segundos.
- Progresso longitudinal é validado antes da ordenação, nunca distância euclidiana.
- Sem variação aleatória no core; se IA/trânsito usar RNG, seed e versão devem ser registrados.
- Valores de assistência não são HP reais nem percentuais do velocímetro. Exemplo: intensidade 0,5 com bônus máximo 0,30 significa capacidade de aceleração +15%, não +50% de velocidade.
