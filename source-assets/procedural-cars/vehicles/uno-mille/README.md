# Fiat Uno Mille com escada • Fire Economy 2010

Abra `dist/uno-mille.html` diretamente no navegador. O visualizador, as pinturas, o som e a iluminação funcionam offline. Use WebGL 2 para interagir com o modelo. Se o aparelho não oferecer esse recurso, o arquivo mostra uma galeria com seis vistas por versão.

## O que muda em cada versão

- **Normal** traz carroceria Branco Banchisa, calotas prateadas de 13 polegadas, bancos cinza e escada extensível laranja com cintas azuis. As amostras na parte inferior da tela permitem experimentar outras cinco cores. Ao escolher uma amostra, o carro volta à configuração de rua.
- **Giro Fibra nº 07** combina amarelo e azul, rodas de aço pretas e tubo para fibra óptica no bagageiro de teto. Confira o GPS no painel e a bobina, o capacete e as ferramentas no porta-malas.
- **Resgate nº 01** tem pintura vermelha com faixa quadriculada, rodas brancas de 14 polegadas, faróis auxiliares e escada prateada com cintas amarelas. As lentes âmbar no teto são decorativas. A cabine tem rádio de pista e os equipamentos de apoio seguem no porta-malas.

O modelo é uma interpretação do Mille brasileiro de duas portas. As pinturas de serviço, os números e as equipes são criações para a coleção. Para inspecionar o carro sem a carga, clique em **Escada** ou aperte **I**. O comando remove também o suporte, sua sombra e os acessórios do teto. Use **J** ou a lupa para recolocar o conjunto e aproximar a câmera.

## Explore o carro

Arraste para girar e use a roda do mouse ou dois dedos para alterar o zoom. Para deslocar o enquadramento, use o botão direito do mouse ou arraste enquanto segura Shift. Selecione Serra ou Estúdio para trocar a iluminação.

Aperte **6** para ver o motor Fire e o estepe sob o capô. Aperte **T** para ver o painel e segure **A** para ouvir a aceleração. A tecla **0** aproxima a câmera do conta-giros auxiliar. Os instrumentos e o áudio usam uma simulação de 900 a 6.750 rpm. O sinal luminoso no conta-giros aparece a 6.200 rpm. Solte o acelerador para voltar à marcha lenta. O carro permanece parado.

| Tecla | Ação |
| --- | --- |
| S | Alternar entre Normal, Fibra e Resgate |
| C / Y | Ir à versão branca de rua ou à versão Resgate |
| I / J | Mostrar ou retirar a escada, ou vê-la de perto |
| X | Abrir ou fechar portas, capô e tampa traseira em conjunto |
| D / O / K | Comandar as portas, o capô ou a tampa traseira individualmente |
| 1 / 2 / 3 / 4 | Ver a dianteira em três quartos, o perfil, a traseira ou o teto |
| 5 / 6 / 7 / 8 | Ver a cabine, o motor, o porta-malas ou os bancos |
| 9 / 0 / T | Ver a frente de perto, o conta-giros ou o painel |
| A | Segurar para acelerar |
| Q / E | Virar as rodas para a esquerda ou a direita. Repita para centralizar |
| V / W | Subir ou descer os vidros, ou alternar entre os três conjuntos de rodas |
| L / H / U | Acender ou apagar o farol baixo, alto ou as luzes de posição |
| B / N | Segurar B para acender as luzes de freio ou apertar N para buzinar |
| Espaço | Iniciar ou parar o giro automático com o foco fora dos botões |
| Setas / + / − | Girar e aproximar ou afastar a câmera |
| M / F | Ocultar a interface ou alternar a tela cheia |
| R | Restaurar a vista dianteira, centralizar a direção, apagar luzes e fechar portas e tampas |
| P / G | Salvar uma imagem PNG ou exportar o carro em GLB |

## Reutilizar os modelos

O pacote `uno-mille-modelos.zip` traz seis arquivos GLB, com materiais e texturas incorporados. Cada versão tem uma cópia fechada e outra articulada com o sufixo `-exposicao`. O clipe de oito segundos usa 12 canais para movimentar as portas, as tampas, a vareta do capô e os dois amortecedores traseiros. A posição de repouso do arquivo de exposição mostra o carro aberto. O clipe começa e termina com o carro fechado.

Para salvar sua própria configuração, escolha a pintura, ajuste as rodas, o volante, os vidros e a escada. Use **G** para baixar o modelo atual. Para levar a animação de exposição, pressione **X**, espere o conjunto abrir e use **G**. Os efeitos de áudio, o painel em tempo real, as duas iluminações e o piso refletivo pertencem ao visualizador. Use uma luz de ambiente no editor 3D para iluminar o carro importado.

Os modelos foram feitos para observação de perto e têm aproximadamente 830 a 865 mil triângulos cada. Para colocar muitas cópias em uma mesma cena, use versões com menos polígonos à distância.

## Código-fonte

Para compilar o projeto, instale Node.js e npm. Abra um terminal na pasta onde está `package.json`.

```sh
npm ci
npm run check
npm run build
npm test
```

Para incluir os testes de geometria, animação e folga da escada, extraia também o pacote de modelos na raiz do projeto. Os seis GLBs devem ficar dentro de `dist/`.

| Arquivo em src/ | Responsabilidade |
| --- | --- |
| car.ts | Montagem, trocas de versão e agrupamento de malhas |
| geometry.ts e body.ts | Materiais, superfícies, laterais, recortes e acabamentos das portas |
| canopy.ts | Teto, colunas, vidros e dobradiças das portas |
| front.ts e tail.ts | Frente, traseira, placas, lentes, capô e tampa traseira |
| ladder.ts | Bagageiro, escada, amarrações, tubo e sinalizadores |
| livery.ts | Arte em Canvas 2D e mapeamento sobre os painéis móveis |
| wheels.ts | Pneus, rodas e freios |
| cabin.ts, engine.ts e cargo.ts | Interior, instrumentos, cofre do motor e carga |
| rev.ts e display.ts | Áudio sintetizado, rotação e animações do GLB |
| light.ts e road.ts | Luzes, reflexos, montanhas e piso |
| index.html, style.css e main.ts | Interface, câmeras, controles e exportação |

A geometria é criada em TypeScript com Three.js. Uma unidade representa um metro, Y é o eixo vertical e a frente aponta para X negativo. As medidas e as rotações são aproximadas. O script `build.mjs` inclui o código, o CSS e as 18 prévias de `posters/` no HTML final. O pacote de imagens contém 17 vistas por versão a 1920 × 1080.

## Referências visuais

- [Mille Fire Economy de duas portas • Efetiva](https://www.efetivamultimarcas.net/estoque/2z81fac0e4-3509-400f-b57f-8f2134d12fc0zdef08bcc-4f9e-4e17-ae25-6b6fd5f6c4b0)
- [Fiat Uno Mille • AutoPapo](https://autopapo.com.br/noticia/carro-usado-fiat-uno-mille/)
