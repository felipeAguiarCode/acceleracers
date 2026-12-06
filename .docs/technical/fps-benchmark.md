# Benchmark de 30 FPS

> **Área:** medição · **Pedido:** R293 · **Código:** `development/headless/scenarios/bench.mjs`, `development/headless/gpuLoad.mjs`, `npm run bench`

## O problema

- O pedido pedia 30 FPS "sempre", com benchmark. Sem uma medição repetível, não dá para provar nem defender esse piso.
- O FPS médio sozinho esconde engasgos: uma cena a 50 FPS de média pode ter quadros a 20 FPS.
- A máquina também atrapalha: o Chrome headless divide a GPU com outros programas (um vídeo, outro navegador, outra rodada headless).

## A técnica

- Um roteiro fixo de cenas, sempre nos mesmos pontos da pista, medido dentro da página.
- Métricas de tempo de quadro, como nos benchmarks de jogos de PC: média, **1% low** (a taxa que 99% dos quadros alcançam), pior quadro e fatia de quadros lentos.
- O critério leva em conta a cadência da tela: a 60 Hz, um quadro dura 16,7, 33,3 ou 50 ms.
- O uso da GPU por outros programas é medido junto, para separar o que é do jogo do que é da máquina.

## Como está no jogo

**Execução:** `npm run bench` roda `node development/headless/run.mjs bench --serve --w=1920 --h=1080`. Precisa do jogo compilado (`npm run build`). O `--serve` sobe `scripts/serve.mjs` se nada responder em `http://localhost:8093/?debug`. O Chrome é headless (sem janela); desde o R350 toca som, e `--mute` o silencia.

**As cenas** (`SPOTS`):

| cena | circuito | ponto (m) | km/h | o que acontece |
| --- | --- | --- | --- | --- |
| `coast` | coast | 1500 | 230 | trânsito |
| `drift` | coast | 4200 | 150 | drift longo: fumaça, faíscas e fogo |
| `draft` | coast | 2600 | 250 | vácuo cheio (`__rossoDebug.draft(1)`) |
| `crash` | coast | 6000 | 240 | câmera de batida (`__rossoDebug.crash(240)`) |
| `touge` | touge | 2500 | 170 | serra |
| `sakura` | sakura | 3000 | 170 | pétalas da Hanafubuki |
| `shiosai` | shiosai | 2000 | 230 | pontes sobre o mar |
| `miami` | miami | 7900 | 200 | cidade |
| `highway` | highway | 4000 | 260 | rodovia |
| `duel` | miami | 3000 | 220 | OUTRUN com o rival a 9 m |

**A ordem de uma rodada** (`bench`):

1. Grava no `localStorage` a qualidade, `rosso-load-high` e `rosso-load-low` em `0`, e recarrega: o governador começa do passo 0.
2. Instala o `SAMPLER`: um laço de `requestAnimationFrame` que guarda o intervalo entre quadros em `window.__bench`.
3. Esconde o painel de `?debug` e liga (ou congela) o governador com `__rossoDebug.load`.
4. Para cada circuito novo, começa uma corrida com `__rossoDebug.race` e pula a tela de carregamento.
5. **Assentamento** (`--settle` = 8 s, o dobro na primeira corrida): o governador acha o passo em volta do ponto, como na segunda corrida de um jogador.
6. Teleporta para o ponto, prepara a cena (drift, vácuo, batida) e espera `--warmup` = 3 s.
7. Mede por `--seconds` = 6 s, sem tráfego do DevTools enquanto conta.
8. Lê o estado: passo, buffer, chamadas de desenho, memória da GPU, efeitos.

**Estatística** (`stats`, exportada):

- `fps` = 1000 × quadros / tempo total.
- `low1` = 1000 / percentil 99 do tempo de quadro.
- `worstMs`, `p50`, `p99` e `under30` (fatia de quadros acima de 36 ms).

**Critério** (`passes`): média ≥ `--min` (30) e percentil 99 ≤ 1000 / 30 + 1,2 ms (cerca de 34,5 ms). Um engasgo isolado aparece no pior quadro, não no veredito.

**Nova medição:** uma cena que falha é medida de novo (`--retries` = 1 com o governador ligado, 0 com ele congelado). Ela só falha se todas as medições falharem, e o relatório guarda as duas.

**GPU dos outros programas** (`watchGpu` em `gpuLoad.mjs`, só no Windows):

- Um PowerShell lê `Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine` via WMI, com 400 ms de pausa entre leituras. Os nomes das classes WMI não mudam com o idioma do Windows; os caminhos do `Get-Counter` mudam.
- Soma o motor 3D por processo e separa o Chrome do bench (o processo e os filhos) do resto.
- `between(t0, t1)` resume a janela medida: uso próprio, média e pico dos outros e os três mais ocupados.

**Saída:** `bench.json` e `bench.md` na pasta da rodada (`development/output/bench-<data>` ou `--out=`). Código de saída 1 se alguma cena falhar.

**Opções:** `--scenes=`, `--seconds=`, `--warmup=`, `--settle=`, `--governor=on|off`, `--step=N`, `--load=scale,msaa,reach`, `--quality=high|low`, `--min=`, `--course=expert`, `--retries=`.

## Números

R293, `docs/verification.md`. Máquina: Chrome headless sem som, GPU integrada Intel (ANGLE, Direct3D 11), janela 1920×1080, tela de 60 Hz.

- **Antes** (sem governador, qualidade alta cheia; `development/output/bench-base-1080`): 17–24 FPS de média e 1% low de 8–13 em todas as cenas, com 40–99% dos quadros abaixo de 30 FPS.
- **Depois, com governador:** 0,0% de quadros abaixo de 30 FPS em todas as cenas, nas duas rodadas do dia (`bench-r293-a` e `bench-r293-b`). Outros programas usaram de 0 a 2% da GPU. A tabela por cena está em `frame-governor.md`.
- **Falhas de madrugada** (`bench-gov10` a `bench-gov18`, de 0 a 4 cenas falhando por rodada, já no passo 7):
  - isoladas, as mesmas cenas no passo 7 ficam presas em 60 FPS (highway 59,9, drift 60, Miami 60), sem quadro acima de 36 ms;
  - 2,5 min na mesma cena: 58–60 FPS em 12 rodadas;
  - seis rodadas trocando de circuito não acumulam carga;
  - os quadros de 50 ms vinham em rajadas, com o JS do quadro em 6–10 ms. A causa era a GPU dividida com outros programas.
- **Nova medição:** testada com `--min=59`, que força a falha (`bench-r293-retrytest`).
- **CPU** (cenário `profile`, passo 7, highway): o JS de um quadro gasta 5,3 ms em média (p99 de 8,1 ms), e a CPU fica 51% ociosa.
- **R295:** `npm run bench` passa, com todas as cenas a 30 FPS ou mais (`development/output/bench-r295`).

## Como verificar

- `tests/frame-governor.test.ts`, teste "the benchmark": `stats` e `passes` com quadros sintéticos (1% low, um engasgo só no pior quadro, 28 FPS estáveis falham na média).
- `npm run build` e depois `npm run bench`. Uma cena só: `npm run bench -- --scenes=drift`. Custo bruto de um passo: `npm run bench -- --governor=off --step=0`. Qualidade leve: `--quality=low`.
- `node development/headless/run.mjs profile --serve` mostra onde vai o tempo de CPU de um quadro.

## Limites

- **Uma máquina, um navegador:** os números valem para essa GPU integrada no Chrome headless. Outra máquina dá outros passos.
- **Cadência de 60 Hz:** o tempo de quadro sai em degraus (16,7, 33,3, 50 ms). Um 1% low de 29,9 quer dizer que 99% dos quadros saíram em até dois quadros de tela.
- **Cenas por teleporte:** mede trechos fixos, não uma volta inteira.
- **Uso da GPU por outros programas:** só no Windows. Fora dele, `gpu` fica `null`.
- **Tempo:** leva alguns minutos e ocupa a porta 8093 e o `dist/`. Não dá para rodar junto com outra rodada headless sem que uma atrapalhe a medição da outra.
