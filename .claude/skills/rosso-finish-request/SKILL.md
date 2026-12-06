---
name: rosso-finish-request
description: Fechar um pedido do Rosso Coast — checagens (tsc, testes, build, headless), documentação (README, docs/verification.md, créditos), memória, spec marcada como feita e o relatório final em português. Use ao terminar qualquer implementação no projeto, antes de responder ao usuário.
---

# Fechar um pedido

Siga a ordem. Não pule etapas: o usuário pediu "implemente até não ter mais nenhuma pendência".

## 1. Checagens

```bash
npx tsc --noEmit -p .
npm test                      # anote N/N
npm run build
node development/headless/run.mjs smoke --serve    # e o cenário da mudança (skill rosso-headless-test)
```

- **Mudança visual:** veja as capturas antes e depois, no mesmo ponto e com a mesma câmera.
- **Mudança de desempenho possível:** meça o FPS e compare com a costa no mesmo momento.
- **Erros de console:** zero.
- **Nada muda para o jogador sem ter sido pedido.** O handling arcade, as chaves `rosso-*`, `__rossoCoast` e `ROSSO_PORT` ficam como estão.

## 2. Documentação

- **README:**
  - a seção da funcionalidade;
  - a tabela de comandos, se surgiu ferramenta;
  - a tabela "Organização", se surgiu pasta ou módulo.
- **`docs/verification.md`:** a entrada `## R### · título (data)` com:
  - o pedido literal;
  - antes e depois, com números;
  - os casos testados;
  - desempenho;
  - console;
  - testes, com `npm test` N/N, tsc e build.
- **Créditos e licenças:** se entrou asset novo, veja a skill `rosso-assets-licensing`.
- **Técnica de otimização (R297):** toda técnica nova de desempenho, memória, carregamento, física ou tráfego ganha, no mesmo pedido, o seu `.docs/technical/<tecnica>.md` e uma linha no índice `.docs/technical/README.md`, na área certa e com o pedido de origem. O arquivo tem as seções O problema, A técnica, Como está no jogo, Números, Como verificar e Limites. Mudou uma técnica que já tem arquivo? Atualize o arquivo. Só entram números medidos, os mesmos do `docs/verification.md`.

## 3. Memória

Atualize a memória do projeto só quando surgir uma preferência ou decisão do usuário que não esteja no código: um arquivo por fato, mais a linha no `MEMORY.md`. Não grave o que o repositório já registra.

## 4. Spec

1. Escreva `nota.md` com a ferramenta Write no scratchpad, em português. A nota diz:
   - o que mudou;
   - os números;
   - os arquivos;
   - os testes.
2. Rode, em sequência:

```bash
node development/specs/specs.mjs done <id> <nota.md>
node development/specs/specs.mjs pending          # deve mostrar só o que de fato ficou aberto
```

## 5. Relatório ao usuário

- **Em português.** Curto, com o que mudou para ele, os números que importam e as verificações (tsc, testes N/N, build, headless sem som).
- **Arquivos do scratchpad** com o caminho absoluto completo.
- **Sem perguntas e sem oferecer próximos passos** no final.
- **Algo não verificado ou que falhou:** diga claramente, com o motivo.
- **Não faça commit sem pedido.** O repositório tem remoto privado no GitHub (`origin`, felipeAguiarCode/rosso-coast). A `main` é a única fonte de verdade (R356). Quando o usuário pedir commit: commit de tudo numa branch de trabalho (sem `.env` nem `.claude/settings.local.json`), merge na `main`, push da `main` e remoção da branch mesclada, local e no GitHub. A aprovação de um commit não vale para o trabalho seguinte.

## Lições dos pedidos anteriores

- **R297, técnicas documentadas:** a pasta é `.docs/technical/`, com o ponto, escolhida pelo usuário. Antes de afirmar um número num arquivo dela, ache a medição (log, `development/output/…`, `docs/verification.md`). No R297, um "61–72 MB" sem medição virou "61–66 MB", o valor medido.
- **R296, ferramentas de apoio:** toda ferramenta para algo repetitivo (medição, geração, conversão, teste em lote) fica numa subpasta de `development/` e entra no `development/README.md`. Não use a raiz, `scripts/` nem o scratchpad. O scratchpad serve só para arquivos de uma vez, como notas e scripts de edição.
- **R295, fim de linha:** no Windows, o Python em modo texto (`io.open(p, 'w')`) grava CRLF e converte o arquivo inteiro. O `git diff` não acusa, por causa do `core.autocrlf`, mas os testes que procuram trechos do `src/main.ts` com `
` quebram. Nos scripts de edição, use `newline=''` para ler e para gravar. Para conferir, conte `
` em binário: o `grep $'$'` do Git Bash não é confiável.
- **R295, mudança interna sem mudar o jogo:** prove com uma comparação em passo travado no Node, com as mesmas seeds e os mesmos comandos, ligado contra desligado (`development/perf/traffic.ts` é o modelo). Duas rodadas headless em tempo real nunca são iguais, porque os quadros caem em instantes diferentes, então não servem de prova. No Rapier, a orientação de um par de contato segue a ordem dos handles dos colliders: um collider criado antes do carro do jogador muda o resultado das batidas. Quando dois contatos começam no mesmo passo, a ordem segue a árvore do broad phase de todo o mundo. O controle é o jogo original com uma caixa longe de tudo: se ele também se separa no mesmo passo, a diferença é do motor.
