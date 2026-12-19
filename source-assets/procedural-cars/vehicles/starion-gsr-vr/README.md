# Mitsubishi Starion GSR-VR • 1988

Abra `dist/starion-gsr-vr.html` no navegador. O arquivo já contém o código, as fontes e as prévias das duas versões. O modo interativo usa WebGL 2 e funciona offline. Se o navegador não conseguir iniciar o renderizador, a galeria local permite alternar as versões e consultar seis vistas de cada carro.

## Versões

**Normal** abre com pintura Vermelho Monza, rodas prateadas de cinco raios e placas japonesas. As seis amostras trocam a cor. Clicar em uma cor na versão de corrida também retorna à carroceria de rua.

**Corrida** aplica ao mesmo cupê de carroceria larga uma interpretação da pintura do Starion STP nº 5. A decoração inclui faixas, números nas duas portas, no capô e no teto, faixa no para-brisa e placa ADVAN. O conjunto usa rodas douradas de malha, letras brancas nos pneus e leva capacete e extintor no compartimento traseiro. O som sintetizado tem resposta de turbo e desaceleração próprias.

**Exposição** abre as portas, os faróis retráteis, o capô e a tampa traseira da versão ativa. Clique novamente para fechar. Na exportação com as duas portas, capô e tampa abertos, o GLB inclui um clipe de oito segundos que anima a abertura e o fechamento, inclusive os amortecedores da tampa.

O painel encena a aceleração do motor em ponto morto. O volante e as rodas dianteiras respondem em conjunto. Trata-se de uma peça de visualização com medidas de referência e detalhes estilizados. A pintura de competição é uma releitura, sem pretensão de reproduzir a preparação mecânica de um chassi de corrida específico.

## Controles

Arraste para girar. Use a roda do mouse ou uma pinça com dois dedos para o zoom. Arraste com Shift ou com o botão direito para mover o enquadramento. Os botões de Serra e Estúdio mudam a iluminação e o ambiente.

| Tecla | Função |
| --- | --- |
| C / S | Restaurar o vermelho original / alternar corrida |
| X | Abrir ou fechar para exposição |
| 1 / 2 / 3 / 4 | Frente, perfil, traseira e topo |
| 5 / 6 / 7 / 8 | Cabine, motor, porta-malas e bancos |
| T | Painel do motorista |
| A | Segurar para acelerar com som e instrumentos ativos |
| Q / E | Esterçar. Repita para centralizar |
| J | Levantar ou recolher os faróis |
| L / H / U | Farol baixo, alto e neblina |
| B / N | Segurar para luz de freio / tocar buzina |
| D / O / K | Portas, capô e porta-malas |
| V / W | Vidros laterais e conjunto de rodas |
| Espaço | Giro automático com foco fora dos botões |
| Setas / + / − | Orbitar e aproximar ou afastar |
| R | Voltar à frente, fechar as aberturas e centralizar a direção |
| M / F | Ocultar os menus / tela cheia |
| P / G | Salvar o enquadramento em PNG / exportar a configuração em GLB |

## Desenvolvimento

O projeto usa TypeScript, Three.js e esbuild. Para recompilar com Node.js 20 ou superior e npm, execute na pasta que contém o package.json.

```sh
npm ci
npm run check
npm run build
npm test
```

A instalação baixa as dependências. A compilação gera um único HTML. Para testar também os modelos prontos, extraia o conteúdo de starion-modelos.zip na mesma pasta, mantendo os GLBs em dist/. Sem esses arquivos, o teste dos modelos é sinalizado como opcional.

- `src/car.ts` monta o carro e preserva os pivôs móveis ao agrupar as superfícies fixas por material.
- `src/shape.ts`, `body.ts`, `canopy.ts`, `nose.ts` e `tail.ts` descrevem as superfícies da carroceria em metros. A frente aponta para X negativo e Y é o eixo vertical.
- `src/livery.ts` desenha os grafismos em Canvas e calcula as coordenadas de textura de cada painel em posição fechada. Assim as marcas acompanham as peças em movimento.
- `src/wheels.ts`, `engine.ts`, `cabin.ts` e `luggage.ts` geram as rodas, o cofre, a cabine e os acessórios.
- `src/main.ts`, `display.ts`, `light.ts`, `road.ts` e `rev.ts` controlam o visualizador, a exportação, a iluminação, o piso e a síntese de áudio.
- `posters/` guarda as capturas locais usadas sem WebGL 2.

O GLB leva a geometria, as texturas e a configuração visível do carro, sem o ambiente, o áudio nem os controles da página. A aparência pode variar conforme o ambiente de luz do programa que importar o arquivo. Os modelos detalhados têm cerca de 690 a 725 mil triângulos. Para visualização em dispositivos de menor desempenho, a galeria em PNG também funciona sem aceleração gráfica.

## Referências de projeto

- [Catálogo GAZOO do Mitsubishi Starion GSR-VR](https://gazoo.com/catalog/maker/MITSUBISHI/STARION/198804/4005921/) para as proporções e a configuração japonesa.
- [Motor Magazine](https://web.motormagazine.co.jp/_ct/17235374) para o esquema de pintura de competição.
