# Midnight Miami Drift — Story Mode

**Feature Specification — Story Progression & Vehicle Tuning**<br>
**Escopo:** implementação do modo Story e de seus sistemas exclusivos de progressão.<br>
**Status:** especificação funcional para implementação.

## 1. Objetivo

Implementar uma campanha single-player inspirada na progressão de Initial D e Wangan Midnight, na qual o jogador começa como um piloto desconhecido, escolhe seu primeiro carro, disputa episódios, conquista recompensas, evolui sua garagem e progride até se tornar uma lenda das corridas noturnas.

**Preservar integralmente a jogabilidade arcade do jogo.**

O Story deve funcionar como uma camada independente de progressão sobre a experiência de corrida existente, sem reformular a física, os controles ou as regras globais do Midnight Miami Drift.

## 2. Guardrails obrigatórios

- Preservar integralmente a jogabilidade arcade do jogo.
- Não modificar a física base, os controles ou as mecânicas existentes de drift, tráfego e colisões.
- Não introduzir nitro ou outras mecânicas de corrida inexistentes.
- Não transformar o jogo em um simulador automotivo.
- Não alterar os atributos originais, a disponibilidade, a classificação ou a configuração global dos veículos.
- Aplicar upgrades, classes evolutivas, setups e modificadores de performance exclusivamente no contexto do Story.
- Manter economia, garagem, reputação, desbloqueios, estatísticas e persistência do Story independentes dos demais modos.
- Não transferir veículos adquiridos, recompensas, customizações ou progresso para outros modos, nem importar progressão deles.
- Preservar todas as regras, dificuldades, resultados e desbloqueios dos modos existentes.
- Exigir a escolha de um dos três veículos iniciais ao começar uma nova campanha.
- Garantir que os três veículos iniciais sejam viáveis durante a campanha.
- Permitir concluir a campanha sem exigir a maximização de todos os upgrades.
- Reutilizar os sistemas e assets existentes sempre que possível.
- Não presumir uma arquitetura, stack, estrutura de arquivos, framework de interface ou formato de armazenamento. Inspecionar o projeto e seguir suas convenções.

### 2.1. Fora do escopo

Esta especificação não define modalidades de corrida, fichas ou comportamentos de rivais, arquétipos de IA, regras especiais para adversários ou novas mecânicas de direção. Os confrontos e episódios devem utilizar as capacidades de corrida já existentes. A menção a bosses indica apenas a posição do confronto na estrutura da campanha.

## 3. Isolamento do Story

O Story deve possuir um contexto próprio de execução e uma progressão persistente separada. O catálogo e os assets de veículos podem ser reutilizados como referência, mas não devem ser modificados pelo Story.

| Sistema | Story | Demais modos |
|---|---|---|
| Veículos e física base | Reutilizados | Sem alterações |
| Garagem e propriedade | Independentes | Sem alterações |
| Upgrades e tuning | Exclusivos | Não recebem os do Story |
| Classes evolutivas | Exclusivas | Não substituem classes existentes |
| Credits, Tuning Points e Reputation | Exclusivos | Não compartilham recursos |
| Capítulos, episódios e ranks | Exclusivos | Sem alterações |
| Customizações e colecionáveis | Exclusivos | Não recebem os do Story |
| Persistência e estatísticas | Independentes | Sem alterações |

### 3.1. Regras de isolamento

- Os atributos originais do veículo são a referência imutável para calcular a performance efetiva no Story.
- Os modificadores devem ser resolvidos para o veículo escolhido e para a corrida atual, sem escrever nos parâmetros globais do catálogo.
- A performance efetiva deve ser recalculada a partir dos atributos base, upgrades instalados e setup ativo; nunca a partir de uma performance já modificada.
- Corridas fora do Story devem usar exatamente os mecanismos de configuração que utilizavam antes desta feature.
- Ao abandonar, concluir, reiniciar ou trocar de modo, descartar o contexto temporário da corrida do Story, sem perder o progresso que já tenha sido salvo.
- Reiniciar ou excluir uma campanha não pode apagar ou modificar dados de outros modos.
- A aquisição de um carro no Story não altera sua disponibilidade fora da campanha, e vice-versa.

## 4. Fluxo de navegação e gameplay loop

### 4.1. Nova campanha

```mermaid
flowchart TD
    A[Story Mode] --> B[New Story]
    B --> C[Starter Car Selection]
    C --> D[Confirmar veículo inicial]
    D --> E[Story Garage]
    E --> F[Chapter / Episode Selection]
    F --> G[Preparar veículo e setup]
    G --> H[Race]
    H --> I[Race Results]
    I --> J[Receber recompensas e salvar progresso]
    J --> K[Avançar ou repetir episódio]
    J --> E
    K --> F
```

### 4.2. Continuação da campanha

Ao selecionar Continue Story, carregar o progresso salvo e permitir que o jogador retorne à garagem e à seleção de episódios sem repetir a escolha inicial do veículo.

### 4.3. Navegação mínima

| Área | Finalidade |
|---|---|
| Story Menu | Iniciar, continuar ou reiniciar a campanha |
| Starter Car Selection | Escolher o primeiro carro de uma nova campanha |
| Story Garage | Gerenciar carros, upgrades, tuning e customizações |
| Chapter / Episode Selection | Consultar progresso e escolher episódio disponível |
| Race | Executar a corrida com a jogabilidade existente |
| Race Results | Exibir desempenho, recompensas e próximos passos |

Os nomes são referências funcionais e podem ser adaptados às convenções de UI já presentes no jogo.

## 5. Starter Car Selection

### 5.1. Veículos iniciais

Ao iniciar uma nova campanha, o jogador deverá obrigatoriamente escolher **um entre exatamente três veículos iniciais**, gratuitamente:

| Veículo | Identidade | Características desejadas |
|---|---|---|
| Ferrari | Power Specialist | Potência e velocidade máxima |
| BMW | Balanced Performer | Equilíbrio entre aceleração, estabilidade e controle |
| Toyota AE86 | Technical Specialist | Agilidade, curvas e controle de drift |

Utilizar os modelos Ferrari, BMW e AE86 disponíveis no catálogo atual. Não escolher arbitrariamente versões específicas nem substituir assets existentes. Se algum dos três estiver ausente ou houver mais de um modelo elegível sem definição clara, registrar essa pendência e não introduzir substituições silenciosas.

### 5.2. Experiência visual

A tela deverá ser inspirada na seleção inicial de carros de Need for Speed (2015, também referido como Need for Speed 2016, ano de lançamento para PC).

A referência é a experiência de escolha cinematográfica em uma garagem, e não a reprodução literal da interface ou de assets de outro jogo.

Requisitos:

- Apresentar os três veículos como opções de uma mesma seleção em ambiente de garagem, aproveitando recursos visuais existentes.
- Permitir navegar entre os carros com os controles de navegação já suportados pelo jogo.
- Destacar o veículo atualmente selecionado.
- Exibir nome, identidade de pilotagem e atributos comparáveis do veículo em foco.
- Permitir inspecionar as alternativas antes de confirmar.
- Exigir uma confirmação explícita antes de registrar a escolha.
- Apresentar a tela antes do primeiro episódio, apenas em campanhas novas.

### 5.3. Regras de aquisição

- A escolha inicial é gratuita e não consome Credits ou Tuning Points.
- Apenas o carro confirmado será adicionado gratuitamente à garagem.
- O veículo inicial começa com todos os componentes no nível Stock (LV. 0) e setup Balanced.
- Persistir a escolha e a aquisição antes de permitir acesso ao primeiro episódio.
- Cancelar a seleção antes de confirmar não concede nenhum carro.
- A confirmação repetida ou o recarregamento da tela não pode duplicar a aquisição gratuita.
- Os dois carros não escolhidos poderão ser adquiridos posteriormente na garagem, mediante Credits.
- Continuar uma campanha existente não concede um novo veículo inicial.
- Todos os carros devem permanecer viáveis ao longo da campanha, sem que um seja automaticamente a melhor escolha para todas as situações.
- A escolha não afeta a disponibilidade ou os atributos dos carros em qualquer outro modo.

### 5.4. Atributos iniciais ilustrativos

Escala de apresentação de 0 a 100, exclusivamente como exemplo de identidade e balanceamento:

| Atributo | Ferrari | BMW | AE86 |
|---|---:|---:|---:|
| Top Speed | 85 | 70 | 55 |
| Acceleration | 80 | 70 | 65 |
| Handling | 55 | 75 | 85 |
| Braking | 70 | 70 | 65 |
| Drift Control | 50 | 75 | 90 |
| Stability | 60 | 75 | 80 |

**Esses valores não devem sobrescrever as configurações atuais dos veículos.** Utilizar os atributos reais já existentes e normalizá-los para apresentação quando necessário. Caso a identidade esperada não corresponda ao comportamento atual, avaliar o balanceamento somente no Story, respeitando os guardrails.

## 6. Estrutura da campanha

A campanha terá seis capítulos, com cinco episódios cada. O quinto episódio de cada capítulo será o confronto final (Boss) daquele capítulo. Total: 30 episódios.

| Capítulo | Nome | Episódios |
|---|---|---:|
| 01 | The New Blood | 5 |
| 02 | Underground Kings | 5 |
| 03 | The Drift Syndicate | 5 |
| 04 | Highway Demons | 5 |
| 05 | Midnight Royalty | 5 |
| 06 | The Last Legend | 5 |

### 6.1. Progressão e desbloqueio

- Após confirmar o carro inicial, disponibilizar o primeiro episódio do primeiro capítulo.
- A conclusão com vitória de um episódio desbloqueia o episódio seguinte.
- O quinto episódio só fica disponível após a conclusão dos quatro anteriores.
- A conclusão do quinto episódio desbloqueia o capítulo seguinte e seu primeiro episódio.
- A dificuldade deve aumentar gradualmente usando os recursos existentes, sem modificar a dificuldade global dos demais modos.
- O jogador pode repetir episódios concluídos para obter recursos e melhorar seus resultados.
- Uma derrota não remove episódios desbloqueados, veículos, upgrades ou reputação já conquistados.
- O último episódio do capítulo 06 marca a conclusão da campanha.

### 6.2. Estados de episódio

| Estado | Comportamento |
|---|---|
| Locked | Visível, mas não selecionável |
| Available | Disponível para jogar |
| Completed | Já concluído; pode ser repetido |

Exibir o progresso por capítulo (por exemplo, 2/5), o melhor rank de cada episódio concluído e a distinção visual do último episódio. Não exigir rank S ou classe mínima para desbloquear o próximo episódio.

## 7. Economia do Story

O Story possui três recursos independentes, inicialmente sem transferência de saldo de outros modos.

| Recurso | Sigla | Finalidade |
|---|---|---|
| Credits | CR | Compra de veículos e customizações visuais |
| Tuning Points | TP | Compra de upgrades de performance |
| Reputation | RP | Progressão do ranking do piloto e desbloqueios da campanha |

### 7.1. Regras econômicas

- CR e TP são saldos consumíveis e nunca podem ficar negativos.
- RP é uma métrica acumulativa, não consumida por compras.
- As recompensas da campanha devem alimentar apenas a economia do Story.
- Nenhum recurso pode ser ganho, consumido ou transferido por outros modos.
- Compras devem validar disponibilidade, custo, saldo e pré-requisitos antes de conceder o item.
- A dedução do saldo e a aquisição devem ser persistidas como uma única operação lógica, evitando cobranças sem entrega ou entrega sem cobrança.
- O jogador não deve ficar preso definitivamente por falta de recursos; episódios concluídos e recompensas reduzidas por derrota devem permitir evolução.
- Custos de veículos, customizações e valores definitivos das recompensas devem ser balanceados com o catálogo e duração reais da campanha.

## 8. Story Garage

A garagem do Story é independente da seleção global de veículos.

### 8.1. Funcionalidades

- Listar os carros adquiridos na campanha e os disponíveis para compra.
- Exibir atributos Stock e atributos efetivos do carro em foco.
- Selecionar um carro adquirido para disputar episódios.
- Comprar veículos com Credits.
- Consultar, adquirir e instalar upgrades com Tuning Points.
- Ajustar o setup Power vs. Handling quando disponível.
- Visualizar e aplicar customizações desbloqueadas.
- Exibir a classe de performance e o progresso de evolução do veículo.

### 8.2. Propriedade e progressão individual

Cada veículo adquirido deve possuir uma identidade de instância distinta da identidade do modelo de catálogo. Registrar, conceitualmente:

| Informação | Finalidade |
|---|---|
| Identidade do veículo adquirido | Identificar a instância na garagem |
| Modelo de referência | Reutilizar o catálogo e assets atuais |
| Níveis de componentes | Evolução permanente da instância |
| Setup ativo | Distribuição atual de performance |
| Customizações | Aparência exclusiva da instância |
| Estatísticas de utilização | Histórico do veículo no Story |

Caso a garagem permita adquirir duas instâncias do mesmo modelo, elas devem evoluir independentemente. Comprar ou selecionar outro carro não transfere upgrades do carro anterior. A reputação e o avanço da campanha permanecem vinculados ao perfil do Story.

## 9. Sistema de upgrades de performance

### 9.1. Categorias de componentes

| Componente | Efeito principal | Efeito secundário |
|---|---|---|
| Engine | Top Speed | Acceleration |
| Turbo | Acceleration | Retomada e Top Speed |
| Transmission | Acceleration | Recuperação de velocidade |
| Suspension | Handling | Stability e controle nas curvas |
| Tires | Handling | Aderência e conservação de velocidade |
| Brakes | Braking | Precisão na entrada das curvas |
| Differential | Drift Control | Stability e recuperação na saída do drift |
| Weight Reduction | Acceleration | Handling e agilidade |

Esses componentes representam categorias arcade de evolução, não uma simulação de engenharia automotiva. Seus efeitos devem ser associados aos parâmetros equivalentes já disponíveis no jogo. Não introduzir sistemas de turbo lag, temperatura, desgaste, troca de marchas ou modelos físicos inexistentes para justificar um upgrade.

### 9.2. Níveis e custos

Cada categoria possui seis estados, incluindo Stock, e cinco upgrades compráveis.

| Nível | Nome | Custo incremental sugerido |
|---|---|---:|
| LV. 0 | Stock | 0 TP |
| LV. 1 | Street | 100 TP |
| LV. 2 | Sport | 200 TP |
| LV. 3 | Racing | 350 TP |
| LV. 4 | Professional | 550 TP |
| LV. 5 | Ultimate | 800 TP |

- Custo para maximizar um componente: 2.000 TP.
- Quantidade de upgrades por carro: 8 categorias × 5 níveis = 40 upgrades.
- Custo para maximizar um carro: 16.000 TP, seguindo a tabela proposta.
- Os níveis devem ser adquiridos sequencialmente.
- O custo da tabela representa a compra do próximo nível, não o custo acumulado.
- A compra instala o novo nível na instância selecionada; o efeito do nível anterior é substituído pelo efeito total do novo nível.
- Não permitir compra de um nível já instalado, acima do máximo ou ainda bloqueado pelo capítulo.
- Não permitir saldo negativo nem conceder upgrades gratuitamente por erro de navegação.

### 9.3. Desbloqueio de níveis

| Capítulo disponível | Nível máximo liberado | Classe esperada (referência) |
|---|---|---|
| 01 | Street | D–C |
| 02 | Sport | C–B |
| 03 | Racing | B–A |
| 04 | Professional | A–S |
| 05 | Ultimate | S–S+ |
| 06 | Todos | S+ |

O desbloqueio de um capítulo libera a possibilidade de compra do respectivo nível para os veículos do Story, mas não instala peças automaticamente. Os níveis anteriores permanecem acessíveis. A classe esperada é uma recomendação, não um bloqueio de acesso.

### 9.4. Aplicação dos efeitos

- Resolver os parâmetros efetivos a partir da configuração original do modelo e dos níveis de cada componente.
- Usar efeitos limitados e configuráveis, adequados à escala e às unidades de cada parâmetro existente.
- Definir limites de segurança de gameplay para preservar o drift, a capacidade de frenagem, a velocidade em curvas e a estabilidade.
- Evitar crescimento descontrolado quando múltiplas categorias influenciam o mesmo atributo.
- Recalcular a performance ao alterar um componente ou setup; nunca somar novamente efeitos já aplicados.
- O nível Stock, combinado com setup Balanced, deve reproduzir o comportamento original do carro.
- Se não houver parâmetro existente que corresponda a um efeito proposto, não criar uma nova mecânica de corrida sem aprovação. Registrar a lacuna para avaliação.

## 10. Atributos e classes evolutivas

### 10.1. Atributos apresentados

| Atributo | Significado |
|---|---|
| Top Speed | Velocidade máxima |
| Acceleration | Capacidade de ganhar e recuperar velocidade |
| Handling | Resposta aos comandos de direção |
| Braking | Eficiência de desaceleração |
| Drift Control | Capacidade de iniciar, controlar e recuperar o drift, conforme as mecânicas existentes |
| Stability | Estabilidade durante curvas e mudanças de direção |

A interface pode normalizar os atributos em uma escala de 0 a 100. A escala visual não é a unidade interna da física e não deve ser utilizada diretamente para substituir seus parâmetros.

Exibir a comparação Stock × Tuned e o impacto do próximo nível antes da compra. A previsão deve refletir a mesma regra usada para calcular os efeitos efetivos.

### 10.2. Classes do Story

| Classe | Referência de evolução |
|---|---|
| D | Stock |
| C | Street |
| B | Sport |
| A | Racing |
| S | Professional |
| S+ | Ultimate |

A classe deve considerar o conjunto de atributos de performance, e não somente a potência do motor. As descrições acima são referências de progressão, não uma correspondência obrigatória com o nível de uma peça.

- A classe é calculada a partir da evolução permanente do veículo, sem oscilar a cada alteração reversível de setup.
- Carros de modelos diferentes podem apresentar classes iniciais e ritmos de evolução distintos se o balanceamento exigir.
- Os limites e pesos da classificação devem ser definidos de acordo com o comportamento real dos carros.
- A classificação evolutiva pertence exclusivamente ao Story e não substitui nenhuma classificação existente.
- Nenhuma classe mínima impede que um jogador tente um episódio disponível.

## 11. Power vs. Handling

Inspirado no sistema de Wangan Midnight, este ajuste permite redistribuir a performance disponível de um veículo antes de uma corrida, favorecendo velocidade ou controle sem comprar uma nova peça.

| Preset | Benefício | Contrapartida |
|---|---|---|
| Technical | Handling, estabilidade e controle | Menor velocidade máxima |
| Balanced | Configuração neutra | Sem especialização adicional |
| High Speed | Velocidade e aceleração | Menor controle e estabilidade |

### 11.1. Regras

- O ajuste deve ser reversível e gratuito.
- Disponibilizar os presets e, se compatível com a interface do jogo, um seletor contínuo entre Handling e Power.
- Referência visual: Balanced = 50% Power / 50% Handling; extremos sugeridos = 20/80 e 80/20.
- Esses percentuais representam a posição do seletor, não multiplicadores físicos diretos.
- Aplicar ganhos e contrapartidas limitados aos parâmetros existentes. Não conceder aumento irrestrito de todos os atributos.
- Calcular o setup sobre os upgrades permanentes, sem alterar os níveis instalados.
- Salvar o setup por veículo e aplicá-lo apenas nas corridas do Story.
- A alteração acontece na preparação da corrida, não durante a corrida.
- O setup inicial é Balanced. Caso o recurso seja liberado posteriormente, Balanced permanece ativo até seu desbloqueio.

O momento exato de desbloqueio é uma decisão de balanceamento ainda não definida; pode ser configurado por capítulo, sem exigir mudança na estrutura do sistema.

## 12. Race Results e recompensas

Ao finalizar uma corrida do Story, exibir resultado, rank obtido, recompensas, melhor resultado e informações sobre desbloqueios. Permitir avançar, repetir ou retornar à garagem conforme o estado da campanha.

### 12.1. Exemplo de recompensa por primeira vitória

| Componente | Credits |
|---|---:|
| Race Victory | 1.000 CR |
| Clean Driving Bonus | 250 CR |
| Drift Bonus | 150 CR |
| Overtake Bonus | 100 CR |
| First Clear Bonus | 500 CR |
| **Total ilustrativo** | **2.000 CR** |

Outros recursos ilustrativos: +150 TP e +300 RP.

Esses valores não são obrigatórios para todas as corridas. Utilizar bônus somente quando o jogo já oferecer indicadores confiáveis para calculá-los. A ausência de um indicador não autoriza criar uma mecânica de corrida nova.

### 12.2. Regras de concessão

- Vitória: conceder a recompensa aplicável, registrar conclusão e liberar o próximo episódio quando cabível.
- Derrota válida: conceder recompensa reduzida de participação ou desempenho, sem marcar o episódio como concluído.
- Abandono: não conceder recompensas por corrida concluída.
- Repetição: conceder recompensas recorrentes e permitir melhorar o resultado.
- First Clear Bonus: conceder uma única vez por episódio na campanha, apenas na primeira vitória.
- Processar cada resultado de corrida no máximo uma vez, mesmo que a tela seja reaberta ou o jogo recarregado.
- Persistir recompensas, resultado, conclusão e desbloqueios de forma consistente para evitar duplicação ou perda de progresso.

### 12.3. Balanceamento econômico

O exemplo de 150 TP por vitória é meramente ilustrativo. Trinta vitórias nesse valor renderiam 4.500 TP, aproximadamente 28% do custo de maximização de um carro. Ajustar a curva de recompensas de acordo com a quantidade desejada de upgrades durante a campanha e a repetição opcional no pós-campanha. Não exigir grind excessivo nem maximização para avançar.

## 13. Ranking de desempenho por episódio

| Rank | Descrição |
|---|---|
| S | Exceptional |
| A | Excellent |
| B | Good |
| C | Average |
| D | Poor |
| F | Failed |

- Calcular o rank usando o resultado da corrida e indicadores já existentes.
- Definir critérios consistentes e configuráveis de classificação, adequados a cada episódio.
- Uma derrota recebe F; uma vitória pode receber D, C, B, A ou S.
- Persistir o melhor rank obtido em cada episódio.
- Uma tentativa pior não substitui o melhor rank anterior.
- Registrar a conclusão separadamente do rank; qualquer vitória válida libera o próximo episódio.
- O rank de episódio não modifica os rankings de outros modos.

## 14. Reputation e ranking do piloto

A reputação representa a trajetória do jogador e pertence ao perfil do Story, não ao veículo.

| Rank | Título |
|---|---|
| F | Newcomer |
| E | Rookie |
| D | Street Racer |
| C | Challenger |
| B | Underground Pro |
| A | Street Elite |
| S | Midnight King |
| SS | Street Legend |

- Iniciar a campanha no nível F, com RP inicial zero.
- Conceder RP conforme os resultados válidos do Story.
- A classificação do piloto deve progredir conforme limites acumulativos de RP.
- Trocar ou adquirir um veículo não reseta a reputação.
- Reputação pode liberar conteúdos do Story, como itens cosméticos e veículos, mas não deve bloquear o avanço de episódios já disponíveis por conclusão.
- Reputação não concede bônus diretos de performance.
- Os limites de RP entre ranks devem ser configuráveis e balanceados após avaliação da economia.
- Manter distintos o rank de desempenho de um episódio, o rank de reputação do piloto e a classe de performance de um veículo.

## 15. Customização e colecionáveis

A customização estética deve permanecer separada da evolução de performance.

| Categoria | Conteúdo |
|---|---|
| Exterior | Body kits, capôs e para-choques |
| Wheels | Rodas personalizadas |
| Spoilers | Aerofólios |
| Paint | Cores especiais |
| Liveries | Pinturas e adesivos |
| Dashboard | Instrumentos personalizados |
| Audio | Trilhas sonoras desbloqueáveis |
| Titles | Títulos de piloto |
| Trophies | Troféus da campanha |
| Vehicles | Veículos colecionáveis |

- Utilizar os assets e recursos compatíveis disponíveis no projeto; não pressupor que todas as categorias possuem assets ou suporte de renderização.
- Itens poderão ser obtidos por compra com CR ou por desbloqueios de campanha e reputação.
- Não atribuir bônus de performance a customizações cosméticas.
- Itens e veículos colecionáveis adquiridos no Story não são liberados nos demais modos.
- Exibir apenas as opções efetivamente implementadas; registrar categorias que dependem de assets ou suporte ausentes.

## 16. Persistência de dados

O progresso do Story deve sobreviver ao encerramento e à reabertura do jogo, utilizando o mecanismo de persistência compatível com a arquitetura atual.

### 16.1. Dados necessários

| Domínio | Dados a persistir |
|---|---|
| Campanha | Estado inicial, conclusão, capítulos e episódios desbloqueados |
| Episódios | Conclusões, melhores ranks, resultados e bônus de primeira conclusão já concedidos |
| Economia | Saldos CR e TP, RP acumulado |
| Perfil | Rank de reputação, títulos, estatísticas e tempo de jogo |
| Garagem | Veículos adquiridos, instância selecionada e escolha inicial |
| Upgrades | Níveis por componente e por instância |
| Tuning | Setup ativo por instância |
| Colecionáveis | Itens adquiridos, desbloqueios e customizações equipadas |
| Resultados | Identificação suficiente para impedir concessão duplicada de recompensas |
| Pós-campanha | Indicador de conclusão e progresso de New Game+, caso implementado |

### 16.2. Requisitos de consistência

- Salvar após confirmação do veículo inicial, compra de veículos ou itens, alterações de tuning/upgrades e processamento de resultados.
- Restaurar a campanha sem repetir concessões gratuitas, recompensas ou desbloqueios.
- Tratar dados ausentes ou inválidos sem sobrescrever os saves dos demais modos.
- Preservar compatibilidade com usuários que já possuem saves anteriores à implementação do Story.
- Não exigir o início de uma campanha para continuar utilizando outros modos.
- Solicitar confirmação explícita antes de reiniciar uma campanha existente.
- Ao confirmar o reset, excluir exclusivamente os dados do Story e retornar à escolha inicial.
- Não persistir modificadores temporários de uma corrida como alterações do catálogo global.

## 17. Pós-campanha

Após a conclusão dos 30 episódios, manter a campanha disponível para continuidade.

Funcionalidades previstas:

- Revisitar os episódios concluídos.
- Melhorar ranks até alcançar S em todos os episódios.
- Evoluir e maximizar os veículos da garagem.
- Adquirir veículos e completar coleções disponíveis.
- Continuar acumulando recursos e reputação dentro das regras do Story.

### 17.1. New Game+ (opcional, etapa posterior)

Caso implementado, permitir reiniciar a sequência de episódios com dificuldade superior, preservando veículos, upgrades e colecionáveis conquistados. A dificuldade deve permanecer contextual ao Story e utilizar os recursos existentes.

As regras específicas de reset de episódios, bônus, saldos e reputação do New Game+ deverão ser definidas antes de habilitar o recurso. Não confundir New Game+ com o reset destrutivo da campanha. Nenhum desses fluxos pode afetar os demais modos.

## 18. Ordem de implementação

| Etapa | Entrega |
|---|---|
| 00 | Inspecionar o projeto, identificar modos, catálogo, física, navegação e persistência existentes |
| 01 | Criar contexto isolado do Story e persistência compatível |
| 02 | Implementar New Story, Continue Story e Starter Car Selection |
| 03 | Implementar capítulos, episódios, estados e desbloqueios |
| 04 | Implementar economia e processamento de recompensas |
| 05 | Implementar Story Garage e propriedade individual dos veículos |
| 06 | Implementar upgrades e cálculo de performance contextual |
| 07 | Implementar atributos comparativos e classes evolutivas |
| 08 | Implementar Power vs. Handling |
| 09 | Implementar ranks de desempenho e reputação |
| 10 | Implementar customizações e colecionáveis compatíveis |
| 11 | Implementar continuidade pós-campanha |
| 12 | Executar testes de isolamento, persistência, regressão e balanceamento |

As etapas representam dependências funcionais, não uma imposição de arquitetura ou divisão de arquivos. New Game+ é opcional e não bloqueia a entrega do Story principal.

## 19. Critérios de aceite e testes

Utilizar a infraestrutura de testes já existente, quando disponível. Os cenários abaixo devem ser verificáveis independentemente da arquitetura adotada.

### 19.1. Nova campanha e progressão

| ID | Cenário | Resultado esperado |
|---|---|---|
| ST-01 | Iniciar uma campanha nova | Apresentar exatamente Ferrari, BMW e Toyota AE86 como opções iniciais |
| ST-02 | Confirmar qualquer um dos três carros | Conceder somente o carro escolhido, gratuitamente, em Stock e Balanced |
| ST-03 | Cancelar ou repetir a confirmação | Não conceder carros adicionais nem duplicar a aquisição |
| ST-04 | Fechar e continuar a campanha | Restaurar a escolha e não apresentar novamente a seleção inicial |
| ST-05 | Vencer o primeiro episódio | Registrar conclusão e disponibilizar o episódio seguinte |
| ST-06 | Perder um episódio | Não avançar a história; conceder apenas a recompensa reduzida aplicável |
| ST-07 | Concluir o quinto episódio de um capítulo | Desbloquear o capítulo seguinte, quando houver |
| ST-08 | Repetir um episódio concluído | Permitir nova corrida, sem duplicar o bônus de primeira conclusão |
| ST-09 | Finalizar o episódio 30 | Marcar a campanha como concluída e manter a garagem e episódios disponíveis |

### 19.2. Economia, garagem e tuning

| ID | Cenário | Resultado esperado |
|---|---|---|
| TU-01 | Comprar upgrade com saldo suficiente | Deduzir o custo e avançar somente o componente do carro selecionado |
| TU-02 | Comprar upgrade sem saldo ou bloqueado | Rejeitar a compra sem alterar nível ou saldo |
| TU-03 | Tentar ultrapassar LV. 5 | Impedir a compra |
| TU-04 | Desbloquear novo capítulo | Disponibilizar o próximo nível previsto, sem instalar upgrades automaticamente |
| TU-05 | Trocar de carro na garagem | Carregar os níveis e setup do veículo selecionado |
| TU-06 | Adquirir outra instância do mesmo modelo, se permitido | Manter os upgrades independentes |
| TU-07 | Voltar ao setup Balanced | Remover apenas os efeitos do setup, mantendo upgrades permanentes |
| TU-08 | Recalcular ou recarregar a performance várias vezes | Produzir os mesmos valores para o mesmo estado, sem acumular modificadores indevidos |
| TU-09 | Instalar customização cosmética | Alterar apenas a apresentação, não a performance |
| TU-10 | Processar o mesmo resultado mais de uma vez | Conceder recompensas e progressão somente uma vez |
| TU-11 | Concluir episódio com rank inferior ao recorde | Preservar o melhor rank anterior |
| TU-12 | Alterar o veículo utilizado | Preservar a reputação e o progresso da campanha |

### 19.3. Isolamento e regressão — obrigatórios

| ID | Cenário | Resultado esperado |
|---|---|---|
| ISO-01 | Comparar um carro Stock + Balanced no Story com sua configuração original | Mesmo comportamento base, sob condições equivalentes |
| ISO-02 | Maximizar um carro no Story e selecioná-lo em outro modo | Usar a configuração normal daquele modo, sem upgrades do Story |
| ISO-03 | Alterar Power vs. Handling e sair do Story | Nenhum efeito residual fora do Story |
| ISO-04 | Comprar veículo ou desbloquear item no Story | Não alterar disponibilidade, inventário ou desbloqueios de outro modo |
| ISO-05 | Disputar uma corrida fora do Story | Não conceder CR, TP, RP ou avanço de campanha |
| ISO-06 | Abandonar uma corrida do Story e entrar em outro modo | Descartar o contexto de modificadores do Story |
| ISO-07 | Reiniciar uma campanha com progresso acumulado | Excluir apenas os dados do Story |
| ISO-08 | Carregar um save anterior à feature | Preservar os dados existentes e permitir criar uma nova campanha |
| ISO-09 | Reiniciar o jogo após compra ou resultado processado | Restaurar o estado correto, sem duplicação ou perda de recursos |
| ISO-10 | Executar os modos existentes antes e depois da implementação | Preservar controles, física base, regras, atributos e comportamento observável |

## 20. Diretrizes para execução pelo Codex

1. Inspecionar o código antes de alterar qualquer sistema. Identificar como o jogo seleciona modos e veículos, inicia corridas, resolve atributos, processa resultados e persiste dados.
2. Identificar os modelos e assets existentes de Ferrari, BMW e Toyota AE86, sem presumir versões específicas.
3. Implementar o Story por etapas, reutilizando mecanismos existentes e mantendo seus dados e modificadores isolados.
4. Usar configurações ajustáveis para custos, recompensas, efeitos de upgrades, limites de classes, ranks e dificuldade. Não espalhar valores de balanceamento pelo código.
5. Não criar modalidades novas, arquétipos de IA ou comportamentos de rivais a partir desta especificação.
6. Não alterar a jogabilidade existente para atender um componente que não tenha correspondência na física atual. Registrar a limitação.
7. Executar os testes e verificações disponíveis no projeto, especialmente os cenários de isolamento e regressão.
8. Ao finalizar, apresentar um resumo das funcionalidades implementadas, decisões de integração, testes executados e resultados, parâmetros de balanceamento adotados e eventuais pendências.

### 20.1. Definições que dependem da inspeção do projeto

| Item | Diretriz |
|---|---|
| Modelos específicos da Ferrari e BMW | Reutilizar modelos atuais; não inventar versões |
| Efeitos quantitativos dos upgrades | Calibrar usando os parâmetros existentes da física |
| Custos e recompensas | Usar a tabela como ponto de partida e ajustar a curva econômica |
| Limites de classes e RP | Definir conforme o balanceamento real |
| Desbloqueio de Power vs. Handling | Definir como parâmetro da campanha |
| Customizações disponíveis | Limitar aos assets e funcionalidades compatíveis |
| Episódios e confrontos | Reutilizar conteúdo e capacidades existentes, sem expandir o escopo de IA ou modalidades |

## 21. Definition of Done

A entrega do Story principal será considerada concluída quando:

- [ ] O jogador puder iniciar, continuar e reiniciar uma campanha independente.
- [ ] A seleção inicial obrigatória apresentar Ferrari, BMW e Toyota AE86, com experiência inspirada em Need for Speed 2016.
- [ ] O jogador puder progredir pelos seis capítulos e 30 episódios usando a jogabilidade existente.
- [ ] A economia, a garagem, a propriedade individual e os oito componentes de upgrade estiverem funcionais.
- [ ] Atributos, classes, setups e recompensas forem calculados e apresentados corretamente.
- [ ] Ranks, reputação, customizações compatíveis e progresso forem persistidos.
- [ ] A campanha concluída permanecer disponível para repetição e evolução da garagem.
- [ ] Os cenários obrigatórios de isolamento e regressão forem aprovados.
- [ ] As limitações de assets, parâmetros ou integrações forem documentadas, sem declarar como implementado o que não estiver funcional.

---

**Princípio final:** o Story é uma camada de progressão independente sobre o jogo arcade existente. Nada adquirido, desbloqueado, modificado ou conquistado nesse modo deverá afetar os outros modos de jogo.
