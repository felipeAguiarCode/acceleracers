# BMW M3 GTR E46 · 2001

Abra **dist/bmw-m3-gtr-e46.html** no navegador. O visualizador funciona offline. Ele monta a geometria, os materiais e as pinturas localmente em TypeScript e Three.js. O arquivo já incorpora o código compilado e as imagens de apoio. Os modelos GLB são opcionais.

## Versões

| Seleção | Exterior | Interior |
| --- | --- | --- |
| Normal | Prata Titânio, seis cores disponíveis, rodas de rua, asa curta e quatro ponteiras traseiras | Bancos esportivos e quadro analógico |
| Most Wanted | Faixas azuis sobre prata, rodas de competição, asa alta e escape na soleira direita | Gaiola, cintos de quatro pontos e painel digital |
| ALMS 42 | Pintura branca e azul com bandeira quadriculada, número 42, lentes amarelas e antena | Equipamento de pista e tanque de competição no compartimento traseiro |

As proporções, a mecânica e os detalhes gráficos são interpretações visuais modeladas por código. A pintura da Most Wanted tomou como referência a réplica física da BMW. As faixas e os patrocinadores foram redesenhados em Canvas. As três versões compartilham a base da carroceria. As peças, a instrumentação e os acabamentos mudam com a seleção.

## Como explorar

Arraste para girar a câmera. Use a roda do mouse ou o gesto de pinça para aproximar. Com Shift ou o botão direito, arraste para deslocar o enquadramento. Toque duas vezes na cena para voltar à vista inicial.

| Comando | Ação |
| --- | --- |
| C · S · Y | Versão de rua, próxima versão, ALMS 42 |
| 1 a 6 | Vista inicial, perfil, traseira, topo, cabine e motor |
| 7 · 8 · 9 · 0 | Porta-malas, bancos, frente centralizada e quadro de instrumentos |
| T · J | Painel completo e detalhe do aerofólio |
| X | Alternar entre carro fechado e pose de exposição |
| D · O · K | Portas, capô e porta-malas |
| V · I · W | Vidros laterais, aerofólio e rodas |
| Q · E | Direção para a esquerda ou a direita. Repita para centralizar |
| L · H · U · B | Faróis baixos, altos, luzes de posição e freio enquanto B estiver pressionado |
| A · N | Segure A para ouvir o V8 sintetizado ou use N para a buzina |
| M · F · R | Ocultar os controles, tela cheia e restaurar a vista com os painéis fechados |
| P · G | Salvar a vista como PNG ou exportar a configuração como GLB |

Use Estúdio ou Serra para trocar a iluminação. Os seis botões de cor ativam a versão de rua. Em aparelhos sem WebGL 2, o seletor de versões e as seis vistas principais continuam disponíveis com as 18 imagens incorporadas. O áudio depende do Web Audio do navegador.

## Arquivos 3D

O pacote de modelos contém seis cenas estáticas em glTF binário, com texturas e materiais incorporados, sem o palco e sem o áudio. Cada versão tem uma pose fechada e uma de exposição. Use o arquivo com o sufixo `-exposicao` para ver as aberturas. A unidade é o metro. O eixo Y aponta para cima, a frente fica em X negativo e o lado do motorista fica em Z positivo.

Para adaptar o modelo, procure os nós `Door_L`, `Door_R`, `Hood` e `Trunk`. As rodas usam os grupos `Hub_FL`, `Hub_FR`, `Hub_RL` e `Hub_RR`. Cada um separa a roda da pinça de freio. A aparência dos reflexos depende da iluminação no programa de destino. No Three.js, configure um mapa de ambiente e iluminação de superfície para visualizar a pintura e os metais.

## Reconstrução

Use Node.js 24 e npm. Para incluir os testes de geometria, descompacte também o pacote de modelos na raiz do projeto, preservando a pasta `dist`.

```sh
npm ci
npm run check
npm run build
npm test
```

O build gera o HTML autônomo. A suíte confere controles, imagens, materiais, eixos, pneus, sombras de contato gravadas nos vértices e transformação das dobradiças. Sem os GLB, a bateria de geometria é pulada.

## Organização do código

| Arquivos em src | Função |
| --- | --- |
| car.ts, geometry.ts, occlusion.ts | Montagem, superfícies paramétricas, agrupamento de malhas e oclusão nos vértices |
| body.ts, canopy.ts, trim.ts | Para-lamas, laterais, vidros, portas, frisos e saídas de escape |
| hood.ts, front.ts, engine.ts, tail.ts | Capô, frente, conjunto V8 e traseira |
| wheels.ts, cabin.ts, display.ts | Rodas e freios, interior e instrumentos |
| graphics.ts, livery.ts | Desenho e projeção das pinturas com os painéis fechados |
| main.ts, light.ts, road.ts, rev.ts | Câmera, controles, exportação, cenários e áudio |
| index.html, style.css | Interface e layout responsivo |

## Fotos no Blender

O script de estúdio usa os GLB da pasta dist. Os comandos abaixo renderizam as três variantes no Blender 4.3 com Cycles, em segundo plano. Cada resultado vai para a pasta render. O tratamento de ruído depende da instalação do Blender. Nas imagens prontas, o ruído foi reduzido com Open Image Denoise.

```sh
blender -b -P render/studio.py -- normal 1440 20
blender -b -P render/studio.py -- wanted 1440 20
blender -b -P render/studio.py -- motorsport 1440 20
```
