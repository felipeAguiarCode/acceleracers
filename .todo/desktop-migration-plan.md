# Migração de MIDNIGHT MIAMI DRIFT para Godot 4

**Estado: planejamento aprovado e arquivado para execução futura.** O destino do jogo é um executável nativo para Windows x64, jogável offline. A versão de navegador servirá de referência durante a conversão. O primeiro lançamento será independente, seguido de um beta privado na Steam.

## 1. Preservar a versão que será usada para comparação

A versão jogável com o tráfego atualizado, os efeitos de corrida, os pórticos e a rádio expandida já está no GitHub. O commit de referência é [f6f9b8c39a8d5886375b678f2fe6b5eae7165e8d](https://github.com/felipeAguiarCode/rosso-coast/commit/f6f9b8c39a8d5886375b678f2fe6b5eae7165e8d), conferido em `origin/main` ao arquivar este plano.

- Ao retomar, reproduzir essa versão em um checkout limpo com `npm ci`, `npm run typecheck`, `npm test` e `npm run build`. Guardar o resultado e as instruções de reprodução. No Windows, registrar a normalização de CRLF usada pelos testes que leem fontes.
- Congelar o conteúdo de referência durante a migração. Se entrar uma correção crítica, registrar o commit e repetir as comparações afetadas.
- Capturar entradas, sorteios, telemetria, vídeo e áudio de corridas reproduzíveis. Incluir largada, drift longo, colisão, tráfego denso, duelo e bifurcação de táxi. Usar o [benchmark existente](../development/headless/scenarios/bench.mjs) como ponto de partida.

## 2. Validar a escolha da engine com uma corrida completa

- Criar no repositório um projeto **Godot 4 com Forward+**. Fixar versões compatíveis da engine, dos templates de exportação e da extensão nativa. Versionar cenas, recursos editáveis, scripts, código Rust e configuração de exportação para reproduzir o `.exe` a partir dos fontes. [Renderizadores do Godot](https://docs.godotengine.org/en/stable/tutorials/rendering/renderers.html)
- Entregar **Time Attack em Costa Rossa** como piloto. O executável deve abrir offline, passar pelo menu e carregamento, largar com trânsito, permitir drift e colisão, reconhecer checkpoints e chegada, mostrar o resultado e reiniciar a corrida.
- Portar a direção arcade para **Rust com Rapier nativo**, ligado ao Godot por **GDExtension**. Partir da revisão do núcleo Rust correspondente ao binding usado no jogo. Preservar o passo fixo de **120 Hz**, a interpolação, o movimento no plano da pista, o controle de esterço e derrapagem e a resolução de contatos. Alimentar as duas versões com as mesmas entradas e sorteios. Comparar trajetória, velocidade, ângulo de drift, pontuação e instante das colisões. [Modelo de veículo atual](../src/physics/vehicle.ts) · [Integração Rust com Godot](https://godot-rust.github.io/book/)
- Aprovar o piloto em **1920 × 1080, qualidade Alta fixa e RTX 3060**, com média de pelo menos **59 FPS** em monitor de 60 Hz e **99% dos quadros apresentados em até 18,5 ms**. Repetir cada cena três vezes após aquecimento e registrar a primeira passagem a frio separadamente. Registrar GPU, driver, resolução interna, antisserrilhamento, sombras, alcance e densidade de tráfego e de efeitos nas duas versões. Medir também Ultra e Intel UHD 770 em séries próprias.
- Comparar as capturas em movimento e fazer um teste de dirigibilidade com controle físico. Avançar para a conversão do catálogo quando a corrida estiver completa e os critérios de comportamento, aparência e desempenho forem atendidos.

## 3. Converter o conteúdo e otimizar com a qualidade preservada

| Sistema | Entrega e verificação |
| --- | --- |
| Modos e rivais | Converter os quatro modos jogáveis da referência. Verificar o relógio e os checkpoints em **Time Attack**, as disputas de SP em **Outrun**, a chegada e a vitória por distância em **Point-to-Point**, e passageiros, desafios, estrelas e bifurcações em **Taxi Rush**. Reproduzir ultrapassagens, contatos e decisões da IA nos duelos. |
| Pistas e cenário | Portar as **12 pistas**, nove regulares e três de Taxi Rush. Exportar dos geradores o traçado, as elevações, os limites, as faixas, os obstáculos, os checkpoints, as bifurcações e os dados de posicionamento do cenário. Adaptar a [validação de pistas](../.agents/skills/rosso-validate-track/SKILL.md) às capturas e à geometria do executável e aplicá-la a cada pista. |
| Apresentação | Reaproveitar modelos, pinturas, fontes, retratos e demais assets. Recriar menus, HUD, câmeras, iluminação, fogo e fumaça. Conferir rodas, faróis, escapes e efeitos no drift com o mesmo carro, trecho, velocidade e enquadramento da referência. |
| Áudio | Preservar as **30 músicas de corrida**, seus pontos de loop, a música de menu e a resposta do áudio de motor à rotação e ao turbo. Testar emendas, avanço de faixa, loading, pausa e reinício. |
| Perfil e entrada | Começar com perfis desktop novos. Salvar progresso por gravação atômica e manter configurações específicas da máquina em arquivo separado. Validar teclado, controles Xbox e PlayStation e volante com pedais, incluindo remapeamento, calibração e reconexão. |

Medir tempo de CPU e GPU por quadro, memória e tempo até a largada em cada cena. Aplicar a otimização ao gargalo medido. Cenário repetido pode usar instâncias, carregamento por trecho pode antecipar recursos, e simulação e tráfego podem reaproveitar alocações. Repetir o benchmark com os mesmos parâmetros visuais depois de cada alteração e conferir a primeira passagem para detectar travadas.

Converter os testes de regras e física em casos executáveis contra o núcleo nativo. Para os testes atuais que inspecionam HTML e CSS, verificar o comportamento equivalente nas cenas do Godot, com navegação por teclado e controle, capturas e transições reais entre telas.

## 4. Entregar o executável Windows e preparar a Steam

1. **Build independente.** Validar em uma máquina Windows limpa. Abrir e jogar offline, concluir os quatro modos, reabrir o perfil, alternar entre janela e tela cheia, testar Alt+Tab, suspensão e retomada. Rodar pelo menos 30 minutos alternando pistas e verificar se a memória estabiliza. Entregar o executável com os recursos necessários, os créditos e o relatório de desempenho.
2. **Beta privado na Steam.** Distribuir o mesmo jogo por SteamPipe. Testar instalação limpa, atualização de uma versão para outra, execução offline, overlay e Steam Input. Sincronizar o progresso via Steam Cloud entre dois perfis de instalação, mantendo vídeo e calibração de periféricos locais. [SteamPipe](https://partner.steamgames.com/doc/sdk/uploading) · [Steam Cloud](https://partner.steamgames.com/doc/features/cloud)
3. **Preparação para publicação.** Rodar em um Steam Deck físico antes de decidir o suporte anunciado na loja. Conferir navegação por controle, legibilidade, suspensão, retomada e cadência de quadros. Resolver a pendência de autorização comercial dos logotipos registrada nos [créditos do projeto](../docs/credits.md) antes da publicação comercial.
