# Core 04 — Presets e parâmetros

Fonte dos valores: propostas para playtests, não valores do Maximum Tune. JSON versionado em `../config/rubberbanding.presets.json`. As chaves usam SI. Frações representam percentuais/100. Config não precisa alterar persistência de tuning dos carros.

| Parâmetro | Casual | Arcade Wangan | Competitive | Hardcore |
|---|---:|---:|---:|---:|
| Política | BATTLE | BATTLE | BATTLE | OFF |
| Zona neutra (m) | 30 | 50 | 60 | 50* |
| Saturação (m) | 300 | 450 | 500 | 450* |
| Bônus máximo aceleração | 40% | 30% | 15% | 0% |
| Bônus máximo teto | 15% | 10% | 4% | 0% |
| Subida tau (s) | 1,5 | 2 | 2,5 | 2* |
| Queda tau (s) | 2 | 3 | 3 | 3* |
| Peso do líder | 0,6 | 0,6 | 0,7 | 0,6* |
| Janela final (m) | 300 | 600 | 900 | 600* |
| Cooldown + rampa colisão | 0,5+1 | 1+2 | 1+2 | 1+2* |

*Campos válidos mas ignorados na política OFF. Todos os presets têm gates de segurança iguais por padrão. `allowExtraSpeedCap` é autorização do preset, não garantia de que o adaptador/veículo já suporta isso. MVP pode manter suporte de teto desligado em toda a build. `featureEnabled` global começa false.

### Validação de configuração

- `schemaVersion` e preset conhecidos; desconhecidos falham fechados em OFF; não carregar silenciosamente outro perfil.
- `deadZoneM >= 0`, `saturationDistanceM > deadZoneM`; taus, rampas, denominadores estritamente positivos; janela final >= 0 (0 desliga fade).
- Pesos e fatores em [0,1]; speed thresholds não negativos; closingFull > closingStart.
- Limites de projeto: maxAccelerationBonus <= 0,50, maxSpeedCapBonus <= 0,15; alterar limites só com nova decisão documentada. OFF sempre tem ambos zero.
- `minReferenceSpeedMps`, `minEligibleSpeedMps`, `maxTickS`, `epsilon` finitos; epsilon > 0 e pequeno. Config por veículo não pode ampliar teto do preset.
- Padrão `profileScale=1`, `tuningFactor=1`, `qualityFactor=1`, sem inferência automática de potência. `skillAssistEnabled=false` no MVP.

### Configuração de carro e piloto

| Tipo de perfil | Parâmetro permitido | Resultado desejado |
|---|---|---|
| Alta potência | profileScale <= 1, teto absoluto validado | Velocidade natural preservada |
| Handling | profileScale <= 1 | Melhor tempo de curva por física, não boost artificial |
| Rival iniciante | skill base existente | Menos consistência, não erro forçado |
| Rival elite | skill base existente | Melhor eficiência, mesmo orçamento de boost |

Não implementar multiplicadores adicionais de grip. Tuning de gauges só altera fator de assistência se designer definir um mapeamento explícito; não há fórmula pública de Wangan. O assist deve operar em memória por sessão, nunca sobrescrever a garagem ou save. A ordem de calibração recomendada é: física OFF, zona neutra, saturação, aceleração, curva/tempos, peso local/global, teto opcional, fade final e colisões. Alterar um parâmetro por vez e registrar seed e resultado.
