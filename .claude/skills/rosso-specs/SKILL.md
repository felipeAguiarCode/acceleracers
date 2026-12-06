---
name: rosso-specs
description: Registrar, consultar e fechar pedidos do usuário nas specs do Rosso Coast (development/specs). Use ao receber qualquer pedido novo, ao procurar pendências ("implemente o que está aberto", "veja se falta algo") e ao concluir um pedido.
---

# Specs do Rosso Coast

Todo pedido do usuário vira uma spec **antes** de começar o trabalho, e a spec é fechada com uma nota quando ele termina. A regra é do próprio usuário: "vá salvando em specs completas tudo que eu te pedir e de tempos em tempos veja se tem alguma spec com pendência".

- Banco: `development/specs/requests.json`, com id `R###`, texto literal, tema, critérios, status e nota.
- `specs/` (índice e um arquivo por tema) é **gerado** a partir do banco. Nunca edite `specs/` à mão.
- Ferramenta: `node development/specs/specs.mjs` (Node puro, sem dependências).

## Comandos

```bash
node development/specs/specs.mjs pending              # o que está pendente ou parcial
node development/specs/specs.mjs show 286             # um pedido completo
node development/specs/specs.mjs add  <pedido.json>   # registra (status pendente) e regenera specs/
node development/specs/specs.mjs done 286 <nota.md>   # feito, com a nota do arquivo
node development/specs/specs.mjs set  286 parcial [nota.md]   # parcial, substituido, adiado, regra…
node development/specs/specs.mjs build                # só regenera specs/
```

`pedido.json` tem esta forma:

```json
{ "text": "palavras do usuário, literais", "theme": "10-pistas-e-fases", "criteria": ["critério verificável", "…"] }
```

Os textos passam por arquivos de propósito: aspas e acentos sobrevivem a qualquer shell. Escreva os arquivos com a ferramenta Write no scratchpad, nunca com heredoc do bash.

**Temas:**

| Tema | Assunto |
| --- | --- |
| `01-menus-e-telas` | Menus e telas |
| `02-direcao-fisica-controles` | Direção, física e controles |
| `03-camera-e-velocidade` | Câmera e velocidade |
| `04-efeitos-drift-e-colisao` | Efeitos de drift e colisão |
| `05-iluminacao-e-horario` | Iluminação e horário |
| `06-hud-e-pontuacao` | HUD e pontuação |
| `07-onomatopeias-e-capa` | Onomatopeias e capa |
| `08-audio` | Áudio |
| `09-carros` | Carros |
| `10-pistas-e-fases` | Pistas e fases |
| `11-sistema` | Sistema |

## Fluxo

1. **Pedido novo:** `add` com o texto literal e critérios verificáveis (o que o jogador vê, números, arquivos). Um pedido com várias partes pode ter vários critérios, ou várias specs se as partes forem independentes.
2. **Durante o trabalho:** se o usuário corrigir ou ampliar o pedido, atualize os critérios (`set` com nota) ou registre um pedido novo.
3. **Ao terminar:** `done <id> <nota.md>`. A nota, em português, diz:
   - o que mudou para o jogador;
   - os números medidos;
   - os arquivos principais;
   - os testes novos, com `npm test` N/N.
4. **Antes de encerrar a resposta:** rode `pending` e confira que nada ficou aberto sem motivo. Pedidos fixos do usuário (rodar sem som, sempre à noite…) têm o status `regra` e não contam como pendência.

## Lições

- Um pedido genérico ("implemente qualquer pendência") sem spec aberta ainda vira spec: o defeito encontrado nas capturas do pedido anterior é o trabalho (foi assim no R284).
- A nota só afirma o que foi medido ou visto. No R284, uma frase não verificada ("art déco estourava") precisou sair da documentação.
- Mantenha `docs/verification.md` em sintonia: cada R tem lá a sua entrada com antes e depois, casos, desempenho e testes (veja a skill `rosso-finish-request`).
