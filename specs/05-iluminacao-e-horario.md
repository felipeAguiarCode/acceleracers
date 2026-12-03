# Spec 05 · Iluminação, sol e horário das fases

Pedidos do usuário com o texto original, a data, o status e como foram atendidos. Índice e processo em [README.md](README.md).

## R016 · 2026-12-02 19:21 · ✅ Feito

> quero que o jogo ganhe aquele aspecto de sol batendo, e reflexos de luz, use libs de iluminação e particulas se precisar, quero algo bem arcade

**Como ficou:** Sol batendo, flare, bloom e brilhos especulares. `src/render/sunFlare.ts`, `src/render/post.ts`.

## R050 · 2026-12-02 20:53 · ↪️ Substituído

> quero que tenha a fase de dia e a fase a noite

**Como ficou:** Substituído por R53 e R111: todas as fases são noturnas.

## R053 · 2026-12-02 21:01 · ✅ Feito

> por default todas as fases do jogo serão a noite

**Como ficou:** Noite por padrão.

## R056 · 2026-12-02 21:09 · ✅ Feito

> os efeitos de iluminação estão muito estourados, melhore isso

**Como ficou:** Bloom e exposição ajustados.

## R058 · 2026-12-02 21:13 · ✅ Feito

> os efeitos dos farois dianteiros não estão naturais, deixe natural e mais fraco e com um botão para desligar

**Como ficou:** Faróis naturais e mais fracos, com botão para desligar.

## R062 · 2026-12-02 21:42 · ↪️ Substituído

> nas fases de dia deixe um efeito de sol rebatendo, use a lib de luzes

**Como ficou:** Sem fases de dia desde R111; o flare do sol continua no visual.
