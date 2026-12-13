# MIDNIGHT MIAMI DRIFT
## Story Mode — The Black List / Black Card
### Especificação funcional e técnica de implementação · v1.0

**Status:** proposta de implementação para o repositório existente.  
**Escopo:** exclusivamente Story Mode.  
**Referência de design:** progressão de Wangan Midnight Maximum Tune 3 DX+, adaptada à identidade e às mecânicas arcade de Midnight Miami Drift.  
**Destinatário:** agente de desenvolvimento (Codex, Claude Code ou equivalente).

---

## 0. Instrução principal ao agente de implementação

Implemente um modo história completo para Midnight Miami Drift, no qual o jogador começa como corredor desconhecido, conquista notoriedade por meio de desafios e sobe na Black List até enfrentar os dez corredores mais procurados, conhecidos como Black Cards. A campanha deve combinar progressão narrativa, evolução mecânica do veículo, personalização visual, registros persistentes, rivalidades recorrentes e conquistas de longo prazo.

**Adapte esta especificação ao jogo existente. Não reconstrua o jogo para que ele se adapte à especificação.** Antes de alterar qualquer código, examine a arquitetura, os modos, o catálogo de carros, os rivais, seus diálogos, os sistemas de corrida, a persistência, o gerenciamento de tráfego, as pistas, os controles, a física arcade, a renderização e os mecanismos de personalização já implementados. Reutilize o que existe. Não presuma nomes de arquivos, frameworks adicionais, APIs internas, estruturas de classes ou componentes que não foram inspecionados.

Esta especificação estabelece comportamento de produto, contratos conceituais, dados, regras, conteúdo e critérios de aceite. Os nomes técnicos apresentados são ilustrativos; devem ser adaptados às convenções do repositório. Não migre a stack, não introduza um novo motor de jogo e não faça refatorações gerais que não sejam necessárias para entregar o Story.

### 0.1. Requisitos de maior prioridade

Em caso de conflito, aplique a seguinte ordem:

1. Preservar integralmente a jogabilidade arcade do jogo e a integridade dos outros modos.
2. Reutilizar os veículos, rivais, pistas e sistemas existentes sem alterar seus dados originais.
3. Garantir isolamento de estado, diálogos, carros utilizados pelos rivais, recompensas e configurações exclusivas do Story.
4. Implementar as regras de progressão, narrativa e persistência definidas aqui.
5. Adaptar valores de balanceamento, conteúdo, telas e apresentação à realidade do projeto.

Qualquer requisito que não possa ser atendido sem violar os três primeiros itens deve ser registrado como lacuna, com alternativa segura. Não invente um sistema de física, um rival canônico, um modelo de veículo ou uma pista inexistente para ocultar essa lacuna. Entregue as partes viáveis e deixe o restante claramente identificado.

### 0.2. Natureza das referências

Esta é uma especificação autoral inspirada em Wangan 3 DX+, não uma tentativa de reproduzir seu código ou afirmar os coeficientes proprietários do arcade. Os 34 estágios, as duas categorias de tuning, a redistribuição de pontos, as cinco classificações, as barras de progressão, a quilometragem, os títulos, a personalização e o cartão de perfil são os pilares de referência. As tabelas de HP, limites de perfis, recompensas, capítulos, notoriedade, diálogos e modificadores abaixo são propostas de design para Midnight Miami Drift. Não trate esses valores como documentação oficial de Wangan. Não reproduza personagens, falas, marcas visuais, músicas ou assets protegidos de jogos de terceiros. Use o universo e os recursos que o projeto já possui, com licenças adequadas.

## 1. Guardrails e limites de escopo

### 1.1. Não alterar a dirigibilidade

- Preservar integralmente a jogabilidade arcade do jogo.
- Não substituir, reescrever ou alterar os algoritmos existentes de física, direção, drift, aceleração, frenagem, colisão, tração, câmera ou transmissão.
- Não alterar controles, inputs, sensibilidade global, assistências, comportamento de drift, regras de entrada/saída de drift ou o game feel original.
- Não introduzir nitro, desgaste, manutenção, combustível, simulação de motor, novos modelos de pneus, telemetria obrigatória ou novos sistemas de condução.
- Não implementar arquétipos de IA, novas modalidades de corrida ou sistemas genéricos de rivais como pré-requisito. Utilize as modalidades, a IA e os mecanismos de dificuldade já existentes.
- O tuning somente pode selecionar ou compor valores de parâmetros que o jogo já oferece, através de um contexto temporário do Story, sem modificar as definições originais dos veículos. Se não existir uma superfície de configuração para determinado efeito, não simule esse efeito com uma nova mecânica; documente a limitação.
- A evolução de Power e Handling deve produzir diferenças perceptíveis, dentro das possibilidades já suportadas. Nenhum modificador justifica quebrar a dirigibilidade arcade.

### 1.2. Isolamento absoluto dos outros modos

O Story deve possuir seu próprio contexto de execução e persistência. Nenhum avanço de campanha, HP, tuning, peça equipada, notoriedade, diálogo, variante de rival, dificuldade, título, aura ou configuração exclusiva deve vazar para Arcade, Time Attack, Free Run ou quaisquer outros modos existentes.

| Elemento | Story | Outros modos |
|---|---|---|
| Configuração do jogador | Instância derivada da configuração original | Configuração e comportamento atuais |
| Carro do rival | Override local por encontro, quando necessário | Veículo original |
| Diálogos | Conteúdo específico por encontro/capítulo | Diálogos originais, intactos |
| IA | IA atual, com opções existentes e locais | IA atual, sem alterações |
| Progressão mecânica | Save exclusivo | Não recebe pontos nem upgrades do Story |
| Estética | Inventário e equipamentos exclusivos do Story | Estado anterior intacto |
| Estatísticas | Registro exclusivo do Story | Estatísticas existentes intactas |
| Pistas e tráfego | Reutilização de configurações existentes | Sem alterações globais |
| Títulos, aura e Black Card | Identidade de campanha | Não alteram os demais modos |

Nunca escrever em objetos globais compartilhados para fazer um ajuste temporário. Criar snapshot/instância independente ou usar o mecanismo de overrides já suportado. Evitar vazamento inclusive por referências aninhadas. Ao sair de uma corrida, voltar ao menu, reiniciar, abortar ou ocorrer erro, descartar o contexto de corrida do Story. Se o projeto utiliza estado global, garantir restauração segura e testes de regressão.

### 1.3. O que não faz parte do MVP obrigatório

Não adicionar economia monetária, loot boxes, monetização, lojas de peças mecânicas, apostas, armas, perseguições policiais interativas, danos persistentes, sistema de prisão, mundo aberto, novos carros licenciados ou multiplayer. A condição de “mais procurados” é um elemento da ficção da campanha, não uma exigência de IA policial ou de mecânicas novas. Não adicionar modos de corrida inexistentes. Pode haver menção narrativa à polícia e à notoriedade, sem modificar sistemas de gameplay.

## 2. Auditoria do repositório e adaptação

Antes da implementação, produzir um breve mapeamento de integração (no formato compatível com o projeto):

| Área | Identificar no projeto | Decisão esperada |
|---|---|---|
| Modos | Seletor, fluxo e ciclo de vida | Ponto seguro de entrada e saída do Story |
| Veículos | IDs, parâmetros base, catálogo | Seleção dos três iniciais e composição de setup |
| Rivais | IDs, nomes, retratos, carros, diálogos, IA | Registro de encontros sem mutar rivais |
| Corrida | Start, finish, resultado, retry, quit | Contrato de sessão e recompensas |
| Pistas | IDs, direções, comprimentos, opções | Mapeamento de conteúdo para pistas reais |
| Física | Configurações existentes e unidades | Lista de parâmetros que podem receber ajustes locais |
| Distância | Odômetro, posição, progresso de pista | Fonte confiável de mileage |
| Save | Formato, versionamento, persistência | Namespace/perfil próprio do Story |
| UI | Componentes, inputs, gamepad, resolução | Reuso de padrões atuais |
| Assets | Carros, rodas, cores, retratos, sons | Catálogo de recompensas realmente suportado |
| Dificuldade | Perfis e parâmetros já disponíveis | Ajustes locais sem alterar algoritmo de IA |
| Testes | Framework e cobertura | Baseline e testes de regressão |

Não assumir que existem dez rivais distintos ou todos os assets desejados. Se houver ao menos dez rivais compatíveis, selecionar dez identidades existentes e atribuir a eles posições de Black Card apenas no contexto do Story. Se houver menos, implementar o modelo capaz de suportar dez, mapear os disponíveis e sinalizar as posições faltantes como lacunas de conteúdo. Não inventar identidades nem transformar um único rival em várias pessoas. Reutilizar o mesmo rival em vários encontros é desejável, mas não como substituto silencioso para dez identidades diferentes.

Utilizar IDs estáveis, não nomes de exibição, para vincular entidades. Validar referências de conteúdo antes de disponibilizar capítulos. Se algum recurso estiver ausente, não produzir uma corrida quebrada ou desbloquear conteúdo impossível. Registrar os impedimentos e a cobertura de conteúdo real.

## 3. Visão narrativa e universo

### 3.1. Premissa

O jogador é um novato nas corridas ilegais noturnas. Não possui reputação, padrinhos ou reconhecimento dos principais corredores. Seu objetivo é tornar-se o maior corredor clandestino de Miami e conquistar a posição #1 da Black List. No topo da cena existem dez pilotos conhecidos como Black Cards: os dez nomes mais procurados do circuito ilegal.

O protagonista não recebe convite automático para enfrentar uma lenda. Deve vencer pessoas que já circulam na cena, construir reputação, participar de desafios, criar rivalidades, receber indicações e finalmente chamar a atenção dos Black Cards. À medida que sobe, antigos adversários voltam com novos carros, novas motivações e falas que reconhecem o histórico do jogador.

### 3.2. Black List versus Black Card

- **Black List:** classificação narrativa da cena de corridas clandestinas. Pode exibir os dez líderes e o status do jogador como Unlisted/Contender até a primeira conquista. Não é um ranking online.
- **Black Cards:** os dez corredores que ocupam as posições #10 a #1 no início da campanha. Cada posição é vinculada a uma identidade de rival existente, mas a função, o carro e os diálogos são exclusivos da campanha.
- **Black Card challenge:** encontro principal contra o atual alvo da campanha. A vitória é uma prova narrativa de superioridade, concede o selo daquela posição e promove o protagonista.
- **Card collection:** registro dos dez desafios vencidos. Não é sistema de cartas equipáveis, deck, habilidade especial ou multiplicador de performance.
- **Notoriedade:** indicador separado que expressa quão conhecido/procurado o jogador se tornou. Abre caminho aos convites, mas não compra posições.
- **Driver Rank:** classificação de prestígio por progresso, independente de posição na Black List.
- **Setup Profile:** DG/D/B/G/HG, classificação de comportamento do carro. Não tem relação com Black Card nem Driver Rank.

### 3.3. Regra de posição e consistência do quadro

A Black List deve ser um snapshot exclusivo da campanha. O quadro inicial contém dez rivais, em posições #1 a #10. Na primeira vitória contra #10, o jogador entra na lista. Nas vitórias seguintes, troca de posição com o titular do próximo degrau; esse rival desce à posição anteriormente ocupada pelo jogador. O primeiro titular de #10 fica fora do Top 10 após a entrada do jogador, mas continua elegível para reaparecer na história. Esse é o modelo padrão sugerido para evitar posições duplicadas; se o jogo optar por exibir apenas uma escada de alvos fixos, manter uma distinção explícita entre quadro atual e histórico original.

O histórico de Cards guarda o rival originalmente associado a cada desafio, sua posição na data do confronto, o capítulo e a corrida. O quadro atual e o histórico são entidades distintas. Ex-rivais podem voltar em episódios complementares e na trama principal, mas não removem uma posição conquistada por causa de uma derrota comum. Não há rebaixamento. A campanha não redefine o quadro a cada corrida.

### 3.4. Tom e arco do protagonista

Ficção de corrida noturna, atmosfera urbana, ambição, respeito conquistado, rivalidade, identidade e legado. Usar linguagem breve, confiante e consistente com os personagens existentes. Evitar caricaturas repetitivas e explicações excessivas. A sensação deve evoluir de “ninguém sabe quem é você” para “todos precisam saber se conseguem vencer você”.

| Fase | Capítulos | Identidade do protagonista | Tema |
|---|---|---|---|
| Origem | 1–2 | Desconhecido / candidato | Provar que merece estar ali |
| Ascensão | 3–4 | Nome reconhecido | Conquistar espaço, superar desconfiança |
| Consolidação | 5–6 | Contender de elite | Técnica, consistência, respeito |
| Confronto | 7–8 | Ameaça ao topo | Pressão, retorno de rivais, legado |
| Desfecho | 9–10 | Desafiante ao trono / #1 | Reputação, identidade, coroação |
| Pós-game | Após final | Referência da cena | Defender legado sem apagar conquistas |

## 4. Novo jogo, garagem e seleção inicial

Ao entrar pela primeira vez no Story, oferecer New Story. Se houver save válido, mostrar Continue Story, informações resumidas e opção de iniciar outro perfil/resetar com confirmação explícita, conforme capacidade do save atual. Nunca apagar os outros modos.

O início deve oferecer exatamente três carros iniciais: uma Ferrari, uma BMW e um Toyota AE86, utilizando os modelos já existentes no catálogo. Não presumir F40, M3 E30 ou variante Trueno/Levin sem inspeção. Se faltar algum, sinalizar a lacuna e não adicionar asset ou carro arbitrariamente.

A seleção deve ser inspirada na apresentação de Need for Speed (2016): destaque amplo do veículo, navegação lateral, visual de showroom/garagem, diferenças de estilo e performance compreensíveis, nome, atributos base e confirmação clara. Reaproveitar os componentes de renderização, câmera de menu, assets e controles existentes. Não copiar literalmente UI ou imagens de terceiros.

| Carro inicial | Vocação narrativa desejada | Condição |
|---|---|---|
| Ferrari | Velocidade, potência e agressividade | Respeitar os atributos reais já existentes |
| BMW | Versatilidade e equilíbrio | Respeitar os atributos reais já existentes |
| AE86 | Controle, precisão e identidade | Respeitar os atributos reais já existentes |

Essas vocações são diretrizes de apresentação, não autorização para rebalancear os veículos globais. Se os atributos atuais divergem, exibir a realidade do jogo. Na confirmação, criar perfil de campanha, veículo vinculado, snapshot/referência versionada de configuração base, odômetro zero, inventário estético inicial, progresso vazio e setup original. O carro escolhido será o protagonista mecânico da campanha. Troca livre de carro durante a campanha não é requisito; o padrão é um veículo por campanha, para preservar a identidade do Tuning Card. Se o projeto já oferece garagem multicarro, manter dados de tuning e mileage por veículo e somente permitir troca se houver regra explícita de campanha; nunca copiar upgrades automaticamente para outro carro.

## 5. Estrutura de campanha: 100 episódios principais

### 5.1. Organização

Dez capítulos principais com dez episódios cada. Cada capítulo culmina em um confronto contra uma posição Black Card, do #10 ao #1. Os nove primeiros episódios constroem relevância, relação com adversários e o convite. O capítulo seguinte desbloqueia após vitória no confronto final. O jogador começa Unlisted e pode concluir a campanha #1. Além dos 100 principais, haverá capítulos complementares opcionais, vinculados à história; eles não são contados entre os 100.

Nos capítulos 1 e 2, permitir grupos de episódios com alguma liberdade: quatro encontros iniciais, um quinto de fechamento; quatro seguintes, um décimo de fechamento. Episódio 5 exige 1–4 concluídos; episódios 6–9 exigem 5; episódio 10 exige 1–9 concluídos. Aplicar o mesmo padrão relativo no capítulo 2 (11–14, 15, 16–19, 20). Para garantir continuidade, os episódios paralelos não devem depender de eventos internos uns dos outros; se um episódio depender de outro, declarar a dependência explicitamente. A partir do capítulo 3, progressão principal linear por padrão. É possível rever episódios vencidos sem recuar a história.

Cada episódio deve ter ID estável, capítulo, título, objetivo narrativo, dependências, rival ou adversários válidos do catálogo atual, pista, configuração de corrida existente, overrides permitidos, diálogos por contexto, recompensa, condição de vitória e efeitos narrativos. Cada confronto final tem ainda a posição Black Card e o marco de ascensão.

### 5.2. Visão macro

| Cap. | EP | Título | Alvo | Tuning esperado sem derrotas nem extras | Notoriedade mínima sugerida para o convite |
|---:|---|---|---:|---:|---:|
| 1 | 01–10 | First Night | #10 | 10/34 | 90 |
| 2 | 11–20 | Street Awakening | #9 | 20/34 | 190 |
| 3 | 21–30 | High Octane | #8 | 25/34 | 290 |
| 4 | 31–40 | Highway Machines | #7 | 30/34 | 390 |
| 5 | 41–50 | Beyond the Limit | #6 | 31/34 | 490 |
| 6 | 51–60 | Midnight Legends | #5 | 32/34 | 590 |
| 7 | 61–70 | Asphalt Kings | #4 | 32/34 + 50% | 690 |
| 8 | 71–80 | Redline | #3 | 33/34 | 790 |
| 9 | 81–90 | No Turning Back | #2 | 33/34 + 50% | 890 |
| 10 | 91–100 | Immortal Machines | #1 | 34/34 | 990 |

A tabela considera +10 de notoriedade por primeira vitória em episódio principal. Os limiares são atingidos naturalmente com os nove episódios anteriores de cada capítulo; não exigir grind nem extras. Os marcos de tuning são metas, não travas de episódio. Derrotas iniciais e capítulos complementares podem antecipar upgrades dentro dos limites de fase definidos adiante.

### 5.3. Papéis de conteúdo e mapeamento de rivais

As referências abaixo são papéis narrativos, não novos nomes nem novos arquétipos de IA. `BC10` a `BC01` apontam para dez rivais existentes distintos. `R-A`, `R-B`, `R-C`, `R-D`, `R-E` são referências a rivais já existentes que atuam como recorrentes; podem inclusive ser futuros Black Cards, desde que a continuidade e as revelações façam sentido. Não é necessário que existam quinze identidades distintas. O mapeamento deve ser feito após inspecionar o catálogo. Quando uma linha mencionar uma função como intermediário, testemunha ou veterano, selecionar alguém cuja personalidade original seja compatível, sem mudar sua definição global.

As corridas de cada episódio devem usar uma configuração suportada pelo jogo. Títulos e descrições não exigem novos modos, cutscenes, rotas ou carros. Se a corrida atual só suporta um rival por vez, traduzir desafios múltiplos em encontros separados, diálogos ou referências narrativas. Quando houver opções de pistas e dificuldade, variar com base nas existentes.

### 5.4. Roteiro completo — capítulos principais

Os 100 episódios abaixo são um blueprint de conteúdo implementável. Cada linha inclui uma finalidade dramática e indicação de elenco; criar falas concretas específicas usando as regras da seção de diálogos. Não utilizar o mesmo texto genérico para os episódios. Os nomes dos personagens devem vir do catálogo real. Não assumir gênero, idade, nacionalidade, profissão ou história pregressa não estabelecidos pelo projeto.

#### Capítulo 1 — First Night (EP 01–10)
**Tema:** de desconhecido a desafiante. **Clímax:** Black Card #10. **Abertura:** ninguém conhece o protagonista; a Black List é apresentada como mito da cena.

| EP | Título | Rival / papel | Acontecimento narrativo |
|---:|---|---|---|
| 01 | Nobody Knows Your Name | R-A | Primeiro desafio; o rival subestima o carro e o desconhecido. |
| 02 | After Midnight | R-B | O protagonista descobre a importância da reputação. |
| 03 | Wrong Impression | R-C | Um adversário questiona se a estreia foi sorte. |
| 04 | Word Gets Around | R-D | As primeiras vitórias começam a circular na cena. |
| 05 | A Name to Remember | R-A, retorno | O rival da estreia admite que errou a avaliação inicial. |
| 06 | The Black List | R-E | Revelar a existência dos dez corredores mais procurados. |
| 07 | No Free Invitations | R-B, retorno | O acesso à elite não é concedido por uma única vitória. |
| 08 | The First Signal | R-C, retorno | Um rival anuncia que alguém da lista observou os resultados. |
| 09 | Invitation Pending | R-D ou intermediário | Última prova; convite de BC10 após os requisitos. |
| 10 | Black Card X | BC10 | Primeiro confronto oficial. Vitória: entrada na Black List, selo #10. |

#### Capítulo 2 — Street Awakening (EP 11–20)
**Tema:** conquistar legitimidade após entrar na lista. **Clímax:** #9. **Marco:** Basic Tuning completo no percurso ideal.

| EP | Título | Rival / papel | Acontecimento narrativo |
|---:|---|---|---|
| 11 | A Target on Your Back | R-B | A nova posição atrai adversários. |
| 12 | Not Just Luck | R-A | Revanche com novo contexto; carro alternativo se disponível. |
| 13 | The Price of Respect | R-C | O respeito depende da consistência, não do título. |
| 14 | Eyes on the Highway | R-E | Indícios de que BC09 está acompanhando a ascensão. |
| 15 | Prove It Again | R-D | Encerramento do primeiro bloco; legitimar a entrada. |
| 16 | Old Roads, New Machines | R-B | Rival reaparece em outro carro compatível. |
| 17 | The Rumor | R-C | A cena discute o potencial do novato. |
| 18 | No Easy Reputation | BC10 ou recorrente | Encontro sem perda de posição; o derrotado reage à ascensão. |
| 19 | The Next Card | R-E | O próximo desafio é reconhecido oficialmente. |
| 20 | Black Card IX | BC09 | Vitória: posição #9 e segundo selo. |

#### Capítulo 3 — High Octane (EP 21–30)
**Tema:** desbloqueio de setup flexível; rivais percebem que o carro está evoluindo.

| EP | Título | Rival / papel | Acontecimento narrativo |
|---:|---|---|---|
| 21 | Beyond Stock | R-A | Apresentar a fase Additional Tuning e seu propósito. |
| 22 | Different Machine | R-C | Antigo adversário usa outro carro, com fala contextual. |
| 23 | Power Is Not Everything | R-B | Introduzir o compromisso entre Power e Handling. |
| 24 | The Long Road | R-D | Desafio em percurso existente favorável à velocidade, se disponível. |
| 25 | Corner by Corner | R-E | Desafio técnico se houver pista adequada; não criar física nova. |
| 26 | Reputation Travels | BC10 ou R-A | O protagonista é reconhecido além da primeira roda de rivais. |
| 27 | The Price of Pride | R-C | Rival retorna disposto a recuperar prestígio. |
| 28 | A Different Balance | R-B | Contraste narrativo entre dois setups, sem exigir escolha única. |
| 29 | The Eighth Invitation | Intermediário existente | Confirmação do convite de BC08. |
| 30 | Black Card VIII | BC08 | Vitória: posição #8. |

#### Capítulo 4 — Highway Machines (EP 31–40)
**Tema:** transformação do carro e consolidação do protagonista.

| EP | Título | Rival / papel | Acontecimento narrativo |
|---:|---|---|---|
| 31 | Machines of the Night | R-D | A cena começa a tratar o veículo como uma assinatura. |
| 32 | The Second Build | R-A | Rival da estreia retorna com carro diferente, se suportado. |
| 33 | No More Excuses | BC09 ou R-C | Reencontro sem alterar o quadro de posições. |
| 34 | The Real Difference | R-B | Reconhecimento de evolução e habilidade. |
| 35 | Highway Code | R-E | Um veterano descreve o respeito entre corredores. |
| 36 | Full Commitment | R-D | Crescente pressão sobre o protagonista. |
| 37 | Your Machine, Your Name | R-A | Reforçar que o carro inicial se tornou reconhecível. |
| 38 | The Seventh Shadow | R-C | Antecipação de BC07. |
| 39 | Nothing to Prove? | Intermediário existente | Última validação antes do confronto. |
| 40 | Black Card VII | BC07 | Vitória: posição #7; Additional Tuning completo no percurso ideal. |

#### Capítulo 5 — Beyond the Limit (EP 41–50)
**Tema:** aperfeiçoamento fino; potência deixa de ser a única resposta.

| EP | Título | Rival / papel | Acontecimento narrativo |
|---:|---|---|---|
| 41 | The Last Percent | R-E | Apresentar Fine Tuning; progresso mais lento e precioso. |
| 42 | Old Habits | R-A | Rival chama atenção para hábitos de condução, sem presumir telemetria. |
| 43 | Unfinished Business | BC08 ou R-C | Retorno com motivação própria. |
| 44 | Faster Isn't Enough | R-B | Reforçar importância de adaptação ao circuito. |
| 45 | The Long Memory | R-D | Referência às primeiras corridas do protagonista. |
| 46 | A Better Machine | R-C | Novo carro do rival, vinculado apenas ao encontro. |
| 47 | Earned, Not Given | R-E | Reflexão sobre mérito e reconhecimento. |
| 48 | The Sixth Name | R-A | Apresentação do próximo alvo e sua reputação. |
| 49 | The Invitation Stands | Intermediário existente | Confirmação do desafio #6. |
| 50 | Black Card VI | BC06 | Vitória: posição #6 e marco Fine Tuning 31. |

#### Capítulo 6 — Midnight Legends (EP 51–60)
**Tema:** entrada na elite superior; antigos adversários reconhecem a mudança.

| EP | Título | Rival / papel | Acontecimento narrativo |
|---:|---|---|---|
| 51 | Halfway to the Crown | R-B | Reconhecimento da proximidade do Top 5. |
| 52 | The Same Driver | R-A | O mesmo rival retorna; evolução de diálogo sem trocar identidade. |
| 53 | A Different Road | R-D | Reencontro em pista existente distinta, se disponível. |
| 54 | An Old Card | BC10 ou BC09 | Antigo titular reage à trajetória do jogador. |
| 55 | Midnight Witness | R-E | Alguém que acompanhou a origem testemunha a mudança. |
| 56 | Second Chances | R-C | Rival busca superar uma derrota anterior. |
| 57 | The Weight of a Name | R-B | Reputação agora cria expectativas. |
| 58 | Five Above | R-D | Antecipação do Top 5. |
| 59 | The Elite Gate | Intermediário existente | Convite de BC05. |
| 60 | Black Card V | BC05 | Vitória: posição #5 e marco Fine Tuning 32. |

#### Capítulo 7 — Asphalt Kings (EP 61–70)
**Tema:** prestígio, pressão e reconhecimento dos adversários mais fortes.

| EP | Título | Rival / papel | Acontecimento narrativo |
|---:|---|---|---|
| 61 | Beyond the Numbers | R-E | A conquista de ranking não encerra a história. |
| 62 | A Challenger Returns | R-C | Retorno com veículo alternativo e novas falas. |
| 63 | The Original Rival | R-A | Contraste explícito com a estreia. |
| 64 | The Four Shadows | R-D | Os quatro nomes restantes começam a reagir. |
| 65 | Respect Between Enemies | BC07 ou R-B | Rivalidade sem rebaixamento de posição. |
| 66 | Built for the Night | R-B | A máquina do jogador ganha identidade narrativa. |
| 67 | Nothing Comes Easy | R-C | Desafio de consistência usando opções existentes. |
| 68 | Eyes from the Top | R-E | O topo está atento. |
| 69 | The Fourth Invitation | Intermediário existente | Convite de BC04. |
| 70 | Black Card IV | BC04 | Vitória: posição #4. |

#### Capítulo 8 — Redline (EP 71–80)
**Tema:** a disputa se torna pessoal; a reputação do jogador ameaça o antigo equilíbrio.

| EP | Título | Rival / papel | Acontecimento narrativo |
|---:|---|---|---|
| 71 | Redline Reputation | R-B | O jogador é tratado como ameaça ao Top 3. |
| 72 | A Machine Reborn | R-A | Novo retorno, carro alternativo se disponível. |
| 73 | A Card Never Forgets | BC06 ou R-C | Reencontro que referencia a derrota anterior. |
| 74 | No Place to Hide | R-D | O nome do jogador está disseminado na cena. |
| 75 | Different Roads, Same Goal | R-E | Rival e protagonista perseguem reconhecimento por meios diferentes. |
| 76 | Against the Odds | R-C | Desafio de pressão narrativa sem penalidade artificial. |
| 77 | One More Night | R-A | Recuperar o vínculo com a origem do protagonista. |
| 78 | Three Remain | R-B | Antecipar o Top 3. |
| 79 | The Third Invitation | Intermediário existente | Convite de BC03. |
| 80 | Black Card III | BC03 | Vitória: posição #3 e marco Fine Tuning 33. |

#### Capítulo 9 — No Turning Back (EP 81–90)
**Tema:** o último degrau antes do líder; revisitar relações construídas na campanha.

| EP | Título | Rival / papel | Acontecimento narrativo |
|---:|---|---|---|
| 81 | The Final Ascent | R-E | Contextualizar o que falta para alcançar #1. |
| 82 | Before We Were Names | R-A | Relembrar a primeira disputa, sem contradizer resultados. |
| 83 | No Longer a Rookie | R-B | Reconhecimento definitivo do crescimento. |
| 84 | The Last Rematch | BC05 ou R-C | Última revanche de uma rivalidade relevante. |
| 85 | A Record Written at Night | R-D | Referência à quilometragem e aos resultados reais, se disponíveis. |
| 86 | Everyone Is Watching | R-E | A cena aguarda o confronto. |
| 87 | Beyond the Car | R-C | O protagonista deve ser reconhecido por mais que potência. |
| 88 | The Second Shadow | R-B | Antecipar o penúltimo titular. |
| 89 | No Turning Back | Intermediário existente | Convite de BC02. |
| 90 | Black Card II | BC02 | Vitória: posição #2. |

#### Capítulo 10 — Immortal Machines (EP 91–100)
**Tema:** legado, coroação e encerramento. Não aumentar dificuldade por alterar a física do jogador.

| EP | Título | Rival / papel | Acontecimento narrativo |
|---:|---|---|---|
| 91 | Only One Above | R-E | O protagonista encara a última posição. |
| 92 | The First Face | R-A | Último encontro com o rival que o recebeu como novato. |
| 93 | The Road Behind Us | R-B | Referência ao caminho percorrido. |
| 94 | Respect Is Earned | BC03 ou R-C | Reconhecimento por um antigo Black Card. |
| 95 | All Eyes on Midnight | R-D | A expectativa pela disputa final cresce. |
| 96 | The Machine We Built | R-E | Relembrar tuning, carro e identidade sem impor setup. |
| 97 | One Last Rivalry | R-C | Fechamento de arco recorrente. |
| 98 | The Most Wanted | R-B | Apresentar o legado de BC01 conforme personagem real. |
| 99 | The Final Invitation | BC01 ou intermediário | Desafio final confirmado; preparação. |
| 100 | Black Card I | BC01 | Vitória: #1, décimo selo, encerramento, Full Tune no percurso ideal. |

### 5.5. Convites, capítulos e dependências

O convite final deve possuir os estados Hidden → Rumored → Eligible → Invited → Challenged → Defeated. O estado Eligible requer todas as vitórias principais anteriores daquele capítulo, Black Card anterior (exceto #10) e notoriedade mínima da tabela. Invited deve ocorrer automaticamente ou ao confirmar a mensagem narrativa, sem exigir evento aleatório. Challenged é uma sessão temporária; derrota devolve a Invited, vitória confirma Defeated e promove o jogador uma única vez. Não exigir Full Tune, dress-up, setup específico ou vitória em capítulos opcionais para concluir a campanha. Se o jogador atingir notoriedade cedo, ainda precisa concluir os episódios obrigatórios. Se os nove episódios estiverem completos, o limiar deve ser alcançável sem repetir corridas.

A seleção de episódio deve mostrar Locked, Available, In Progress, Cleared e, se aplicável, Perfect/Unbeaten. Locked informa dependências faltantes. A campanha permite retry ilimitado e revisão de episódios. Completar episódio já vencido não reexecuta efeitos narrativos de primeira vitória nem promove o jogador outra vez. Um replay de Black Card não altera posição ou card conquistado.

## 6. Capítulos complementares (Side Stories)

Os capítulos complementares são mini-arcos paralelos, não uma lista de tarefas sem contexto. Devem aprofundar os personagens existentes, suas mudanças de veículo, o impacto da Black List e a relação com o protagonista. Não substituem os 100 episódios principais, não criam novos modos e não são requisitos para chegar a #1. Eles possuem IDs, progresso e conclusão separados.

### 6.1. Catálogo inicial sugerido: 12 arcos, 36 episódios

Cada arco tem três encontros: motivo, desenvolvimento, resolução. Usar rivais mapeados e carros reais. As condições são desbloqueadas ao concluir o capítulo indicado, permanecem disponíveis até o pós-game e não expiram. Variantes de diálogos devem reconhecer a posição atual se o jogador concluir um arco muito depois de desbloqueá-lo.

| ID | Título | Desbloqueio | Elenco sugerido | S1 | S2 | S3 | Recompensa temática |
|---|---|---|---|---|---|---|---|
| S01 | The First Rival | Cap. 1 | R-A | Pedido de revanche | Disputa com carro alternativo | Reconhecimento mútuo | Título First Rivalry |
| S02 | Machines Change | Cap. 2 | R-B | Apresentação de outro carro | Contraste de comportamento | Escolha pessoal do rival | Peça visual compatível |
| S03 | Fallen Card X | Cap. 2 | BC10 | Reação à saída da lista | Retorno em novo carro | Redefinição da rivalidade | Título No Looking Back |
| S04 | The Tuner's Path | Cap. 3 | R-E, R-C | Debate de setup | Desafio em pista existente | Conclusão sobre adaptação | Título Setup Specialist |
| S05 | Highway Memories | Cap. 4 | R-D | História de uma disputa | Reencontro | Respeito conquistado | Cor ou adesivo |
| S06 | Two Roads | Cap. 5 | R-A, R-B | Visões diferentes de vitória | Dois desafios em sequência | Resolução sem novo modo | Título Two Roads |
| S07 | A Card's Pride | Cap. 6 | BC08 ou BC09 | Antigo titular retorna | Variante de carro | Respeito sem revanche de posição | Peça visual |
| S08 | Night Witnesses | Cap. 7 | R-E, R-D | Testemunhos do progresso | Corrida de reconhecimento | Reputação consolidada | Título Night Witness |
| S09 | The Last Rematch | Cap. 8 | R-C | Revanche anunciada | Nova máquina | Encerramento de disputa | Livery compatível |
| S10 | Road to the Crown | Cap. 9 | BC05 ou BC04 | Conversa sobre o topo | Prova final de respeito | Apoio ou oposição ao protagonista | Título Crown Contender |
| S11 | After the Throne | Cap. 10 | BC01 | Reação à derrota | Reencontro sem rebaixamento | Novo equilíbrio da cena | Título After the Throne |
| S12 | The Midnight Legacy | Cap. 10 | R-A, R-B, R-E | Revisitar a origem | Último reencontro | Epílogo dos recorrentes | Título Midnight Legacy |

Se os assets visuais sugeridos não existirem, entregar recompensa textual, título ou item suportado do catálogo. Não conceder item inexistente. A recompensa temática deve ser única por arco. Cada episódio concede recompensas normais do Story, com política de limites descrita na seção 10. Não inventar novos atributos mecânicos para side stories.

### 6.2. Regras de narrativa complementar

- Não presumir que o jogador concluiu um arco opcional em diálogos principais. Utilizar condições de flags e alternativas neutras.
- Não repetir uma revelação como inédita se já foi vista. Registrar flags de informação/revelação, não apenas flags de vitória.
- Um rival derrotado pode ganhar respeito, voltar com orgulho ferido, admitir melhora ou reagir de maneira compatível com sua personalidade existente. Não forçar todos a se tornarem amigos.
- A troca de carro deve possuir motivação narrativa (experimentar outro veículo, tentar outra abordagem, recuperar confiança, retornar a uma máquina antiga). Não mudar o perfil global do rival.
- Side stories não promovem nem rebaixam posições. Um Black Card pode ser vencido em um arco paralelo sem conceder seu selo principal.
- Nenhuma recompensa complementar deve ser indispensável para alcançar os 34 estágios na rota principal ideal.

## 7. Rivais: identidade permanente, encontros contextuais

### 7.1. Separação entre identidade e encontro

O sistema atual de rivais continua sendo a fonte canônica. A campanha cria registros de encontro que referenciam a identidade existente por ID. A identidade (nome, retrato, personalidade, recursos e diálogos globais) não deve ser copiada para uma segunda definição divergente nem sobrescrita. O Story adiciona conteúdo local, não altera o rival original.

| Camada | Responsabilidade | Exemplo conceitual |
|---|---|---|
| Rival original | Identidade e comportamento existentes | rivalId existente |
| Story role | Papel narrativo no save/campanha | BC10, R-A |
| Story encounter | Instância narrativa específica | EP01, EP12, S01-03 |
| Vehicle override | Carro escolhido para aquele encontro | vehicleId existente alternativo |
| Race override | Configuração local suportada | pista, dificuldade, opções já existentes |
| Dialogue set | Falas locais do encontro | intro, vitória, derrota, revanche |
| Encounter history | Resultados do protagonista contra aquele rival | vitórias, derrotas, última aparição |

O mesmo `rivalId` pode ocorrer em muitos episódios. A chave de conteúdo é `encounterId`/`episodeId`, nunca apenas `rivalId`. O mesmo rival pode usar veículos diferentes entre capítulos, mas não é necessário trocar de carro em toda aparição. O carro alternativo deve pertencer ao catálogo existente e ser carregável pela IA atual. Não aplicar automaticamente tuning do jogador aos rivais; use configurações disponíveis na IA, se suportadas.

### 7.2. Exemplo de continuidade

| Encontro | Identidade | Veículo | Contexto | Resultado esperado |
|---|---|---|---|---|
| EP01 | R-A | Carro original A | Subestima o novato | Primeira rivalidade |
| EP05 | R-A | Carro A | Reconhece o potencial | Diálogo novo |
| EP12 | R-A | Carro B existente | Revanche | Variante apenas no Story |
| EP32 | R-A | Carro C existente | Tenta abordagem diferente | Novo diálogo e carro |
| EP63 | R-A | Carro A ou B | Recorda a estreia | Reconhece a evolução |
| EP92 | R-A | Carro compatível | Fechamento do arco | Respeito ou rivalidade final |
| Arcade existente | Mesmo ID original | Carro original | Contexto original | Tudo exatamente como antes |

Os rótulos A/B/C representam veículos reais a resolver após auditoria, não novos modelos. Se não houver carro alternativo suportado, utilizar o original e adaptar a fala; nunca anunciar uma troca que não ocorreu.

### 7.3. Resolução de encontro

Na seleção de episódio, validar rival e veículo. No início da corrida, resolver identidade original, carregar configuração do rival para a sessão, aplicar override local permitido, resolver diálogos Story e registrar snapshot da configuração. No término, liberar contexto. O sistema de IA continua o mesmo. Se houver diálogo Story faltante em um encontro, não recorrer silenciosamente a falas de outro modo; usar fallback neutro exclusivo do Story ou sinalizar conteúdo ausente durante validação. Não escrever o fallback nos dados originais.

## 8. Diálogos, narrativa e apresentação

### 8.1. Tipos de diálogo exclusivos do Story

| Tipo | Momento | Obrigatoriedade |
|---|---|---|
| Chapter Intro | Primeira entrada no capítulo | Obrigatório |
| Episode Briefing | Antes da corrida | Obrigatório |
| Rival Pre-race | Apresentação do desafio | Obrigatório |
| Rival Retry | Nova tentativa após derrota | Obrigatório, ao menos fallback por contexto |
| Rival Victory Reaction | Jogador venceu | Obrigatório |
| Rival Defeat Reaction | Jogador perdeu | Obrigatório |
| First Clear / Aftermath | Primeira conclusão | Obrigatório quando há evento narrativo |
| Replay | Episódio já vencido | Obrigatório como variante neutra |
| Invitation | Desbloqueio do Black Card | Obrigatório |
| Black Card Pre/Post | Antes e depois do confronto | Obrigatório |
| Chapter Outro | Conclusão do capítulo | Obrigatório |
| Side Story Intro/Outro | Abertura e resolução do arco | Obrigatório |
| Epilogue | Conclusão da campanha | Obrigatório |
| In-race dialogue | Gatilhos durante corrida | Opcional, somente se sistema atual suportar sem interferir na direção |

Todos os episódios principais e complementares devem possuir falas próprias contextualizadas, ao menos briefing, fala pré-corrida, resposta à vitória e à derrota. O agente deve escrever e cadastrar os diálogos usando os nomes, voz/persona e universo reais do jogo após inspeção. O roteiro de episódios é a base de conteúdo, não substitui os diálogos completos. Não reutilizar a mesma sequência genérica para todos os episódios. Para o conjunto de 136 episódios propostos, isso implica pelo menos 544 unidades de diálogo (uma para cada um desses quatro contextos), além de convites, capítulos, epílogo e variantes. Uma unidade pode conter múltiplas falas curtas.

### 8.2. Contextos e condicionais

Resolver falas a partir de fatos confirmados: episódio, capítulo, posição atual, cards conquistados, primeira tentativa ou retry, número de encontros prévios, última vitória/derrota contra o rival, veículo real utilizado, veículo escolhido pelo jogador, capítulos complementares concluídos e flags narrativas. Mileage e setup podem aparecer se os valores forem reais. Usar placeholders seguros e localizáveis, como `{playerName}`, `{carName}`, `{rivalName}`, `{rivalCar}`, `{blackListPosition}`, `{mileageKm}`. Definir fallback quando um campo não existir. Não interpolar texto não escapado na UI.

Precedência: variante específica de episódio + condição válida → diálogo padrão daquele episódio/contexto → fallback neutro Story. Condições devem ser declarativas, determinísticas e ordenadas por prioridade. Nunca permitir que um diálogo futuro apareça antes da revelação pertinente. Não deduzir colisões, estilo de drift, tempo ou habilidade sem dados reais. Não afirmar que o jogador venceu uma corrida que perdeu. Uma derrota não deve disparar a cena de primeira vitória.

### 8.3. Exemplos de falas autorais a adaptar

Não são falas do elenco atual nem de outro jogo. São exemplos de tom e função; adaptar ao personagem real, idioma e estilo da obra.

**EP01 — Nobody Knows Your Name (R-A)**
- Briefing: "Você chegou à cena sem nome e sem convite. A primeira corrida é sua única apresentação."
- Pré-corrida: "Nunca vi esse carro por aqui. Vamos descobrir se vale a pena lembrar de você."
- Vitória do jogador: "Certo. Vou lembrar desse carro. Não pense que terminou por aqui."
- Derrota: "Uma noite ruim não define um corredor. Volte quando estiver pronto."
- Retry: "De volta tão cedo? Então me mostre o que aprendeu."

**EP06 — The Black List**
- Briefing: "Os rumores apontam para dez nomes que dominam a cena noturna. Ninguém chega até eles por acaso."
- Pré: "A Black List não é para quem faz barulho. É para quem faz os outros falarem."
- Vitória: "Se continuar assim, um dos Black Cards vai querer saber quem você é."
- Derrota: "A lista não vai esperar por você. Mas esta corrida pode ser repetida."

**EP10 — Black Card X**
- Convite: "Suas últimas corridas chegaram aos ouvidos de quem importa. O décimo nome aceitou seu desafio."
- Pré: "Você chamou a atenção de muita gente. Agora tem a chance de provar que merecia."
- Vitória: "A décima posição é sua. Descobrirá que entrar na lista foi a parte fácil."
- Derrota: "O convite continua de pé. O lugar na lista, por enquanto, continua comigo."

**EP12 — Not Just Luck (R-A, com carro alternativo se disponível)**
- Pré com override: "Da última vez você me surpreendeu. Hoje vim com outra máquina."
- Pré sem override: "Da última vez você me surpreendeu. Hoje não vou subestimar você."
- Vitória: "Não era sorte. Acho que já ficou claro para nós dois."
- Derrota: "A lista não ganha corrida por você. Tente outra vez."

**EP23 — Power Is Not Everything**
- Pré: "Potência abre caminho nas retas. O que você faz quando elas acabam?"
- Vitória: "Parece que você entende seu carro melhor do que eu imaginava."
- Derrota: "Talvez valha a pena rever o setup. Ou talvez só precise de outra tentativa."

**EP40 — Black Card VII**
- Pré: "Seu carro mudou desde que chegou. Quero saber se o piloto também mudou."
- Vitória: "Sete. É o seu número agora. Os seis acima de você não vão ignorar isso."
- Derrota: "Ainda não. Seu desafio continua aberto."

**EP63 — The Original Rival**
- Pré: "Lembra daquela primeira noite? Ninguém sabia quem você era. Agora é difícil encontrar alguém que não saiba."
- Vitória: "Ainda é o mesmo piloto. Só que agora sabe exatamente onde quer chegar."
- Derrota: "Nem toda noite termina com uma lenda. Até a próxima."

**EP90 — Black Card II**
- Pré: "Se me vencer, só vai restar um nome acima do seu. Não confunda proximidade com vitória."
- Vitória: "Você chegou ao último degrau. O resto da cena estará esperando."
- Derrota: "O topo ainda está longe o suficiente. Volte."

**EP100 — Black Card I**
- Pré: "Eu ouvi seu nome pela primeira vez quando você ainda era ninguém. Hoje não há outro nome entre nós."
- Vitória: "A lista tem um novo primeiro lugar. Faça com que se lembrem de como chegou até ele."
- Derrota: "O seu caminho até aqui não desapareceu. Mas o primeiro lugar ainda precisa ser conquistado."
- Epílogo: "De um carro desconhecido a uma máquina que todos reconhecem. A noite continua. Agora é o seu nome que ela carrega."

**S03 — Fallen Card X, conclusão tardia**
- Se posição #9 ou abaixo: "Perdi meu lugar para você. Isso não significa que perdi minha vontade de correr."
- Se posição #1: "Quando você me tirou da lista, eu não imaginava que chegaria ao topo. Ainda assim, uma corrida é uma corrida."

### 8.4. Apresentação e UX de diálogos

Utilizar retratos, fontes, painéis e efeitos já existentes. Mostrar nome do rival, veículo real quando relevante, título do capítulo e texto legível. Permitir avanço, skip e replay de conversas já vistas. Skip nunca desabilita flags necessárias, nunca concede vitória e nunca pula requisitos de corrida. Não pausar ou interferir no controle durante gameplay; preferir cenas antes/depois da corrida. Se houver falas durante a corrida, curtas, não bloqueantes, sem mudar câmera ou tempo, com cooldown e prioridade. Sem obrigação de voice acting, novas cutscenes ou asset de retrato inexistente. Suportar teclado/gamepad conforme controles atuais, texto com quebra adequada, localização e ausência de áudio sem bloquear progresso.

### 8.5. Validação de continuidade

Criar matriz de encontros por rival e uma lista de flags narrativas (revelação da lista, convite, entrada no Top 10, Top 5, Top 3, coroação, arcos opcionais). Testar ordens distintas dos episódios paralelos iniciais, conclusão tardia de extras, derrota seguida de retry, replay após coroação e alteração de veículo do rival. Falas não devem contradizer o quadro atual ou mencionar conquistas futuras. Eventos de história devem ser idempotentes.

## 9. Notoriedade, ascensão e prestígio

### 9.1. Notoriedade (REP)

A reputação é um contador não consumível. Não é dinheiro, não compra peças, não altera atributos e não concede automaticamente posição. Valores sugeridos:

| Evento | REP |
|---|---:|
| Primeira vitória em episódio principal (inclusive Black Card) | +10 |
| Primeira vitória em episódio complementar | +3 |
| Conclusão de arco complementar | +5 |
| Derrota, abandono ou replay | 0 |

A vitória em Black Card também concede selo/posição, mas não REP extra obrigatório. Os limiares da seção 5 já contemplam o percurso principal. REP cresce sem teto mecânico; o valor pode ser exibido com níveis narrativos opcionais: Unknown (0–49), Rising (50–99), Recognized (100–299), Notorious (300–599), Most Wanted (600–899), Legend (900+). Esses rótulos não são posições. Exibir progresso até o convite, não induzir grind desnecessário. A notoriedade é ficcional e não requer novas mecânicas policiais.

### 9.2. Black Card e conclusão

Ao vencer a corrida oficial pela primeira vez, conceder selo numerado (#10 a #1), registrar data e episódio, promover o quadro, completar capítulo, desbloquear próximo, executar diálogo de reação e atualizar save em uma única transação. Pode apresentar uma animação de card revelado ou carimbo, sem copiar UI de terceiros. A posição #1 marca Story Clear após EP100. Não exigir invencibilidade. A recompensa de campeão é permanente. Derrotas posteriores não removem cards, título de conclusão ou posição. Se um encontro de replay envolver o titular antigo, a UI deve identificar como histórico/revanche, não como disputa pela posição atual.

## 10. Progressão mecânica — Tuning Points e 34 estágios

### 10.1. Conceitos e variáveis

- TP (Tuning Points): XP mecânico não monetário, barra de 0 a 100 por estágio.
- Basic Power (BP): pontos permanentes P1–P10.
- Basic Handling (BH): pontos permanentes H1–H10.
- Adjustable Points (AP): 0–14 pontos extras redistribuíveis.
- `extraPower + extraHandling = AP`; ambos inteiros não negativos.
- `tuningStep = BP + BH + AP` (0–34, sem contar upgrades pendentes).
- `P = BP + extraPower`, `H = BH + extraHandling`.
- `pendingUpgrades`: créditos já conquistados mas ainda não aplicados; o estágio só sobe quando aplicado. Não perder créditos ao fechar a tela.
- Full Tune significa BP=10, BH=10, AP=14; não significa que o setup atual deve ter 825 HP.

No início BP=BH=AP=0. Durante Basic Tuning, ao preencher a barra, escolher Power ou Handling e instalar a próxima peça da respectiva trilha. Se uma categoria já tem dez, ela fica desabilitada. Após 20 estágios básicos, ambas estarão em dez. Os pontos básicos são permanentes. Os 14 extras só podem ser conquistados após completar a base. A distribuição inicial de cada ponto extra pode ser escolhida imediatamente ou mantida como pendência até confirmar; depois é livremente ajustável na garagem/pre-race, sem custo.

### 10.2. Curva de XP proposta (referência inspirada no Wangan)

| Faixa principal | Vitória | Derrota válida | Corridas ideais por ponto | Limite de estágios nessa fase |
|---|---:|---:|---:|---:|
| EP01–20 | 100 TP | 50 TP | 1 vitória | 20 |
| EP21–40 | 50 TP | 25 TP | 2 vitórias | 30 |
| EP41–60 | 10 TP | 0 TP | 10 vitórias | 32 |
| EP61–100 | 5 TP | 0 TP | 20 vitórias | 34 |
| Pós-game | 5 TP enquanto não Full Tune | 0 TP | 20 vitórias | 34 |

Rota ideal: 20 + 10 + 2 + 2 = 34 upgrades em 100 vitórias principais. A tabela é uma decisão de design para esta campanha. Não importar números de uma versão de Wangan como regra rígida de código.

### 10.3. Proteção de curva, replay e catch-up

O acesso à fase superior é determinado pelo primeiro episódio principal desbloqueado ainda não vencido (frontier), ou pelo estado pós-game. Antes de começar a corrida, congelar fase, teto e taxa da sessão; para primeira vitória do episódio principal, a taxa é a da própria faixa (sem permitir que EP20 receba taxa do EP21 por desbloquear o próximo). Replays e complementares usam a faixa da frontier atual, não a taxa de um episódio antigo. Isso evita farm de 100 TP após EP40. A corrida principal que fecha uma faixa deve resolver XP antes de alterar a frontier, usando snapshot.

O teto aplica-se a estágios aplicados + pendentes. Ao alcançar teto, exibir Phase Complete, não acumular excedente ilimitado. Proposta padrão: descartar excedente que não pode ser convertido naquela fase, informar claramente; não consumir TP silenciosamente nem guardar crédito para explodir a curva na fase seguinte. Enquanto abaixo do teto, preservar resto. Ao mudar fase, barra previamente parcial permanece, salvo excedente já descartado ao atingir teto. O jogador nunca perde upgrade já conquistado.

Para que um jogador atrasado não fique preso em baixa potência, usar catch-up: se etapas básicas aplicadas/pendentes forem menores que 20 depois da frontier 21, permitir taxa básica até atingir 20; se menos de 30 após frontier 41, permitir taxa adicional até 30; se menos de 32 após frontier 61, permitir taxa de 10 TP até 32. Limitar a taxa elevada à dívida de estágios da fase anterior; se a recompensa ultrapassar o limite da dívida, descartar apenas excedente da taxa elevada ou calcular o restante proporcionalmente à taxa normal (escolher e documentar; padrão: descartar excedente elevado). A rota ideal sem derrotas jamais depende de catch-up. Antes de começar uma corrida principal, resolver upgrades pendentes na garagem ou oferecer confirmação segura; não contar pendência duas vezes.

Derrota válida é uma corrida que termina pelo sistema normal de resultado, não abandono, reset, crash ou desconexão. Não conceder TP por corrida incompleta. Para replays e extras: vitórias concedem a taxa atual enquanto houver espaço no teto; derrotas não concedem TP por padrão (evita farm passivo), embora registrem estatística. Episódios principais ainda não vencidos concedem TP de derrota da faixa inicial conforme tabela. Uma derrota nunca libera episódio. TP já creditado não pode ser creditado de novo no reload.

### 10.4. Marcos de tuning

| Etapa | Step | Estado esperado | Potencial de referência |
|---|---:|---|---:|
| Stock | 0 | Configuração original | HP base do carro |
| Basic | 1–20 | 10P + 10H permanentes ao final | 600 HP de referência |
| Additional | 21–30 | AP 1–10 | 800 HP máximo de referência |
| Fine 1 | 31 | AP 11 | 810 HP |
| Fine 2 | 32 | AP 12 | 815 HP |
| Fine 3 | 33 | AP 13 | 820 HP |
| Fine 4 | 34 | AP 14 | 825 HP |

Os valores são máximos de uma curva de referência quando os extras são todos aplicados a Power. Em configuração equilibrada, potência atual será menor. Adaptar curva a cada veículo original, mantendo diferenças de identidade. Não usar os mesmos números se contradizem a base do carro. Não transformar HP de UI em torque ou velocidade física por fórmula arbitrária.

### 10.5. Exemplos de cálculo de TP

1. EP01, vitória, 0 TP → 100 → um crédito; escolha P1 → step 1, TP 0.
2. EP02, derrota válida, 0 → 50; retry vitória, 50+100=150 → um crédito e 50 de resto, respeitando teto.
3. EP21 e EP22, duas vitórias → 50+50=100 → um ponto adicional.
4. EP41–50, dez vitórias → 100 TP → AP11, step31.
5. EP61–80, vinte vitórias → 100 TP → AP13, step33, assumindo step32 no EP60.
6. Full Tune: não conceder upgrades mecânicos adicionais; exibir Full Tuned e manter as demais recompensas. Não inventar conversão de TP para dinheiro ou DP.

## 11. Power e Handling — peças e escolhas

### 11.1. Peças mecânicas básicas (20)

As peças são recompensas da trilha, não itens comprados ou drops aleatórios. Cada nível desbloqueia exatamente um componente conceitual, instalado permanentemente. O agente deve adaptar nomes aos carros existentes, evitar componentes incompatíveis (ex.: intercooler de turbo em carro aspirado sem configuração correspondente), não inventar simulação de componentes e usar ícones/representações existentes quando possível. O efeito é o incremento agregado do atributo P ou H. Não empilhar um bônus independente da peça com o bônus de ponto, o que duplicaria o efeito.

| P | Peça de referência | Propósito narrativo/mecânico agregado |
|---:|---|---|
| 1 | Boost Controller / Turbo Kit ou admissão inicial compatível | Primeiro ganho de potência |
| 2 | Sport Exhaust | Fluxo de escape |
| 3 | High Flow Air Filter | Admissão |
| 4 | ECU Upgrade | Gerenciamento de potência |
| 5 | Intercooler / alternativa compatível | Eficiência do conjunto |
| 6 | Piping Kit / admissão aprimorada | Fluxo de ar |
| 7 | High Performance Turbo / preparação aspirada | Potência avançada |
| 8 | Exhaust Manifold | Eficiência |
| 9 | Engine Balancing | Preparação do conjunto |
| 10 | Final ECU Remap | Fechamento Basic Power |

| H | Peça de referência | Propósito narrativo/mecânico agregado |
|---:|---|---|
| 1 | Sport Brake Pads | Frenagem |
| 2 | Suspension Kit | Estabilidade |
| 3 | High Grip Tires | Aderência |
| 4 | Chassis Brace | Rigidez |
| 5 | Anti-roll Bar | Estabilidade lateral |
| 6 | Adjustable Suspension | Controle |
| 7 | Limited Slip Differential | Tração |
| 8 | Roll Cage | Reforço |
| 9 | Performance Brake Kit | Frenagem |
| 10 | Weight Reduction & Reinforcement | Fechamento Basic Handling |

P1–P10 devem ser sequenciais dentro da trilha; idem H1–H10. O jogador escolhe a próxima trilha, não pula níveis. Mostrar prévia de efeito, nome da peça, estado Installed/Locked e progresso. Não exigir modelo 3D da peça mecânica; catálogo textual/ícone é suficiente. Não permitir venda, remoção ou troca de peça básica. O upgrade pendente deve ser recuperável após fechar menu/reiniciar.

### 11.2. Additional/Fine Tuning

Os dez estágios Additional podem ser apresentados como Stage 1–10 de ajuste do conjunto, e os quatro Fine como Precision Tune 1–4. A recompensa é um ponto AP, não uma peça removível. Se desejar exibir nomes de pacotes técnicos, tratar como apresentação e não bônus adicional. O jogador pode transferir AP entre Power e Handling sem gastar TP. O valor de BP/BH não pode cair abaixo da base adquirida. Não reduzir AP ao alterar setup. Ao receber AP novo, pedir alocação ou sugerir manter tendência anterior, permitindo confirmação.

### 11.3. Car Setting — distribuição

A garagem e a tela pré-corrida devem apresentar duas barras segmentadas, diferenciando base permanente (até 10 por trilha) e pontos redistribuíveis (até 14 em cada trilha, limitado pelo total AP). Exibir pontos, HP atual, máximo disponível, perfil e diferenças de atributos comparadas à configuração original. Permitir mover um ponto de P para H ou vice-versa; preservar soma; impedir limites inválidos. Durante corrida, congelar setup. Alterações só se aplicam à sessão seguinte. Cancelar restaura o setup salvo; confirmar persiste. Usar controles atuais, sem novo input de corrida.

Exemplo: BP=BH=10, AP=8. Setup A: extras P6/H2 → P16/H12. Setup B: P2/H6 → P12/H16. Ambos step28, mesma coleção de peças e mesmo potencial conquistado; muda apenas a distribuição. O jogador Full Tune pode escolher entre máxima potência e maior handling, ou qualquer combinação intermediária. Não permitir retirar pontos básicos.

### 11.4. Perfis DG, D, B, G, HG

Os perfis são descrições calculadas do setup, não seleções independentes, classes de veículo, ranks ou novos modos de drift.

| Perfil | Nome | Tendência | Contexto sugerido |
|---|---|---|---|
| DG | Dangerous | Maior ênfase em potência | Retas extensas |
| D | Drift | Tendência à potência, menos extrema | Percursos rápidos |
| B | Balanced | Compromisso intermediário | Percursos mistos |
| G | Grip | Maior ênfase em handling | Percursos técnicos |
| HG | High Grip | Ênfase máxima em handling | Curvas e controle |

Regra proposta, uma única fonte de verdade: `delta = P - H`, DG se delta ≥ 7, D se 3..6, B se -2..2, G se -6..-3, HG se ≤ -7. Durante Basic, usar diferença dos pontos básicos; após Basic, a diferença equivale à diferença dos extras, pois ambas as bases são dez. Step0 é B/Stock, não implica equilíbrio físico idêntico entre os modelos. Essa regra corrige ambiguidades de limites e é uma aproximação autoral, não tabela interna de Wangan. A classe descreve a alocação, não aplica um multiplicador próprio, evitando dupla contagem. Se o projeto possuir outra nomenclatura de perfis, adaptar sem confundir com Driver Rank.

Exemplo Full Tune: AP=14, Pextra/Hextra 14/0 → DG; 9/5 → D; 7/7 → B; 5/9 → G; 0/14 → HG. Setup não deve conceder habilidade, nitro ou alterar algoritmo de drift. Não prometer que DG sempre é mais rápido ou HG sempre vence curvas; depende do carro, pista e execução.

### 11.5. Curva de potência de referência

| P | HP | P | HP | P | HP |
|---:|---:|---:|---:|---:|---:|
| 0 | Base | 9 | 580 | 17 | 740 |
| 1 | 360 | 10 | 600 | 18 | 760 |
| 2 | 400 | 11 | 620 | 19 | 780 |
| 3 | 420 | 12 | 640 | 20 | 800 |
| 4 | 450 | 13 | 660 | 21 | 810 |
| 5 | 470 | 14 | 680 | 22 | 815 |
| 6 | 500 | 15 | 700 | 23 | 820 |
| 7 | 530 | 16 | 720 | 24 | 825 |
| 8 | 550 | — | — | — | — |

A tabela é referência para exibição, não imposição absoluta. Parametrizar por veículo, garantindo HP(P+1) ≥ HP(P), HP(0)=base real, progressão perceptível e identidade distinta. Se não houver HP no catálogo, usar atributo de potência do jogo e criar HP de apresentação somente se claramente representativo e consistente com a identidade. Uma Ferrari original mais potente que o primeiro degrau não pode perder potência ao instalar P1. Para carros de bases muito diferentes, utilizar curva normalizada por veículo ou tabela específica. Separar máximo disponível (BP+AP, alocação hipotética máxima em P) do HP atual (BP+extraPower). Não converter cavalos em ganho linear de velocidade.

## 12. Integração do tuning com a jogabilidade existente

### 12.1. Contrato de configuração

A física continua a ler os parâmetros que já conhece. A integração deve ocorrer na preparação de uma corrida Story, compondo um `effectiveVehicleConfig` a partir de uma configuração base imutável e dos pontos atuais. Nenhuma alteração de algoritmo, unidade ou regra de condução. Se o motor atual usa presets, utilizar presets locais; se utiliza parâmetros configuráveis, aplicar modificadores aprovados apenas a eles. Se um parâmetro não é ajustável, desabilitar o efeito ou apresentar a limitação, sem adicionar nova mecânica.

A composição deve ser sempre recalculada a partir da base, nunca multiplicar uma configuração anteriormente tunada. Isso evita crescimento exponencial ao iniciar corridas repetidas. Os valores devem ser finitos, limitados a faixas suportadas e determinísticos. A configuração efetiva existe apenas na sessão Story. Os dados globais do carro e outros modos devem permanecer byte-a-byte equivalentes ou semanticamente iguais ao baseline, conforme arquitetura.

### 12.2. Parâmetros candidatos (somente se existentes)

| Atributo | P | H | Observação |
|---|---|---|---|
| Aceleração | + | — | Usar parâmetro atual |
| Velocidade máxima | + | — | Respeitar pista, colisões, câmera e limites atuais |
| Retomada | + | — | Somente se parâmetro existente |
| Aderência lateral | — | + | Não substituir lógica de drift |
| Estabilidade em curvas | — | + | Sem mudar controles |
| Eficiência de frenagem | — | + | Somente configuração disponível |
| Controle durante drift | — | Melhora | Não criar assistência nova |
| Perda de velocidade em curvas | — | Menor | Somente se parâmetro existente |
| Recuperação de trajetória | — | Melhora | Não inserir correção automática nova |

### 12.3. Limites de balanceamento iniciais (propostos)

| Parâmetro configurável | Teto de melhoria de referência |
|---|---:|
| Aceleração | +35% |
| Velocidade máxima | +20% |
| Retomada | +30% |
| Aderência | +25% |
| Estabilidade | +30% |
| Frenagem | +20% |

Esses números são limites para investigação e playtest, não obrigação. Começar com ganhos menores, usar curva monotônica de retorno decrescente, ajustar por carro e faixa. Exemplo conceitual: `effective = base × (1 + cap × curve(points/24))`, somente para parâmetros em que multiplicação e direção de melhoria sejam válidas. `curve(0)=0`, `curve(1)=1`, monotônica e limitada. Se o parâmetro possui semântica inversa, aplicar forma apropriada ou não alterar. Não modificar o algoritmo para encaixar a fórmula. A potência e o handling devem crescer de forma perceptível; redistribuir extras deve trocar vantagens relativas sem penalizar abaixo do stock, salvo comportamento já inerente à velocidade maior. Não aplicar bônus por perfil, peças cosméticas, títulos ou mileage.

### 12.4. Teste de identidade e desempenho

Comparar stock antes/depois do novo modo sob inputs equivalentes. Testar Ferrari, BMW e AE86 em pistas existentes com longas retas, curvas e mistas (quando disponíveis), nos steps 0, 10, 20, 30, 34 e nos cinco perfis. Avaliar tempo, velocidade máxima, estabilidade, capacidade de drift existente, comportamento de colisões e desempenho de FPS. Não alterar tráfego, object pooling, traffic bubble, LOD, câmera, áudio, HUD global ou simulação para compensar tuning sem autorização. Se ganhos causarem quebra de pista ou física, reduzir caps. O objetivo é preservar o game feel, não alcançar números a qualquer custo.

## 13. Dress-up — progressão estética independente

### 13.1. Estrutura

Incorporar ao Story um sistema de Dress-up Points (DP) independente de TP. No arcade de referência, a evolução estética era ligada a outro modo; nesta adaptação, ambos podem ser recebidos na mesma corrida Story. DP não é moeda, não compra performance, não se converte em TP. A barra tem 100 DP por nível, com até 63 níveis como meta de catálogo. Caso existam menos recompensas compatíveis, estabelecer teto real por veículo/conteúdo, mostrar claramente e documentar lacuna; não criar 63 itens fictícios ou duplicados inúteis. Não modificar assets originais globalmente.

### 13.2. Recompensas de referência

| Categoria | Quantidade de referência | Observação |
|---|---:|---|
| Aero kits | 3 | Somente se modelo/slot suportado |
| Rodas | 31 | Compatibilidade por carro |
| Aerofólios | 3 | Sem modificar aerodinâmica real |
| Capôs | 3 | Asset compatível |
| Retrovisores | 1 | Asset compatível |
| Adesivos | 7 | Sistema visual existente |
| Neon inferior | 12 | Apenas visual, se suportado |

O subtotal dessas categorias é 60; os três slots restantes até 63 podem ser cores, liveries ou outros cosméticos suportados, escolhidos pelo agente após auditoria. Não alegar que essa é uma lista oficial completa do Wangan. Cor de carroceria também pode ser recompensa por uso/quilometragem, mas não duplicar desbloqueio sem regra explícita. Um catálogo menor é aceitável se reportado; o modelo de progressão deve suportar expansão.

### 13.3. Ganho de DP

| Resultado | Rival inferior | Similar | Superior | Revanche qualificada |
|---|---:|---:|---:|---:|
| Vitória | 50 | 100 | 150 | 150 |
| Derrota válida | 0 | 50 | 50 | 50 |

Adaptar comparação ao nível/dificuldade já disponível no jogo. Não construir uma nova IA ou classificação de habilidade apenas para DP. Se não houver métrica comparável, usar tier declarativo do encontro (inferior/similar/superior) ou padrão similar. Revanche qualificada é o primeiro retry após derrota em episódio principal ainda não vencido; não empilhar bônus de revanche e rival superior. Replays concedem no máximo 50 DP por vitória, 0 por derrota; extras usam tabela normal na primeira conclusão e política de replay depois. Se a taxa de DP tornar 63 níveis precoces demais, ajustar valores ou custo por nível mantendo barras independentes. Não travar Story Clear no Dress-up.

A cada 100 DP, desbloquear próximo item válido da sequência, preservar resto e permitir múltiplos desbloqueios quando 150 DP + saldo ultrapassarem 200. Persistir inventário e nível. Quando não houver item disponível, marcar Dress-up Complete para aquele veículo, sem recompensa falsa. No nível máximo, permitir personalização livre das peças desbloqueadas sem precisar acumular mais DP; adaptação deliberada para respeitar o tempo do jogador. A troca estética é gratuita.

### 13.4. Catálogo e equipagem

Cada item tem ID, categoria/slot, compatibilidade, referência de asset real, condição de desbloqueio, nome, descrição e origem. A sequência deve ser determinística e configurável, não loot aleatório. Garantir que um item incompatível não ocupe nível; selecionar sequência compatível ou registrar lacuna antes de iniciar. Slot padrão sempre disponível. Itens desbloqueados ficam na coleção. Equipar/retirar apenas no Story, com preview e confirmação. Se um kit interfere com slots (ex.: inclui aerofólio), usar regras de compatibilidade visuais existentes; não alterar hitbox, colisão, massa, drag ou física. Não adicionar nova geometria sem assets e suporte existentes. Retornar a outros modos restaura aparência normal.

## 14. Mileage — odômetro, legado e aura

### 14.1. Contabilização

Mileage é distância acumulada no veículo da campanha, em metros internamente e km na UI. Reutilizar a fonte mais confiável existente de distância efetivamente percorrida. Preferir odômetro/simulação validada; alternativamente integrar distância horizontal por tick de simulação, ou velocidade física × delta de tempo (com unidades verificadas), excluindo deslocamentos de teleporte, respawn, reset, câmera e posições inválidas. Não contar tempo pausado, loading, menu ou frames duplicados. Não derivar de distância reta entre início e fim, nem simplesmente somar o comprimento total de pista em uma derrota incompleta.

Contar toda corrida Story concluída normalmente, vitória ou derrota, inclusive complementares e replays. Política padrão: abandono/crash sem resultado não credita distância persistente; mostrar regra de forma coerente. Se o projeto já tem odômetro persistente incremental, adaptar com ledger por sessão para não duplicar. Nunca contabilizar outros modos no Mileage Story. Não utilizar mileage como desgaste, combustível, depreciação, redução de HP ou ganho mecânico. Registrar recorde de distância em uma sessão se dados disponíveis.

### 14.2. Marcos sugeridos

| km | Título | Recompensa visual sugerida |
|---:|---|---|
| 0 | Rookie | — |
| 100 | Street Runner | Adesivo |
| 500 | Night Rider | Pintura |
| 1.000 | Highway Veteran | Rodas |
| 2.500 | Midnight Specialist | Livery |
| 5.000 | Highway Legend | Aura I |
| 10.000 | Road Master | Aura II |
| 25.000 | Midnight King | Aura III |
| 50.000 | Immortal Machine | Aura IV |
| 100.000 | Eternal Legend | Aura lendária |

Marcos são autorais e ajustáveis à distância real das corridas. Medir duração média da campanha; não obrigar o jogador a chegar a 5.000 km para concluir o Story. Aura pode aparecer na garagem, Tuning Card ou apresentação da corrida, usando recursos visuais existentes, opcionalmente desligável. Se não houver sistema adequado, representar aura por moldura/insígnia do card até haver asset suportado. Não alterar desempenho, câmera, visibilidade ou colisão. A cor pode refletir prestígio/narrativa, pois não há obrigação de portar classificação de comportamento do VS de Wangan. Não adicionar PvP para definir aura. Desbloquear cada marco uma única vez, inclusive se uma corrida cruzar vários.

### 14.3. Cores por utilização

Inspirado na renovação do cartão físico, uma recompensa opcional de longo prazo é desbloquear uma nova cor a cada 60 corridas Story concluídas, até dez cores compatíveis (60–600). Não exigir renovação do save, taxa ou expiração. Não contabilizar abandonos. Se a cor já estiver desbloqueada por outro sistema, selecionar próxima válida ou conceder apenas reconhecimento, sem duplicação. Este é um sistema opcional caso o catálogo possua cores suficientes; não bloquear a implementação por falta de assets.

## 15. Driver Rank, títulos e recordes

### 15.1. Rank independente

Driver Rank representa experiência persistente, não a posição da Black List nem o setup. Escala proposta: N → C9…C1 → B9…B1 → A9…A1 → S9…S1 → SS9…SS1 → SSS (final opcional). A escala é autoral; adaptar se houver rank existente, mantendo namespace Story. Rank nunca diminui. Para não duplicar REP como requisito, usar Rank XP separado e apenas cosmético: primeira vitória principal +10, primeira vitória complementar +5, concluir capítulo principal +20, concluir arco complementar +10, vitória em replay +1 (opcional, limitar a 10 por dia de jogo ou não conceder; padrão recomendado: 0 para evitar dependência de relógio). A cada 50 XP, avançar um degrau até teto. Exibir progresso para próximo rank. Os valores são configuração de balanceamento; não exigir alcançar SSS para #1. Sem perda de XP em derrota.

### 15.2. Títulos

Títulos são colecionáveis, armazenados em inventário permanente do Story; o jogador escolhe qual exibir. Conceder uma vez por condição, sem efeito mecânico. Permitir trocar gratuitamente. Exemplos inspirados na filosofia do arcade, com nomes adaptáveis:

| Condição | Título sugerido |
|---|---|
| 5 episódios principais vencidos | Beginner Racer |
| 15 episódios | Wangan Racer (renomear para Midnight Racer no jogo) |
| 30 episódios | The Fastest Gene |
| 60 episódios | A Car Like No Other |
| 70 episódios | Tune Supremacist |
| 100 episódios | Midnight Expressway Legend |
| Campanha principal invicta | Undefeated Highway Dominator |
| BP10 | Power Maniac |
| BH10 | Handling Specialist |
| Full Tune 34 | Full Tuned Machine |
| Primeira configuração de cada perfil | DG/D/B/G/HG Specialist (opcional) |
| Black Card #10 | Listed |
| Black Card #5 | Elite Five |
| Black Card #3 | Midnight Elite |
| Black Card #1 | Most Wanted / Midnight King |
| Todos os complementares | Complete Legacy |
| Marcos de mileage | Conforme seção 14 |
| Recordes de streak | Conforme seção 15.3 |

Usar IDs distintos se títulos de sistemas diferentes tiverem mesmo nome ou preferir nomes únicos (ex.: #1 = Most Wanted, 25.000 km = Midnight King). Não copiar marcas ou títulos de terceiros quando inadequado; a lista de referência deve ser adaptada à linguagem do jogo. `unlockedTitles` e `equippedTitleId` separados; título inicial válido. Se múltiplos desbloqueios em uma corrida, apresentar todos sem substituir automaticamente o atual.

### 15.3. Vitórias consecutivas e invencibilidade

Persistir `racesCompleted`, `wins`, `losses`, `abandoned`, `currentWinStreak`, `bestWinStreak`, `mainWins`, `mainLosses`, `mainAbandons`, `uniqueMainClears`, `uniqueSideClears` e flags de campanha. Invariante: corridas concluídas = vitórias + derrotas, abandonos separados. Uma vitória em sessão Story validada incrementa streak; derrota válida zera; abandono iniciado após a corrida começar zera streak (evita burlar derrota), sem contar como derrota concluída. Crash/load antes de iniciar efetivamente não deve contar; política de interrupção após início deve ser explícita e recuperável. Replays e complementares entram no streak geral. O status `mainUnbeaten` é preservado apenas se não houver derrota/abandono em tentativas principais ainda não vencidas até o primeiro clear dos 100 episódios. Depois de coroação, congelar a conquista histórica; derrotas de replay não revogam título. Um `overallUnbeaten` opcional registra todas as sessões de campanha separadamente. Não confundir os dois. A UI deve explicar o critério.

| Streak | Apresentação sugerida |
|---:|---|
| 0–1 | Normal |
| 2–9 | Branco |
| 10–99 | Vermelho |
| 100–999 | Prata |
| 1.000+ | Dourado |

Se for possível alterar o velocímetro apenas no Story, desbloquear tema exclusivo por campanha invicta. Caso não haja suporte, usar moldura, emblema ou título exclusivo. Não modificar HUD global, não afetar outros modos e não alterar velocidade real. Um jogador que perde uma corrida ainda pode concluir toda a campanha e obter Full Tune, todas as posições e demais recompensas comuns.

## 16. Tuning Card — identidade digital do veículo

O Tuning Card é um perfil permanente da campanha e seu carro. Deve ser consultável na garagem, seleção de save, final de corrida e tela de campeão conforme padrões existentes. Não é moeda, item consumível nem exige renovação. Exibir informações reais, não preencher com números de exemplo.

| Grupo | Campos |
|---|---|
| Identidade | Nome do jogador, car ID, modelo, imagem/preview, cor, título equipado |
| Performance | HP atual, HP potencial, P/H, perfil DG/D/B/G/HG, tuning step /34, TP atual |
| História | Capítulo, EP atual, clears /100, side clears /36 ou teto real |
| Black List | Posição atual ou Unlisted, cards conquistados /10, REP |
| Prestígio | Driver Rank, XP, aura, títulos |
| Legado | Mileage acumulado, corridas, vitórias, derrotas, taxa de vitória |
| Recordes | Streak atual/melhor, campanha invicta, data de Story Clear |
| Dress-up | Nível / teto real, DP, peças equipadas |

Exemplo de leitura (ilustrativo): `AE86 · 740 HP / D · STEP 34/34 · #3 · 80/100 · 8.452,6 km · 27 WINS STREAK`. Não armazenar HP/perfil derivados como fonte de verdade; gerar da configuração atual. Exibir precisão adequada de km e não usar valores inexistentes. Se exportar card como imagem for trivial com ferramentas atuais, opcional; não é requisito. O card deve transmitir a ideia de que o jogador construiu uma máquina e uma reputação próprias.

## 17. Loop de gameplay e fluxo de telas

### 17.1. Hub de Story

Entrada no Story → New/Continue → seleção inicial se necessário → Story Hub. O hub oferece Story Map/Chapters, Black List, Garage/Car Setting, Tuning Card, Dress-up, Side Stories, opções de campanha e retorno aos modos. Mostrar próximo objetivo, posição, REP até convite, progresso de tuning, alertas de recompensas pendentes e capítulos novos. Não exigir abrir cinco telas após cada corrida; fornecer Continue e acesso rápido ao próximo episódio.

### 17.2. Fluxo de uma corrida

1. Selecionar capítulo e episódio disponível, validar requisitos e assets.
2. Mostrar briefing, rival/veículo, pista e setup atual; permitir ajuste dos AP.
3. Confirmar setup e criar sessão com IDs únicos, snapshot do carro e rival, fase de TP e regras de recompensa congeladas.
4. Reproduzir diálogo pré-corrida exclusivo, permitir skip; iniciar a corrida com engine e controles existentes.
5. Obter resultado pelo mecanismo existente; validar status e distância; não confiar apenas em animação de vitória.
6. Calcular recompensas e consequências numa função determinística: TP, DP, mileage, estatística, REP, rank XP, unlocks, flags e posição.
7. Persistir resultado atômico e ledger de sessão antes de exibir recompensa definitiva; se falhar, mostrar erro e recuperar sem duplicação.
8. Exibir resultado, fala pós-corrida, incremento de streak, barras, novo item, mileage, títulos, convites, card/posição se relevante.
9. Se houver upgrade pendente, abrir escolha P/H ou alocação de extra; salvar aplicação individual de crédito. Permitir sair com pendência segura, resolvendo-a antes da próxima corrida principal.
10. Continue, Retry, Replay ou Return to Hub conforme estado. Descartar contexto local da sessão.

### 17.3. Telas e elementos essenciais

| Tela | Conteúdo | Ações |
|---|---|---|
| New Story | Três veículos, comparação e confirmação | Selecionar, voltar |
| Story Hub | Objetivo atual, posição, REP, notificações | Continuar, garagem, mapa, extras |
| Chapter Map | 10 capítulos, 100 EP, estados e requisitos | Selecionar, rever |
| Side Story Map | Arcos, dependências e conclusão | Selecionar, voltar |
| Black List | Top 10 atual, alvos, cards históricos, convite | Ver alvo e desafio disponível |
| Pre-race | Rival, carro, pista, diálogo, HP/perfil | Ajustar setup, começar, voltar |
| Car Setting | Barras P/H, pontos extras, HP atual/potencial | Redistribuir, confirmar, cancelar |
| Tuning Reward | Barra TP, escolha P/H, próxima peça | Confirmar ou manter pendente |
| Parts | Trilhas P1–P10 e H1–H10, extras | Inspecionar |
| Dress-up | Barra DP, coleção, preview, slots | Equipar, remover, confirmar |
| Results | Vitória/derrota, TP, DP, km, REP, streak | Continuar, retry, hub |
| Tuning Card | Identidade e estatísticas completas | Ver títulos, voltar |
| Black Card Reveal | Selo, nova posição, reação narrativa | Continuar |
| Story Clear | #1, resumo, epílogo, conquistas | Pós-game, hub |

Estética: manter identidade visual atual, interface de arcade, feedback imediato, barras segmentadas, foco no carro, transições breves e leitura clara. Não alterar HUD dos modos existentes. Não exigir animação demorada após toda corrida; permitir skip/fast-forward visual sem pular persistência. Os indicadores devem funcionar com resolução e dispositivos de entrada já suportados.

## 18. Endgame — Endless Midnight

Após vencer EP100, manter acesso a todos os capítulos e complementares. Abrir Endless Midnight como seção interna do Story, não novo modo global. Reutilizar corridas e rivais existentes em encontros pós-game de revanche/legado, com falas próprias e overrides locais. Se desejar episódios numerados 101+, manter fora do denominador de 100, com IDs separados e progresso próprio. Proposta inicial: dez reencontros de epílogo, um por antigo Black Card, sem rebaixar jogador; implementar somente com conteúdo válido. Nenhum card novo obrigatório acima de #1. Permitir continuar evoluindo TP se ainda não Full Tune, DP, mileage, rank e títulos. O quadro original de conquistas permanece. O jogo pode apresentar todos os capítulos concluídos, mas extras incompletos continuam disponíveis. Não criar dificuldade infinita que altere física ou extrapole limites atuais.

## 19. Modelo de dados e contratos conceituais

Os seguintes campos não prescrevem tecnologia, banco, diretórios, classes ou linguagem. Adaptar ao padrão do projeto. Não introduzir uma dependência apenas para serialização.

### 19.1. Conteúdo estático versionado

| Registro | Campos mínimos |
|---|---|
| StoryContent | contentVersion, chapterIds, episodeIds, roleBindings, tuningRules, rewardRules |
| Chapter | id, order, title, synopsis, episodeIds, unlockConditions, targetCardPosition, introDialogueId, outroDialogueId |
| Episode | id, chapterId, kind, order, title, prerequisites, encounterId, rewardPolicyId, narrativeFlags, cardPosition? |
| Encounter | id, rivalId, rivalVehicleOverrideId?, raceConfigRef, allowedOverrides, dialogueSetId, difficultyTier? |
| DialogueSet | id, context entries, condition variants, fallback Story |
| SideArc | id, episodeIds, unlockConditions, completionRewardId, intro/outro |
| BlackCardDefinition | originalPosition, rivalId, mainEpisodeId, cardPresentation |
| MechanicalPart | id, track, level, compatibleVehicleIds/conditions, name, description, assetRef? |
| Cosmetic | id, slot, compatibility, assetRef, unlockSource, sequence |
| Title | id, displayName, conditions |
| MileageMilestone | id, meters, rewardIds |

Validação antes de iniciar campanha: IDs únicos; referências existentes; ausência de dependência circular; exatamente 100 EP principais e dez confrontos card no conteúdo final; posições únicas 1–10; nenhum capítulo impossível; nenhum diálogo obrigatório ausente; nenhum veículo/asset inválido; sequência de peça válida; recompensas não negativas; limiares REP alcançáveis; configuração de tuning monotônica; nenhum override fora de allowlist. Conteúdo incompleto deve ser sinalizado, não fingir completude.

### 19.2. Estado persistente

| Registro | Campos mínimos |
|---|---|
| CampaignProfile | campaignId, schemaVersion, contentVersion, playerName, selectedVehicleId, createdAt, updatedAt |
| StoryState | clearedEpisodeIds, available/derived flags, chapter states, frontier, narrativeFlags, seenDialogueIds, clearedSideArcIds |
| BlackListState | currentPositions, originalCardBindings/version, defeatedCardIds, currentPlayerPosition, invitations, notoriety |
| VehicleProgress | vehicleId, baseConfigVersion/ref, BP, BH, AP, extraPower, extraHandling, TP, pendingUpgradeIds, installedPartIds |
| DressUpState | DP, level, unlockedCosmeticIds, equippedBySlot, milestoneClaims |
| MileageState | distanceMeters, completedRaceCount, claimedMilestoneIds, auraLevel/derived |
| PrestigeState | rankXP, unlockedTitleIds, equippedTitleId, clearAchievements |
| Statistics | wins, losses, abandoned, streak, bestStreak, main counters, unbeaten flags, storyClear snapshot |
| RivalHistory | rivalId, encountersCompleted, wins/losses, lastEncounterId, relevant flags |
| RewardLedger | processedSessionIds, reward receipts, pending upgrade receipts, pending/acknowledged presentation |
| SessionRecovery | activeSessionId, episodeId, phase, started/finished state, result snapshot if available |

Derivar estados quando possível: `tuningStep`, HP, perfil, rank, available episodes, progresso, máximo de HP, aura por marcos. Se armazenados como cache, revalidar ao carregar. Não depender de nomes de exibição ou índices de array que mudam com conteúdo. Persistir referências estáveis. Não usar estado compartilhado dos outros modos como fonte de recompensas.

### 19.3. Eventos e responsabilidades

Usar mecanismo de eventos/serviços atual se existir. Contratos conceituais: StoryStarted, EpisodeSelected, StoryRaceStarted, StoryRaceFinished, RewardsCommitted, UpgradeApplied, CosmeticUnlocked, MileageMilestoneReached, EpisodeCleared, BlackCardDefeated, ChapterCleared, SideArcCleared, InvitationUnlocked, StoryCompleted. Eventos de UI não devem ser fonte de verdade de progressão. `StoryRaceFinished` deve carregar sessionId, campaignId, episodeId, resultado, distância válida e snapshot de fase, com validação. Cada efeito deve ter identificador idempotente. Não criar event bus global novo se o projeto não necessita.

### 19.4. Atomicidade e idempotência

Calcular resultado a partir de estado anterior + sessão validada + regras congeladas. Persistir alteração e marca de sessão processada de maneira indivisível, usando recursos de save existentes (transação, escrita temporária seguida de rename atômico, ou equivalente). Não assumir que uma API específica existe. Se resultado já processado, retornar recibo existente sem somar novamente. A animação de recompensa é reapresentável, mas a recompensa não. Upgrades pendentes possuem IDs próprios e aplicação idempotente, evitando duplo clique ou reload. Validar posição, progressão e inventário antes/depois. Falha de gravação não deve conceder vitória visual definitiva sem recuperação. Não sobrescrever save de outro modo.

### 19.5. Migração, recuperação e reset

Versionar schema e conteúdo. Preservar saves antigos dos outros modos. Se não houver Story, criar apenas quando usuário iniciar. Migrações devem ser determinísticas e não conceder recompensas duplicadas. Se um ID de asset sumir após atualização, preservar conquista histórica, substituir equipamento por default compatível e sinalizar lacuna. Não reatribuir Black Cards de campanha existente silenciosamente ao mudar catálogo. Save corrompido deve oferecer recuperação/backup se suportado, sem reset automático. Reiniciar Story exige confirmação explícita e afeta somente o perfil selecionado. Se múltiplos perfis, cada um possui carro, tuning, cards e mileage independentes. A saída de uma corrida incompleta deve seguir a política de abandono e recovery, sem permitir recarregar para farm de TP ou preservar streak de forma indevida.

## 20. Balanceamento de dificuldade e testes de conteúdo

Não introduzir arquétipos de IA ou reescrever oponente. Usar os níveis/perfis já disponíveis, escolha de rival, veículo, pista e configuração atual. Progressão de dificuldade deve ser testada com três carros iniciais, diferentes ordens P/H e setups. A campanha deve ser vencível com evolução natural; não exigir grind de side stories, compra, item estético ou DG específico. Inimigos não precisam ter exatamente o HP do jogador, mas dificuldade não deve escalar automaticamente de forma a anular todo upgrade. Se não houver dificuldade configurável, usar variedade de encontros existentes e documentar limites. Não inventar rubber banding, cheats de IA, multiplicadores ocultos, time limit ou mudança de modalidade para aumentar desafio.

Coletar em ambiente de teste: taxa de vitória por capítulo, número médio de tentativas, duração, evolução de TP, DP, mileage, uso de setups, FPS e falhas de save. Usar métricas apenas para ajustar parâmetros autorizados e conteúdo. Não adicionar telemetria externa obrigatória. Validar que uma corrida difícil é difícil por desafio existente e não por quebra de dirigibilidade. Testar a rota ideal: EP20 step20, EP40 step30, EP50 step31, EP60 step32, EP80 step33, EP100 step34, com aplicações de créditos e sem extras. Testar que não há diferença entre stock Story e stock em modo comparável além de dados narrativos/condições de corrida.

## 21. Plano de implementação incremental

| Fase | Entrega | Dependência e condição de saída |
|---|---|---|
| 0 | Auditoria, baseline e mapeamento | Inventário real de rivais/carros/pistas e parâmetros permitidos |
| 1 | Fundação Story e isolamento | New/Continue, seleção 3 carros, save separado, sessão local, regressão dos modos |
| 2 | Motor de campanha | Estados de capítulos, EP, dependências, retry/replay, resultados atômicos |
| 3 | Tuning básico | TP, 20 peças/pontos, pendências e escolhas, progressão verificável |
| 4 | Additional/Fine e Car Setting | 14 AP, HP, perfis, configuração local validada |
| 5 | Rivais e diálogos | Overrides por encontro, condições, continuidade, primeiros capítulos jogáveis |
| 6 | Black List e notoriedade | Convites, cards, quadro de posições, promoção idempotente |
| 7 | Conteúdo principal | 100 episódios com rivais e falas reais, dez finais, sem lacunas silenciosas |
| 8 | Side stories | 12 arcos/36 EP, diálogos próprios, recompensas e dependências |
| 9 | Mileage e Tuning Card | Distância, marcos, perfil digital e histórico |
| 10 | Dress-up | DP, catálogo compatível, inventário, equipagem local |
| 11 | Prestígio | Rank, títulos, streak, invencibilidade e auras |
| 12 | Endgame e acabamento | Epílogo, replay, extras pós-game, UX, acessibilidade e balanceamento |
| 13 | QA final | Testes unitários/integrados, campanha completa, regressão de todos os modos |

Implementar em fatias verticais jogáveis, com testes a cada fase. Não substituir sistemas existentes em massa. A ordem de fases pode ser ajustada pelo agente conforme arquitetura, desde que isolamento seja implementado e verificado antes do tuning e overrides. Um protótipo de três episódios, incluindo um rival recorrente, é útil como validação, mas não é considerado entrega final dos 100 episódios.

## 22. Critérios de aceite e matriz de QA

| ID | Cenário | Resultado esperado |
|---|---|---|
| ISO-01 | Iniciar corrida não Story antes/depois de Full Tune | Mesmo setup original, controles e comportamento |
| ISO-02 | Rival usa carro alternativo em Story, depois outro modo | Carro original e diálogos originais preservados |
| ISO-03 | Equipar cosmético Story, sair/reiniciar | Nenhum vazamento visual ou de save |
| ISO-04 | Abortar corrida Story em diferentes telas | Contexto descartado; sem override residual |
| ISO-05 | Comparar definições globais antes/depois | Nenhuma mutação de conteúdo global |
| NEW-01 | Iniciar campanha | Três veículos reais; save isolado e estado stock |
| NEW-02 | Continuar campanha após reinício | Mesmo carro, estado e setup |
| ST-01 | Tentar EP5 sem 1–4 concluídos | Bloqueado, requisito legível |
| ST-02 | Vencer EP1–4 em ordens diferentes | Falas consistentes; EP5 disponível |
| ST-03 | Perder episódio | Não libera próximo, permite retry, regras de TP válidas |
| ST-04 | Vencer EP já concluído | Sem REP/flag/posição duplicada |
| ST-05 | Completar 100 principais sem extras | Story Clear, #1 e dez cards |
| SIDE-01 | Completar extra tardiamente | Diálogo condicional correto; sem bloquear campanha |
| SIDE-02 | Vencer Black Card em side story | Não promove posição nem concede card principal |
| DLG-01 | R-A em EP01, EP12, EP32 | Mesma identidade, falas próprias, carro local válido |
| DLG-02 | Derrota, retry, vitória, replay | Quatro contextos corretos, sem repetir revelação |
| DLG-03 | Skip de introdução ou recompensa | Flags e persistência corretas |
| DLG-04 | Opcional não concluído | Diálogo principal não presume evento opcional |
| BL-01 | REP suficiente sem requisitos de EP | Convite bloqueado |
| BL-02 | Nove EP concluídos no capítulo | Convite disponível sem grind |
| BL-03 | Vencer #10 | Entrada na lista, dez posições únicas, selo |
| BL-04 | Vencer #9 depois de #10 | Promoção e troca de posições coerentes |
| BL-05 | Replay de card vencido | Nenhuma promoção duplicada |
| BL-06 | Perder desafio oficial | Posição atual preservada, convite reaberto |
| TP-01 | Vitória EP01 com 0 TP | Um crédito, escolha P/H |
| TP-02 | Derrota EP02 | +50 TP, nenhum unlock de episódio |
| TP-03 | Alcançar BP10 | Power básico indisponível, Handling disponível |
| TP-04 | Rota ideal 100 EP | Steps 20/30/32/34 nos marcos |
| TP-05 | Replay EP01 após EP40 | Taxa da fase atual, sem farm da taxa antiga |
| TP-06 | Teto de fase com pendências | Sem overflow de estágio ou crédito perdido já concedido |
| TP-07 | Full Tune | Não concede step35, demais progressões continuam |
| TP-08 | Progresso abaixo de fase anterior | Catch-up funciona sem ultrapassar teto |
| SET-01 | Redistribuir AP | Soma conservada, BP/BH imutáveis |
| SET-02 | Cancelar setup | Restaura configuração salva |
| SET-03 | Iniciar corrida duas vezes | Sem multiplicação cumulativa |
| SET-04 | Delta -7,-6,-3,-2,2,3,6,7 | HG/G/G/B/B/D/D/DG, respectivamente |
| SET-05 | Carro com HP base maior que referência inicial | Nenhuma redução de HP por upgrade P |
| PHY-01 | Stock Story em corrida equivalente | Game feel e física do baseline |
| PHY-02 | Full Tune DG/HG em pistas existentes | Sem quebra de drift, colisão, câmera ou controle |
| PHY-03 | Parâmetro ausente | Sem mecânica nova; limitação registrada |
| DP-01 | Saldo 80 DP + 150 | Dois desbloqueios válidos, resto 30, se catálogo permite |
| DP-02 | Item incompatível | Não desbloqueia asset inválido nem modifica veículo global |
| DP-03 | Dress-up máximo | Customização livre, sem bônus mecânico |
| KM-01 | Corrida de 12,7 km após 350 km | 362,7 km |
| KM-02 | Pausa, teleport, respawn | Distância artificial não contabilizada |
| KM-03 | Derrota concluída | Mileage conta uma vez |
| KM-04 | Cruzar dois marcos numa corrida | Ambos desbloqueados uma vez |
| STAT-01 | Vitória, vitória, derrota | Streak 0, recorde 2 |
| STAT-02 | Abandono após start | Streak reset conforme política, sem TP/DP |
| STAT-03 | Campanha invicta + derrota em replay posterior | Conquista histórica preservada |
| SAVE-01 | Reload após resultado | Recibo idempotente, sem duplicar recompensas |
| SAVE-02 | Fechar app com upgrade pendente | Crédito recuperável e aplicável uma vez |
| SAVE-03 | Falha durante gravação | Estado antigo íntegro ou novo íntegro, sem mistura |
| SAVE-04 | Reset Story | Outros modos e perfis intactos |
| DATA-01 | Referência inválida/ciclo | Validação sinaliza lacuna; sem corrida quebrada |
| END-01 | #1 e pós-game | Cards e posição preservados, outras progressões continuam |
| UI-01 | Teclado/gamepad/resoluções existentes | Navegação, leitura e ações funcionais |
| UI-02 | Recompensas múltiplas | Exibir todas ou resumo, sem bloquear input indevidamente |

Adicionar testes unitários para fórmulas, tetos, dependências, condições de diálogos, seleção de recompensas e idempotência. Testes de integração devem executar ciclo de corrida e save real. Testes de regressão devem cobrir todos os modos existentes. Simular campanha completa por teste de estado para validar curva sem precisar dirigir 100 corridas manualmente; complementar com playtest real representativo. Não afirmar que teste passou se não foi executado.

## 23. Definition of Done e entregáveis do agente

A entrega completa deve conter:

- Mapeamento de arquitetura e inventário dos sistemas reutilizados; lista de parâmetros autorizados e justificativa de qualquer adaptação.
- Story funcional com seleção dos três carros, save exclusivo, 10 capítulos, 100 episódios principais, 10 rivais Black Card existentes e progressão até #1.
- Capítulos complementares e seus diálogos, com dependências válidas e conteúdo contextualizado. Meta de 12 arcos/36 episódios; lacunas de assets/rivais reportadas explicitamente.
- Reutilização de rivais existentes com ocorrências repetidas, carros alternativos válidos e diálogos Story independentes.
- TP, 34 estágios, 20 peças básicas, 14 AP, HP, P/H, cinco perfis, Car Setting e modificadores compatíveis com física atual.
- DP, inventário e equipagem visual local conforme catálogo real; mileage, marcos, auras ou fallback visual, ranks, títulos, streak e Tuning Card.
- Black List, convites, notoriedade, cards, epílogo e pós-game sem perda de conquistas.
- Regras de save, recuperação, atomicidade e testes de não vazamento.
- Registro de testes executados, resultados, limitações, decisões de balanceamento e conteúdo faltante. Não declarar completo se os critérios não foram atendidos.

O agente deve apresentar um resumo final de arquivos alterados, como iniciar o Story, como testar o fluxo, decisões de integração, lista de assets/identidades reais usados e testes executados. Não alterar escopo para resolver lacunas sem autorização. Não substituir o conteúdo narrativo por placeholders permanentes: os papéis R-A/BC10 são instrumentos de planejamento, e a entrega deve resolvê-los para os rivais reais do projeto.

## 24. Diretriz final de produto

O Story deve fazer o jogador lembrar de seu primeiro carro, reconhecer os rivais que encontrou várias vezes e perceber que o veículo e sua reputação evoluíram juntos. Cada corrida deve oferecer progresso claro — narrativo, mecânico, visual, histórico ou de prestígio — sem transformar o jogo em simulador, RPG monetário ou sistema de grind obrigatório. O protagonista começa desconhecido e termina com uma identidade: o carro que construiu, os dez Black Cards que venceu, a quilometragem que percorreu e o nome que conquistou.

**Preservar integralmente a jogabilidade arcade do jogo. Adaptar a especificação ao Midnight Miami Drift existente. Todos os sistemas desta especificação pertencem exclusivamente ao Story Mode.**
