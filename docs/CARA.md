# A cara do canal: música, edição e marca

Desde 14/12/2026 (0.2.14). Pedido do dono: "melhorar e diversificar a questão da criação/branding dos canais para que os canais do motor não fiquem todos com a mesma cara, estilo de edição super igual, branding tudo no mesmo padrão". Até ali, três canais feitos pelo motor tinham de 94% a 100% da edição igual: a mesma música, a mesma legenda, a mesma caixa azul-escura e a mesma fusão.

A cara tem três partes, todas no `canal.json` (na criação, no `marca.json`, que o `novo-canal` leva para lá):

```json
"musica": "varanda",
"edicao": {"legenda": "caixa", "caixa": "papel", "transicao": "fusao", "cor": "quente", "camera": "alterna", "etiqueta": "cartao", "telafinal": "coluna"},
"marca": {"nome": "…", "simbolo": {…}, "molde": {"selo": "claro", "banner": "cartaz", "fundo": "claro"}}
```

No `marca.json`, o `molde` fica no topo, ao lado do `simbolo`. **Canal sem essas chaves sai como sempre**: a mesma música, byte a byte, e os mesmos quadros.

`node bin/cara.mjs versoes` lista tudo com uma frase de cada. As tabelas são `motor/assets/musicas.json`, `motor/remotion/kit/edicoes.json` e `motor/remotion/kit/marcas.json`.

## Música (`musica`)

Um nome da tabela, ou `{"nome": "varanda", "tom": "A", "andamento": 82}` para mudar o tom e a velocidade (de 75% a 125% da original). A melodia é sorteada pelo nome do vídeo: dois vídeos do canal têm a mesma música, não a mesma gravação. Tudo é sintetizado na máquina, sem arquivo de terceiros.

| nome | como soa | combina com |
|---|---|---|
| `documentario` | a de sempre | qualquer assunto |
| `varanda` | violão dedilhado, calma | aposentados, casa, cozinha |
| `abismo` | som ambiente, grave e lento | oceano, espaço, natureza |
| `painel` | sintetizador em pulso | aviação, máquinas, tecnologia |
| `cordas` | cordas, tom menor | história, crimes, guerras |
| `curiosa` | marimba em três tempos | curiosidades, animais |
| `noturna` | piano elétrico e baixo | dinheiro, cidade, casos reais |
| `estrada` | guitarra com tremolo | carros, viagem, geografia |
| `calmas` | nove músicas de piano, piano elétrico e violão, sem batida; três por vídeo | público mais velho, carros e objetos antigos, lembranças |

`node bin/cara.mjs ouvir <pasta>` grava 45 s de cada uma. Num vídeo só, o roteiro troca com `"trilha": {"musica": "cordas"}`. O `volMusica` continua valendo, e o `musicaAbaixoDaVoz` (`docs/ROTEIRO.md`) põe qualquer música na mesma distância da voz, e o `musicaForaDaVoz` tira dela a faixa de frequência da fala. Toda música nova se ouve embaixo de uma narração, nunca sozinha: sozinha, o violão de uma delas parecia calmo, e no vídeo cobria o narrador.

### Músicas calmas (0.2.32)

`"musica": "calmas"`. Nasceram porque o dono de um canal ouviu três das outras e achou "todas irritantes". Medidas, elas têm de 125 a 303 ataques por minuto, em grade fixa e quase sempre com batida; as calmas têm de 50 a 85, sem bateria, com a melodia escrita à mão e trechos sem melodia.

| piano de feltro | piano elétrico e contrabaixo | violão e cordas |
|---|---|---|
| `sala`, `carta`, `janela` | `garagem`, `radio`, `vinil` | `entardecer`, `lago`, `serra` |

- **Três por vídeo, em rodízio**, como na música pronta (abaixo): as menos usadas no canal e nunca as do vídeo anterior; `trilha/uso.json` guarda. Elas se revezam a cada 2 minutos e meio, mais ou menos, todas no mesmo volume.
- **Sempre baixas:** no mínimo 30 dB abaixo da voz e fora da faixa da fala, mesmo sem as duas chaves.
- O canal escolhe com quais fica e quantas tocam: `{"nome": "calmas", "pecas": ["garagem", "radio", "vinil", "sala"], "porVideo": 2}`. Não mudam de tom nem de andamento.
- O pulso e os tambores do roteiro (`trilha.pulso`, `trilha.tambores`) não entram nelas.
- `node bin/cara.mjs ouvir <pasta> calmas` grava 45 s de cada peça.
- Não medido: se são bonitas. Quem diz é quem ouve.

### Música pronta (0.2.29)

O criador já tem a trilha, ou escolheu uma de um banco de músicas: o arquivo entra no lugar da música do motor.

```json
"musica": {"arquivo": "trilha/calma.mp3", "credito": "Título, Autor (Storyblocks, licença da conta do criador)"}
```

- O caminho é relativo à pasta do canal (ou à do vídeo, com `"trilha": {"musica": {"arquivo": …}}` no roteiro). No `marca.json`, é relativo a ele, e o `novo-canal` copia o arquivo para `trilha/` do canal.
- **Rodízio** (pedido do dono, 27/12/2026: 3 trilhas diferentes por vídeo e pelo menos 9 no canal): `arquivo` pode ser uma lista. Cada vídeo toca 3 (`"porVideo": 3`, o padrão), as menos usadas no canal e nunca as do vídeo anterior, se a lista tiver 6 ou mais. As três entram mesmo num vídeo curto: o tempo é dividido entre elas. O que cada vídeo tocou fica em `trilha/uso.json`; refazer a trilha de um vídeo dá as mesmas.
- O motor tira o silêncio das pontas, emenda com 4 s de fusão e repete até o fim do vídeo. Menos de 20 s de som, ele recusa.
- **Sempre baixa** (regra do dono, 27/12/2026): no mínimo 30 dB abaixo da voz e fora da faixa da fala, mesmo sem `musicaAbaixoDaVoz` e `musicaForaDaVoz`. Número menor que 30 é ignorado, com aviso; maior vale.
- `credito` diz de onde ela veio e a licença. Sem ele, a etapa `trilha` avisa. Sem licença para vídeo monetizado, não use (`docs/DIRETRIZES.md`). Arquivo de banco de músicas não vai para repositório público: a licença não deixa distribuir a música solta.
- Não medido: se a música é boa, se tem voz cantada e se o YouTube a reconhece como de outra pessoa (Content ID).

## Edição (`edicao`)

| parte | versões (a 1ª é a de sempre) |
|---|---|
| `legenda` | `contorno`, `caixa`, `realce` (a palavra falada na cor do canal), `limpa`, `marcador`, `lateral` |
| `caixa` (as caixas de todas as peças) | `filete`, `papel`, `vidro`, `bloco`, `contorno`, `redondo` |
| `transicao` | `fusao`, `corte`, `desliza`, `cortina`, `mergulho`, `zoom` |
| `cor` (dos clipes) | `natural`, `quente`, `fria`, `filme`, `viva`, `cinza` |
| `camera` | `aproxima`, `alterna`, `lateral`, `parada` |
| `etiqueta` (inscrição e like) | `pilula`, `cartao`, `barra`, `minima` |
| `telafinal` | `dupla`, `coluna`, `palco` |

- O que faltar fica na 1ª versão. Nome errado vira aviso do `compilar`, e a parte fica na de sempre.
- **A transição do canal só entra na troca de assunto:** no plano que começa a até 0,6 s do início de um bloco. Nas outras trocas, uma fusão rápida (ou nada, com `corte`).
- Com `"zoom"` num plano do `fundo`, vale o do roteiro, não a `camera`.
- A letra dentro das caixas escolhe sozinha entre clara e escura, com contraste de 3:1 ou mais.
- O print com marca-texto também varia por canal: `"print": {"jeito": "recorte", "cor": "#8FE3FF"}` (`docs/PRINT.md`).
- No roteiro, `"edicao": {"legenda": "limpa"}` troca só essa parte naquele vídeo, e `"edicao": false` desliga tudo.
- O vídeo de mapa (`docs/MAPA.md`) ainda não segue a edição: só a música.
- A tela final muda de desenho com a versão: os elementos do YouTube (vídeo, vídeo e inscrição) têm de ser postos de novo por cima das molduras no primeiro vídeo depois da troca.

**Estilo** (`docs/ROTEIRO.md`) é outra coisa: os gráficos por cima do vídeo. Os dois convivem: com estilo, `etiqueta`, `numero`, `barras` e `lista` seguem o estilo; legenda, diagrama, mapa, cena, cartão de citação e CTA seguem a edição. Dois canais no mesmo estilo ficam diferentes com `"fontes": "canal"` (as fontes da marca).

## Marca (`marca.molde`)

| parte | versões (a 1ª é a de sempre) |
|---|---|
| `selo` (o logo) | `anel`, `cheio`, `claro`, `horizonte`, `quadro` |
| `banner` | `selo`, `cartaz`, `faixa`, `dividido`, `padrao` |
| `fundo` (do banner e da tela final) | `escuro`, `claro`, `destaque` |

As cores, as fontes e o símbolo são de cada canal (`tema` e `simbolo`). A cor de fundo não precisa ser azul-marinho: vinho, verde-garrafa, café e grafite também passam no contraste.

## A conferência

```
node bin/cara.mjs                        o placar: a cara de cada canal da máquina e quem parece com quem
node bin/cara.mjs <canal | marca.json>   compara uma cara com a dos outros (sai com 1 se ficou parecida)
node bin/cara.mjs sugerir                combinações prontas, da mais distante dos seus canais para a mais próxima
```

O código compara com os canais ao lado do motor, em duas contas: a **marca** (cor de fundo, cor de destaque, fonte de título, selo e banner) e a **edição** (caixa, legenda, música, cor, transição, estilo, etiqueta, tela final e câmera), cada parte com um peso. Uma das duas com **60% ou mais** igual conta como parecida. Aí o `bin/marca.mjs` não renderiza a opção e o `bin/novo-canal.mjs` não cria o canal; `--mesmo-assim` força. Num canal que já existe, a comparação só informa.

Os canais ficam em outra pasta? `MOTOR_CANAIS=<pasta>` diz onde procurar.

Não medido: o desenho do símbolo, o gosto e as capas dos vídeos (elas seguem o modelo de cada canal).

## Trocar a cara de um canal que já existe

Só com o OK do dono, depois de ele ver o antes e o depois, e a partir de um vídeo novo: o que já está no ar não muda. O caminho:

1. `node bin/cara.mjs sugerir` e escolher a combinação pelo assunto do canal.
2. Num vídeo em andamento, pôr `"edicao"` e `"trilha": {"musica": …}` no `roteiro.json`, rodar `trilha compilar contato` e comparar a folha com a de antes.
3. O vídeo em andamento termina com a cara antiga: no `roteiro.json` dele, `"edicao": false`, `"trilha": {"musica": "documentario"}` e o `"estilo"` que o canal tinha (se o canal passou a usar `"fontes": "canal"`, com `"fontes": false`).
4. Com o OK, as chaves vão para o `canal.json`. Nome, logo e cores ficam, salvo se ele pedir.
