# Gravações de motor

A garagem toca trechos gravados na velocidade original. Na pista, o jogo alterna entre os loops de rotações vizinhas com uma transição suave. O acelerador modula o volume e o filtro que dá corpo ao escape. O 13B também combina tomadas próprias de aceleração e de retenção. O tráfego usa a passagem gravada do banco de efeitos e o rival usa o mesmo sistema de gravações do carro do jogador.

O catálogo cobre todos os carros, táxis e viaturas. Alguns modelos têm gravações próprias. Os demais usam gravações de motores equivalentes ou próximos. Para trocar uma associação, edite `CAR_BANKS` ou `BANKS` em [prepare-recordings.py](prepare-recordings.py). Os pontos de RPM são aproximações nos trechos sem medidas publicadas.

```sh
npm run engines
node development/headless/run.mjs recorded-engines --serve --mute
```

O primeiro comando usa Python, curl e FFmpeg. Ele baixa os originais no cache `development/output/recorded-engine-sources/`, corta e nivela as gravações, e grava os WAVs, o índice e os créditos em `dist/assets/audio/engine/recorded/`. A compilação do jogo usa o banco já preparado. O segundo comando verifica a decodificação de cada arquivo e a reprodução na garagem e em um duelo.

As fontes incluem amostras do [Speed Dreams](https://svn.code.sf.net/p/speed-dreams/code/trunk/data/data/sound/SoundCredits.txt), o [pacote do Mazda RX-7 para Vettura](https://vettura.staticgrove.net/en/vehicles/mazda/rx7) e gravações do Freesound e do Wikimedia Commons. Consulte os [créditos por faixa](../../../dist/assets/audio/engine/recorded/CREDITS.txt) para ver autores, links, licenças e alterações.

O comando `npm run engines:preview -- --car=volkswagen-fusca` gera uma prévia sintética de desenvolvimento em `development/output/engines/`.
