# Toyota Celica GT-Four · ST205 · 1994

Abra **dist/celica-gt-four-st205.html** no navegador. A cena é gerada por código em TypeScript e Three.js, funciona offline e dispensa servidor e arquivos externos. O modelo interativo usa WebGL 2. Em dispositivos sem WebGL 2, o visualizador mostra seis imagens do carro.

## Para explorar

Comece em **Original** e escolha **Perfil**. O cupê japonês vermelho tem rodas de três raios e aerofólio alto. Pressione **J** para comparar a silhueta com e sem o aerofólio. Em **Frente**, ligue os faróis baixos, altos e de neblina com **L**, **H** e **U**.

A configuração **Rali** traz uma pintura branca com faixas verdes e vermelhas, o número 1, rodas brancas, presilhas no capô, antenas e para-barros. Use **S** novamente para restaurar a configuração anterior. Em **Exposição**, as duas portas, o capô e a tampa traseira abrem juntos. Escolha **Traseira** e **Ver porta-malas** para ver o estepe e o kit de ferramentas.

Em **Cabine**, selecione **Ver painel** e mantenha **Acelerar** pressionado. O conta-giros e o indicador de pressão do turbo respondem ao acelerador. Solte para ouvir o alívio da pressão. Em **Rali**, a desaceleração também produz estalos. A demonstração simula o motor entre 850 e 7.500 rpm com o veículo parado. O som é sintetizado pela Web Audio API.

A modelagem e as cores são aproximações artísticas. A versão de rali combina elementos de época em uma pintura personalizada. A cabine de rua e o compartimento do motor são compartilhados pelas duas configurações.

## Controles

| Controle | Ação |
| --- | --- |
| Arrastar com um dedo ou com o mouse | Girar em torno do carro |
| Roda do mouse, pinça ou teclas + e − | Ajustar o zoom |
| Arrastar com botão direito, Shift ou dois dedos | Deslocar a câmera |
| 1 a 6 | Frente, perfil, traseira, topo, cabine e motor |
| 7, 8 e T | Porta-malas, bancos e painel |
| D, O e K | Abrir ou fechar portas, capô e tampa traseira |
| V e J | Mover os vidros e instalar ou remover o aerofólio |
| S, W e X | Alternar rali, rodas e exposição |
| L, H e U | Faróis baixos, altos e de neblina |
| Q e E | Esterçar as rodas dianteiras e o volante. Repita para centralizar |
| A, B e N | Acelerar, acender as luzes de freio e buzinar |
| Espaço com a cena em foco | Ativar ou pausar o giro automático |
| M, Esc e F | Alternar a interface, mostrá-la e usar a tela cheia |
| R | Fechar o carro, centralizar a direção e voltar à vista frontal |
| P e G | Salvar a imagem sem a interface e exportar o carro em GLB |

## Arquivos

Os pacotes podem ser extraídos na mesma pasta. Os modelos e as imagens ficam em **dist** junto ao HTML.

- **celica-projeto.zip** contém o visualizador pronto, os fontes, a configuração de compilação, as prévias e os testes.
- **celica-modelos.zip** contém os GLBs Original e Exposição. O segundo inclui um clipe de oito segundos que abre e fecha o carro em ciclo.
- **celica-rali.zip** contém o GLB com a pintura personalizada e as rodas de rali.
- **celica-imagens.zip** reúne 18 renders de 1920 × 1080 produzidos com o visualizador.

Os modelos GLB incluem texturas e materiais. A iluminação da serra, o áudio, o piso, a câmera e os comandos pertencem ao HTML. Para exportar uma variação, escolha uma pintura e acessórios no visualizador e pressione G. Se as portas, o capô e a tampa traseira estiverem abertos, o arquivo também recebe a animação de exposição.

## Desenvolvimento

Use o Node.js 22 ou superior com npm. O navegador pode abrir o HTML compilado diretamente. Somente a instalação das dependências para desenvolvimento requer acesso ao registro npm.

```sh
npm ci
npm run check
npm run build
npm test
```

O build atualiza o HTML e preserva os GLBs e PNGs. Os dois testes do visualizador rodam com o projeto isolado. Com os arquivos de celica-modelos.zip e celica-rali.zip em dist, a suíte também verifica dimensões, peças, transformações, contato com o chão, materiais e animação.

A origem fica no chão, no meio dos eixos. A unidade é o metro. A frente aponta para −X, o teto para +Y e o lado esquerdo para +Z. A distância entre eixos usada é 2,535 m. Os nós Hub_FL, Hub_FR, Hub_RL e Hub_RR permitem esterçamento e rotação independentes por meio dos respectivos filhos Wheel_. Para acionar as partes móveis, use Door_L, Door_R, Hood e Liftback. O aerofólio GT_FOUR_Wing é filho do conjunto traseiro.

O arquivo src/car.ts monta a hierarquia. A carroceria usa superfícies paramétricas em src/body.ts, src/canopy.ts, src/front.ts, src/bumper.ts e src/tail.ts. Os módulos cabin, engine, luggage, wheels e trim cuidam dos detalhes. O módulo rally gera a pintura e os acessórios. O módulo display cria a animação, rev sintetiza o áudio e main coordena as câmeras, a interface e a exportação.

## Referências do modelo

- [Toyota, lançamento do GT-Four em 1994](https://global.toyota/en/detail/7856970)
- [GAZOO, catálogo japonês da Toyota](https://gazoo.com/catalog/maker/TOYOTA/CELICA/199310/1007857/)
