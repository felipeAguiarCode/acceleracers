# Garagem procedural

Fonte fornecida pelo mantenedor do Rosso Coast. Os geradores Three.js e os metadados vêm da [revisão e4f4315](https://github.com/felipeAguiarCode/asset-cars/tree/e4f4315abe49704adc812d2bc8615c2c211c5a74).

As pastas em `vehicles` correspondem a `assets-cars` na origem. O adaptador de build conecta as especificações dos visualizadores aos controles do jogo em memória. Os arquivos copiados mantêm o conteúdo original.

Os projetos abaixo foram entregues pelo mantenedor em `_to_import`. Os módulos TypeScript e os READMEs originais foram copiados byte a byte. As especificações da garagem usam adaptadores separados. O SHA-256 de cada fábrica consta em `dist/assets/vehicle-credits.json`.

- `celica-st205` → `celica-projeto`
- `ford-gt-2005` → `ford-gt-projeto`
- `nsx-na2-s-zero` → `nsx-projeto`
- `ruf-scr-2025` → `ruf-scr-projeto`
- `starion-gsr-vr` → `starion-projeto`
- `honda-s2000-ap1` → `honda-s2000-projeto`
- `mazda-mx5-na` → `mazda-mx5-projeto`
- `ruf-ctr-1987` → `ruf-ctr-projeto`
- `lamborghini-huracan` → `lamborghini-huracan-projeto`
- `lamborghini-aventador` → `lamborghini-aventador-projeto`
- `lamborghini-diablo` → `lamborghini-diablo-projeto`
- `lamborghini-gallardo` → `lamborghini-gallardo-projeto`
- `lamborghini-murcielago` → `lamborghini-murcielago-projeto`
- `eclipse-1995` → `eclipse-1995-projeto`
- `impreza-wrx` → `impreza-wrx-projeto`
- `rx7-veilside` → `rx7-veilside-projeto`
- `skyline-r32` → `skyline-r32-projeto`
- `skyline-r33` → `skyline-r33-projeto`
- `charger-1970` → `charger-1970-projeto`
- `civic-ek9` → `civic-ek9-projeto`
- `fusca-1967` → `fusca-1967-v2-projeto`
- `uno-mille` → `uno-mille-projeto`
- `bmw-m3-gtr-e46` ? `bmw-m3-gtr-e46-projeto`
- `alpine-vision-gt` ? `CONCEPT_alpine-vision-gt-projeto`
- `mercedes-amg-vision-gt` ? `CONCEPT_mercedes-amg-vision-gt-projeto`
- `jaguar-vision-gt-coupe` ? `CONCEPT_jaguar-vision-gt-coupe-modelos`
- `lambo-v12-vision-gt` → `concept_lambo-v12-vision-gt-projeto`
- `mazda-lm55-vision-gt` → `concept_mazda-lm55-vision-gt-projeto`
- `mclaren-ultimate-vision-gt` → `concept_mclaren-ultimate-vision-gt-projeto`
- `peugeot-l750r-vision-gt` → `concept_peugeot-l750r-vision-gt-projeto`
- `celero-gt` → `celero-gt-projeto`
- `chicane` → `chicane-projeto`
- `hollowback` → `hollowback-projeto`
- `twin-mill` → `twin-mill-projeto`
- `porsche-917-rsai` → `porsche-917-rsai-projeto`

O BMW, o Alpine e o AMG usam as f?bricas originais e as rodas selecionadas no visualizador. O Jaguar usa tr?s cenas no mesmo pacote, com geometria e texturas duplicadas removidas sem simplifica??o. As seis exporta??es fornecem as tr?s skins e os extremos dos piv?s. O empacotador `development/models/prepare-jaguar.mjs` verifica que cada pose repete as malhas e as texturas antes de extrair suas transforma??es. Os SHA-256 dos seis arquivos est?o na ficha do Jaguar nos cr?ditos.

Charger, Civic, Fusca e Uno usam as carrocerias, pinturas e rodas dos visualizadores originais. O Rosso mantém as lentes fixas do Charger enquanto a grade se move, permite escolher os três jogos de rodas do Civic, Fusca e Uno, e integra o teto do Fusca e a escada do Uno aos controles.

Referências das fichas de fábrica do lote. [Dodge Charger 1970](https://autocatalogarchive.com/wp-content/uploads/2016/08/Dodge-Charger-1970-US.pdf) · [Honda Civic Type R EK9](https://www.honda.co.jp/factbook/auto/CIVIC/19970822/cv97-013.html) · [Volkswagen Beetle 1500](https://www.volkswagen-newsroom.com/en/beetle-kaefer-1500-19661967-19671970-19599) · [Fiat Mille Fire Flex](https://www.media.stellantis.com/br-pt/fiat/press/fiat-inova-ao-lancar-ao-mesmo-tempo-tres-modelos-com-motor-1-0-flex)

O lote Eclipse, WRX, VeilSide, R32 e R33 preserva as pinturas, as duas skins autorais por carro, os aros correspondentes e os clipes de exposição. O adaptador adia a criação da textura da saída de ar do VeilSide até a montagem de cada carro. No Eclipse, os pontos de chama seguem o escape duplo da pintura original e o escape único das skins Brian e Ralliart. A ficha do VeilSide usa o RX‑7 Type R de 1999 como referência de motor. [Ficha Mazda](https://newsroom.mazda.com/en/publicity/release/1998/9812/981215be.html)

As skins do Skyline R34 e do Supra Mk IV são desenhadas pelo Rosso no material original. O Skyline segue a disposição das faixas da versão de 2003. O Supra combina a pintura laranja de 2001 com grafismos verdes e prateados desenhados para a garagem. [Referência do Skyline no Petersen Automotive Museum](https://petersen.org/pages/petersen-vehicle/1999-nissan-skyline-gtr-2fast2furious) · [Referência do Supra no Toyota GR Journal](https://www.toyota.com.au/gazoo-racing/journal/fast-and-famous)

Os quatro Vision GT usam as fábricas TypeScript e os três jogos de rodas de cada pacote. O adaptador conecta a cobertura do cockpit, os compartimentos dianteiro e traseiro, os vidros, a asa móvel e o painel original. A ficha do LM55 usa a interpretação de motor rotativo do pacote. Os entre-eixos seguem as posições dos cubos nos modelos.

Referências dos conceitos. [Lamborghini](https://www.gran-turismo.com/us/news/00_4491754.html) · [Mazda](https://www.gran-turismo.com/us/vgt/mazda/) · [McLaren](https://www.gran-turismo.com/br/vgt/mclaren/) · [Peugeot](https://www.gran-turismo.com/gb/gt7/carlist/id/car3333)

Celero GT, Chicane, Hollowback, Twin Mill e Porsche 917-RS AI são interpretações independentes de miniaturas e estudos, descritas no README de cada pasta. O adaptador anima a tampa do motor entre as duas poses originais e esterça os cubos dianteiros do Chicane, do Hollowback e do Twin Mill, que não têm direção própria. A potência das fichas é uma especificação do jogo. Hot Wheels e AcceleRacers são marcas da Mattel; o projeto não tem vínculo com ela.
