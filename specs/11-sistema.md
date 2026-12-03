# Spec 11 · Sistema, desempenho e regras gerais

Pedidos do usuário com o texto original, a data, o status e como foram atendidos. Índice e processo em [README.md](README.md).

## R034 · 2026-12-02 20:24 · 📌 Regra permanente

> Goal set: implemente tudo que te pedi

**Como ficou:** Implementar tudo o que foi pedido; reforçado pelo hook: salvar cada pedido nestas specs e revisá-las de tempos em tempos.

## R120 · 2026-12-03 02:37 · ✅ Feito

> melhore o serviço de garbage collector, eliminando da memória coisas desnecessárias quando descarregadas

**Como ficou:** Descarte de geometria, materiais e texturas ao trocar de carro, pista ou tela. `src/render/dispose.ts`.
