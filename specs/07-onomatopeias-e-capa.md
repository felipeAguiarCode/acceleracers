# Spec 07 · Onomatopeias de mangá e foto de capa no goal

Pedidos do usuário com o texto original, a data, o status e como foram atendidos. Índice e processo em [README.md](README.md).

## R087 · 2026-12-02 23:11 · ✅ Feito

> Por vezes, ao fazer Drift,. Deve aparecer de maneira bem sútil onomatopeias japonesas com efeito e dissipando como em cenas de mangá de initial d, fonte estilo yakuza

**Como ficou:** Onomatopeias sutis que se dissipam. `src/ui/onomatopoeia.ts`.

## R088 · 2026-12-02 23:20 · ✅ Feito

> Sempre que chegar no goal, o final da corrida, deve ser tirada uma foto do carro como se fosse numa capa de revista japonesa de Drift ou revista americana com o carro em questão encaixado numa pose aleatória e uma frase aleatória de acordo com o desempenho e a nota, depois vai pra tela de results

**Como ficou:** Capa de revista no goal, com pose e frase pela nota. `src/ui/coverShot.ts`.

## R098 · 2026-12-03 00:11 · ✅ Feito

> Exemplos de onomatopeias que aparecem em cenas de mangá de initial D

**Como ficou:** Referências aplicadas.

## R104 · 2026-12-03 01:33 · ✅ Feito

> na hora que chega no momento da pose pra foto, deve pegar o exato frame de como o jogador deixou o carro na hora

**Como ficou:** Foto usa o frame exato do carro.

## R105 · 2026-12-03 01:35 · ✅ Feito

> eu quero que as onomatopeias saiam de perto das rodas traseiras e não de um lugar aleatório, e elas tenham um efeito de leve de tremer e um contorno estilo mangá

**Como ficou:** Saem das rodas traseiras, com tremor e contorno de mangá.

## R106 · 2026-12-03 01:39 · ✅ Feito

> as onomatopéias devem ser mais quadradas e com efeito estilo mangá, deixe sempre saindo de cima dos pneus traseiros, aumente o leque de possibilidades de onomatopéias

**Como ficou:** Mais quadradas e mais variadas.

## R109 · 2026-12-03 01:55 · ✅ Feito

> na hora da foto do goal o angulo deve ser aleatorio, mas deixe do jeito que o player deixou o carro e efeitos

**Como ficou:** Ângulo aleatório, mantendo carro e efeitos.

## R116 · 2026-12-03 02:12 · ✅ Feito

> as onomatopeias não devem ser um texto em linha, devem ser de cima pra baixo em uma linha levemente para baixo, e devem sair dos pneus traseiros, frases curtas, e aleatórias nem sempre aparece, deixe um leque grande de possibilidade de onomatopéias

**Como ficou:** Verticais, saindo dos pneus traseiros, aleatórias.

## R119 · 2026-12-03 02:36 · ✅ Feito

> as onomatopeias não devem ser uma linha reta, devem ser levemente na transversal e ter um tamanho dinâmico sendo as mais perto do pneu menores e as mais em cima levemente maiores, dando um efeito dinâmico a elas

**Como ficou:** Na transversal, menores perto do pneu e maiores no alto.

## R124 · 2026-12-03 02:49 · ✅ Feito

> Deixe as onomatopeias mais para baixo, quero saindo do pneu mesmo e levemente curvados na transversal

**Como ficou:** Mais baixas, saindo do pneu, levemente curvas.

## R127 · 2026-12-03 02:54 · ✅ Feito

> Exemplo dos efeitos de onomatopeias em uso

**Como ficou:** Referência aplicada.

## R153 · 2026-12-03 12:00 · ✅ Feito

> Em volta das onomatopeias aparecem linhas brancas eu não quero elas

**Critérios de aceite:**
- [x] As onomatopeias não têm mais as linhas brancas em volta (linhas de foco/raios); só as letras com o contorno.

**Como ficou:** As linhas de foco brancas em volta das onomatopeias foram removidas (regra `.mm-sfx-rise::before` e `@keyframes mm-sfx-lines`); fica só o contorno duplo de mangá e o tremor (`src/styles/cover-sfx.css`). Conferido no navegador.

## R285 · 2026-12-04 23:30 · ✅ Feito

> O nome da capa da revista aparece cortado, melhore isso.

**Critérios de aceite:**
- [x] O nome da revista na capa da chegada aparece inteiro, numa linha só, nas duas revistas (峠王 TOUGE-OH e STREET ANGLE).
- [x] Nenhum outro texto da capa é cortado pela borda, mesmo com nomes longos (piloto de 8 letras largas, carros e rivais com os nomes mais compridos) e pontuação enorme.
- [x] Vale nas resoluções comuns de desktop e também se a fonte carregar tarde ou cair numa fonte mais larga.
- [x] Conferido no navegador headless e sem som; teste, README, verificação e specs atualizados.

**Como ficou:** O nome cortado era o da revista americana: o título **STREET ANGLE**, em 15cqh, media 580 px num cabeçalho de 451 px (em 1280 × 720) e o "ANGLE" sumia na borda direita da capa. Agora ele fica numa linha só, em 11,2cqh (96% da largura), e o `coverShot` mede o título ao abrir a capa e de novo quando as fontes terminam de carregar: se ele não couber (fonte atrasada ou substituta mais larga), a fonte diminui até caber (`fitSize`, `fitMastheads`). Na mesma checagem, o rodapé da revista japonesa quebrava os números ("4.210 / m") e, com a pontuação máxima, empurrava o código de barras 41 px para fora; os números ficaram numa linha e o código de barras encolhe quando falta espaço. Conferido no navegador headless e sem som, com as duas revistas, nomes curtos e longos (piloto WWWWWWWW, Countach 25th Anniversary, Skyline GT-R V-spec II, os rivais AGENT NITRO II e TROUBLE & DOUBLE) e 9.999.999 pontos, em 1280 × 720, 1920 × 1080 e 1024 × 768: nenhum texto passa da borda. Também numa corrida de verdade na costa, com as duas revistas na foto da chegada. Também conferido com o CSS antigo, em que o ajuste por script reduziu o título até caber. Novo `tests/cover.test.ts` (3). README e `docs/verification.md` atualizados.
