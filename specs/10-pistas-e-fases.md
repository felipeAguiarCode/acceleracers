# Spec 10 · Pistas, cenários, cursos e objetivos

Pedidos do usuário com o texto original, a data, o status e como foram atendidos. Índice e processo em [README.md](README.md).

## R049 · 2026-12-02 20:53 · ✅ Feito

> quero um leque de varidade maior de objetivos do que pode aparecer em cada checkpoint como por exemplo 'x tempo' em um 'y angulo', x pontuação, faça tal coisa x vezes

**Como ficou:** Objetivos variados por checkpoint (tempo em ângulo, pontuação, repetições). `src/stages.ts`.

## R066 · 2026-12-02 21:51 · ✅ Feito

> quero que sempre tenha 5 trechos e um pouco mais de tempo por fases, além disso os courses selects devem ser separados por dificuldade, como quantidade e direção de trafego

**Como ficou:** Sempre 5 trechos, mais tempo, cursos por dificuldade e tráfego. `src/courses.ts`.

## R071 · 2026-12-02 22:22 · ✅ Feito

> Baixe mais opções de cenários e construa novos ambientes , encontre assets e construa novas pistas para termos uma variedade de ambientes

**Como ficou:** Três circuitos: costa italiana, serra japonesa à noite e Miami. `src/circuits.ts`.

## R074 · 2026-12-02 22:27 · ✅ Feito

> Baixe o carro clássico de inicial D também ,
> Além também de ter pistas ao estilo inicial D que é uma pista feita com foco em drift aonde estamos descendo montanhas irregulares

**Como ficou:** AE86 e descida de serra estilo Initial D.

## R078 · 2026-12-02 22:36 · ✅ Feito

> Tenha fases com 0 tráfego

**Como ficou:** Cursos sem tráfego.

## R086 · 2026-12-02 23:02 · ✅ Feito

> Rotas focadas em Drift puramente descendo a montanha não tem tráfego

**Como ficou:** Descidas de drift sem tráfego.

## R141 · 2026-12-03 06:57 · ⏳ Pendente

> Hoje as placas de setas nos guardrails estão todas invertidas em todas as pistas, arrume elas

**Critérios de aceite:**
- [ ] As placas de seta (chevrons) nos guardrails apontam para o lado da curva em todas as pistas.
- [ ] Teste automático que confere o sentido das setas pela curvatura.
