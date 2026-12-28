# Kit de peças

As peças que o `roteiro.json` usa em `"fx"`. Tela de 1920×1080; `x` e `y` em pixels a partir do canto de cima à esquerda. Todas entram e saem sozinhas (fade e movimento) entre `em` (ou `de`) e `ate`. As cores vêm do tema do canal (`canal.json` › `tema.cores`) e os números são escritos no idioma do tema (`tema.local`, ex.: `fr-FR`, `pt-BR`).

Vieram dos primeiros vídeos de um canal em francês (copropriété e carro), em 26/11/2026. Peça nova: um componente em `pecas.tsx` (ou num arquivo novo aqui), um nome em `PECAS` (`motor/remotion/Video.tsx`) e em `PECAS` (`motor/lib/compilar.mjs`), e uma linha nesta tabela. Toda peça nova entra aqui, inclusive a que nasceu para um canal só: o motor não lê a pasta `kit/` do canal. Texto de um idioma ou de um caso (carimbo, título, rótulo) vai em propriedade, nunca fixo na peça.

| tipo | o que é | propriedades (padrão) |
|---|---|---|
| `etiqueta` | caixa escura com barra na cor de destaque: título em caixa alta + subtítulo | `texto`, `sub`, `x` (90), `y` (80) |
| `numero` | número grande que conta até o valor, com rótulo e nota | `valor`, `prefixo`, `sufixo`, `rotulo`, `nota`, `cor`, `x`, `y`, `tam`, `conta` (s), `caixa` |
| `barras` | barras horizontais comparando valores; cada uma entra no seu `em` | `titulo`, `itens` [{`rotulo`, `valor`, `texto`, `cor`, `em`}], `max`, `nota`, `x`, `y`, `larg` |
| `lista` | lista que cresce item por item; marcas `ok`, `x`, `ponto`, número ou símbolo | `titulo`, `itens` [{`texto`, `em`, `marca`}], `x` (140), `y` (200), `tam` (42) |
| `carimbo` | carimbo que bate inclinado na tela | `texto`, `cor` (vermelho), `x` (960), `y` (540), `rot` (−8), `tam` (90) |
| `titulo` | título do vídeo em duas linhas (a 2ª maior) | `linhas` [2], `tam2` (150) |
| `carta` | documento em papel (pedido, extrato, orçamento) com linhas que entram na fala e carimbo opcional no canto | `cabecalho`, `titulo`, `linhas` [{`rotulo`, `valor`, `em`}], `carimbo` (nenhum; ex.: "EXEMPLE", "MUSTER"), `x` (1000), `y` (150) |
| `registro` | livro-caixa com lançamentos | `de`, `linhas` [{`rotulo`, `valor`, `em`, `cor`}], `x` (1440), `y` (60) |
| `calendario` | régua de prazos: marcos (quadrado com letra ou sigla, rótulo embaixo) que entram um por um sobre uma linha, e um carimbo que bate em `risco` | `titulo`, `marcos` [{`rotulo`, `letra`, `cor` (destaque), `em` (padrão: em + 0,4 s + 1,1 s por marco)}], `carimbo` (nenhum), `risco`, `x` (160), `y` (250) |
| `final` | cartão final, tela cheia, com frase e subtítulo | `texto`, `sub` |
| `hodometro` | contador de rodinhas que gira até cada marco, com a data embaixo | `de`, `marcos` [{`t`, `km`, `data`}], `unidade` ("km"), `x` (70), `y` (60), `alt` (64) |
| `duascolunas` | conta em duas colunas (ex.: à vista × a prazo) com total e vencedor destacado | `de`, `titulo`, `colunas` (["COMPTANT", "CRÉDIT"]), `linhas` [{`rotulo`, `comptant`, `credit`, `em`}], `total` {`comptant`, `credit`, `em`, `vence`}, `rotuloTotal` ("TOTAL"), `x`, `y`, `larg` |
| `medidor` | barra de reserva que desce ou sobe por passos | `de`, `titulo`, `passos` [{`em`, `valor`, `nota`}], `max` (10000), `prefixo` (nenhum), `sufixo` (" €"; para real, `"prefixo": "R$ ", "sufixo": ""`), `x`, `y`, `larg` |
| `bordkarte` | cartão de embarque com o assento grande; o assento pode pulsar e um ✓/✕ pode bater em cima | `assento`, `nome`, `origem`, `cidadeOrigem`, `destino`, `cidadeDestino`, `voo`, `data`, `portao`, `embarque`, `classe`, `titulo` ("BOARDING PASS"), `rotulos` {…}, `realce` {`em`, `ate`}, `marca` {`em`, `tipo`: ok/x}, `x` (960), `y` (420), `escala`, `rot` (−3) |
| `sitzplan` | cabine vista de cima (nariz à esquerda) com assentos que se pintam, pessoas que trocam de lugar e fileiras de saída | `fileiras` ([10, 20]), `letras` ("ABCDEF"), `corredorDepois` ("C"), `assentos` [{`id`: "14C", `em`, `ate`, `cor`, `rotulo`, `pessoa`, `lado`: "fora" (fora da cabine, com linha) ou "corredor"}], `movimentos` [{`em`, `origem`, `destino`, `cor`, `dur`}], `saidas` [{`fileira`, `rotulo`, `em`}], `titulo`, `x` (960), `y` (430), `escala` |
| `zitat` | cartão de citação (contrato, lei, comunicado) com marca-texto nas expressões-chave | `cabecalho`, `texto`, `destaques` [strings], `realce` {`em`} (padrão: em + 1 s), `fonte`, `aspas` (["„", "“"]), `x` (960), `y` (430), `larg` (1360), `tam` (54) |
| `inscricao` | etiqueta de inscrição e like num canto: selo e nome do canal, botão de inscrição que vira "inscrito" e joinha que se pinta, com um cursor que clica nos dois (~6 s). Normalmente quem põe é o compilar, pelo `canal.json` › `cta` (`docs/ROTEIRO.md`) | `marca` {`nome`, `simbolo`} (o compilar põe a do canal), `canto` ("superior-direito"), `textos` {`inscrever`, `inscrito`} (os do YouTube na língua do tema), `escala` (1) |
| `telafinal` | tela final em tela cheia, na marca do canal: nome e slogan, 2 molduras de vídeo e o selo com o botão de inscrição, nos lugares dos elementos de tela final do YouTube. A legenda some por cima dela. Com `proximo` (07/12/2026), a pergunta que o vídeo deixa vai no lugar do slogan e a capa do próximo enche a moldura da esquerda | `marca`, `slogan`, `textos` (`inscrever`, `inscrito`, `proximo`), `proximo` {`pergunta`, `capa`} |
| `mapa` | mapa em tela cheia sobre uma base feita por `bin/mapa.mjs` (Natural Earth, equirretangular): pontos que pulsam com rótulo, rotas que se desenham com seta e câmera que vai de um enquadramento ao outro | `src` (o SVG em midia/), `caixa` [lonMin, latMin, lonMax, latMax] (a mesma do bin/mapa.mjs), `largura` (2400), `pontos` [{`lon`, `lat`, `rotulo`, `sub`, `em`, `ate`, `cor`, `lado`: direita/esquerda/cima/baixo}], `rotas` [{`pontos` [[lon, lat]…], `em`, `dur` (3), `cor`, `tracejado`, `seta` (true)}], `camera` [{`em`, `lon`, `lat`, `escala` (1 = a caixa inteira)}], `titulo`, `sub` |
| `diagrama` | desenhos de midia/ (SVG ou PNG) em camadas sobre um palco escuro: cada camada entra, se mexe por quadros (mover, girar, crescer, sumir) e sai; rótulos com seta. Para mostrar como um bicho, uma máquina ou um processo funciona | `camadas` [{`src`, `larg`, `em`, `ate`, `x`, `y` (o centro), `rot`, `escala`, `opac`, `quadros` [{`em`, `x`, `y`, `rot`, `escala`, `opac`}], `dur` (0,8 s por transição), `brilho` (cor)}], `rotulos` [{`texto`, `sub`, `x`, `y`, `em`, `ate`, `seta` [x, y], `cor`}], `fundo`, `titulo` |
| `cena` | animação 2D em tela cheia: o ambiente desenhado (mar com raios de luz e bolhas, abismo com neve marinha, céu com nuvens ou fundo liso; chão opcional) e desenhos de midia/ que andam por caminhos em curva, com a cauda que ondula, o corpo que flutua, o rastro do caminho e um rótulo que acompanha; a câmera muda de enquadramento ou segue um ator. Para a cena sem imagem do assunto e para o que a filmagem não mostra (rota, comportamento, tamanho) | `atores` [{`src`, `larg`, `em`, `ate`, `caminho` [[x, y]…] (px do palco 1920×1080; pode passar da tela), `x`, `y` (parado), `dur` (s para percorrer; padrão: o tempo na tela), `vira` (true), `inclina` (true), `cauda` ({`corte` 0,4, `amp` 9°, `freq` 1,2} ou false), `flutua` (8 px), `rastro` (true ou cor), `escala`, `opac`, `brilho`, `rotulo`, `sub`, `cor`, `rotuloX`, `rotuloY` (o meio da borda de baixo do rótulo, em px a partir do centro do ator; padrão: acima do desenho), `rot` (0°; giro fixo), `onda` {`modo` ("corpo" ou "nadadeira"), `amp`, `comp`, `freq`, `cresce`, `base`} (nenhuma; no lugar da `cauda`), `sobre` [{`src`, `onda`, `atras`, `opac`}] (desenhos que andam junto)}], `ambiente` ("mar", "abismo", "ceu", "liso"), `chao` (false), `cores` {`topo`, `baixo`}, `camera` [{`em`, `x`, `y`, `escala`, `segue` (índice do ator)}], `titulo`, `sub`, `semente` (7) |
| `print` | a página real de um site confiável (o título e o parágrafo), com o marca-texto passando linha por linha no trecho citado e o nome do site sempre na tela. Quem fotografa é o comando `print` (`docs/PRINT.md`) | `print` (o nome dado no comando), `realce` {`em`, `ate`}, `jeito` ("folha", "cheia", "recorte"), `cor` ("#FFE14A") |
| `mes` | folha de calendário de parede, presa num prego, com o mês em grade de 7 colunas: o nome do mês e os dias da semana no idioma do tema, notas escritas à mão letra a letra, risco de caneta, dia circulado, faixa de marca-texto sobre dias seguidos e carimbo. Para mostrar de relance como o tempo de alguém foi tomado | `ano`, `mes` (1 a 12), `titulo` (o nome do mês, do `Intl`), `sub` (o ano; "" tira), `primeiroDia` (1 = segunda; 0 = domingo), `diasSemana` (os 7 nomes; do `Intl`), `notas` [{`dia`, `texto` (até 2 linhas; `\n` quebra), `cor` (tinta escura), `em` (sem: já escrita), `risca` {`em`, `cor`}, `cheia`}], `circulos` [{`dia`, `em`, `cor` (vermelho)}], `faixas` [{`dias` [primeiro, último], `texto`, `cor` ("#FFE14A"), `em`}], `carimbo` {`texto`, `em` (em + 1 s), `cor` (vermelho), `dia` (sem: no meio da grade), `rot` (−12), `tam` (40 num dia, 92 no meio), `dx`, `dy`}, `x` (960), `y` (450; o centro), `escala` (1), `rot` (−1,5), `larg` (1200), `papel` ("#FBF8F2"), `cabecalho` (`base`), `letra` ("Caveat"), `tamNota` (automático), `fora` ("apagado" ou "vazio"), `folga` ([6, 0]), `vermelhos` ([0]), `rotulo` {`texto`, `sub`}, `rotuloX`, `rotuloY` (90, 80) |
| `conceito` | **só com estilo.** Título-conceito: a palavra grande na cor do estilo, com barra e uma frase de explicação. Com `lado: "centro"`, nome centralizado no terço de baixo, com subtítulo | `texto`, `sub`, `lado` ("esquerda"), `x`, `y` (250, 360), `tam` (140), `cor`, `tela` |
| `linhatempo` | **só com estilo.** Linha do tempo sobre o vídeo: título no alto, linha que se desenha e pontos (bolinha, rótulo e descrição) igualmente espaçados | `titulo`, `pontos` [{`rotulo`, `sub`, `em` (padrão: um atrás do outro, depois da linha)}], `y` (565, a linha), `tela` |
| `impacto` | **só com estilo.** A frase que resume, centralizada, com marca-texto na cor do estilo numa das linhas. A legenda some enquanto ela está na tela | `linhas` [textos], `realce` (a última; 1 = a 1ª), `tam` (68), `y` (540), `tela` |
| `cifra` | **só com estilo.** Número grande em tela cheia sobre a grade escura do estilo, com rótulo embaixo. Número conta até o valor; texto ("R$ 300–400") aparece como está. A legenda some enquanto ela está na tela | `valor`, `prefixo`, `sufixo`, `rotulo`, `conta` (1,1 s), `tam` (230), `y` (520), `tela` (true; false = sobre o vídeo) |
| `tarja` | **só com estilo.** Tarja num canto, acima da legenda: pílula (grade), filete (editorial) ou faixa (arquivo). Não escurece o fundo | `texto`, `antes` (ex.: "04:52", mais apagado), `canto` ("inferior-esquerdo"; também superior-esquerdo, superior-direito, inferior-direito), `tam` (40) |

Até 27/11/2026, a `carta` tinha o carimbo "EXEMPLE" fixo e o `calendario` era a régua fixa do DPE. Para refazer a régua do DPE: `"titulo": "Interdiction de louer avec un nouveau bail"`, `"marcos": [{"rotulo": "2025", "letra": "G", "cor": "#E5484D"}, {"rotulo": "2028", "letra": "F", "cor": "#F07B3F"}, {"rotulo": "2034", "letra": "E", "cor": "#F2B233"}]`, `"carimbo": "SUPPRIMÉ ? · VOTE DU 17/11/2026"` e o `risco` de antes (os marcos de lá entravam 0,4, 1,6 e 2,6 s depois do `em` da peça; para o mesmo ritmo, dê a cada marco o seu `em`).

`registro`, `hodometro`, `duascolunas` e `medidor` usam `de` (e não `em`) para o começo. Nas peças de aviação (`pecas_aviacao.tsx`, 27/11/2026), `x` e `y` são o centro da peça, e os tempos aninhados usam a chave `em` (o compilador resolve em qualquer nível; `de` e `t` não servem de nome de propriedade, porque `de` é tempo e `t` é o relógio da peça).

`mapa` e `diagrama` (`pecas_mapa.tsx`, 02/12/2026, de um vídeo sobre orcas): a base do mapa sai de `node bin/mapa.mjs <canal>/videos/<vídeo>/midia/<nome>.svg <lonMin> <latMin> <lonMax> <latMax>` (crédito "Natural Earth, domínio público" no `creditos.json`); a caixa pode passar de 180° (ex.: 140 a 200). A peça cobre a tela de 16:9 com a base: fora dessa proporção, o comando avisa o que vai sair cortado e mostra a caixa que cabe; com `--ajustar`, já desenha nela (`motor/lib/caixa-tela.mjs`, desde a 0.2.25). No `diagrama`, os desenhos são do canal (crédito `"fonte": "própria"`), e os instantes dos quadros usam a chave `em`.

`cena` (`pecas_cena.tsx`, 10/12/2026, pedido do dono depois de um vídeo sobre tubarões com mar e costa genéricos onde faltou imagem): o ambiente é desenhado pela peça; os atores são desenhos do canal em midia/ (SVG chapado, crédito `"fonte": "própria"`), **virados para a direita** (a peça espelha quem anda para a esquerda). A `cauda` corta o desenho na fração `corte` a partir da esquerda e balança essa parte: num peixe, 0,35 a 0,45; num carro ou avião, `"cauda": false`. O caminho passa por todos os pontos em curva suave; com a câmera seguindo (`"segue": 0`), ele pode ir além da tela. Os instantes aninhados usam `em` e `ate`; `dur` é duração em segundos. Testar: `node testes/ver-peca.mjs <fx.json> --midia <pasta com os desenhos>`.

**Os desenhos das peças `cena` e `diagrama` (21/12/2026):** cada bicho ou objeto sai de uma foto de referência dele (proporção, cabeça, nadadeiras, marcas), não de memória; mão e corpo humano, só na escala certa e segurando de verdade; os desenhos de uma cena, com o mesmo acabamento. Antes do render, `node bin/motor.mjs <vídeo> desenhos` (no canal: `node motor.mjs <vídeo> desenhos`) grava `saida/desenhos-*.jpg`, com cada desenho sozinho, recortado no que ele desenha e ampliado, na ordem das cenas (`motor/lib/desenhos.mjs`).

`cena` com `rot`, `onda` e `sobre` (14/12/2026, de um vídeo sobre um peixe comprido de um canal em italiano): o ator fica em pé, ondula de ponta a ponta (enguia, cobra-d'água, alga, fita, bandeira) ou ondula só uma parte (nadadeira, asa de arraia, franja). Ator sem essas chaves sai igual pixel a pixel ao de antes.
- **`rot`**: graus, somados à inclinação do caminho; `-90` põe em pé, com a cabeça para cima. Para subir ou descer sem virar nem inclinar, `"vira": false, "inclina": false`. Quem anda para a esquerda com `vira` ligado é espelhado já girado (a cabeça continua para cima). O rótulo padrão fica acima do centro e cai em cima do desenho em pé: dê `rotuloX` e `rotuloY`.
- **`onda`**: viaja da cabeça (direita) para a cauda (esquerda); `freq` negativa inverte. `"modo": "corpo"` (padrão) desloca o desenho inteiro: `amp` em px (40), `comp` = ondas no comprimento (1,5), `freq` em Hz (0,6), `cresce` de 0 a 1 = quanto a onda cresce da cabeça para a cauda (0,7). `"modo": "nadadeira"` muda só a altura, presa na linha `base` (fração da altura do desenho, de cima para baixo; 0,5): `amp` é fração da altura (0,35), `comp` 5, `freq` 1,2, `cresce` 0. Com `onda`, a `cauda` do ator não se aplica.
- **`sobre`**: desenhos com a **mesma viewBox** do `src`, empilhados no ator (mesma posição, balanço, escala, giro e sombra); `atras: true` desenha atrás dele. Sem `onda` própria, o desenho acompanha a `cauda` do ator e não ondula (nem quando o ator ondula). Para o corpo ficar reto com a nadadeira ondulando, `"cauda": false` no ator.

```json
{"tipo": "cena", "em": "vertical", "ate": "vertical+12", "ambiente": "abismo", "atores": [
  {"src": "midia/peixe-corpo.svg", "larg": 720, "rot": -90, "caminho": [[960, 505], [960, 405]], "vira": false, "inclina": false, "cauda": false, "flutua": 4,
   "sobre": [{"src": "midia/peixe-nadadeira.svg", "atras": true, "onda": {"modo": "nadadeira", "amp": 0.35, "comp": 6, "base": 0.46}}],
   "rotulo": "Em pé", "sub": "só a nadadeira se mexe", "rotuloX": 420, "rotuloY": -60}]}
```

`mes` (`pecas_calendario.tsx`, 14/12/2026, de um vídeo de um canal em francês: a vida de um casal de aposentados contada pela folha do calendário da cozinha): a folha é papel (não segue a caixa da edição do canal); só o `rotulo` opcional usa `emCaixa`, `tintas` e `emCaixaAlta`, como a `etiqueta`, e com ele a folha vai para a direita (`x` 1170, `larg` 1080).
- **Mês:** o primeiro dia da semana e o número de dias saem de `ano` e `mes`. Os nomes do mês e dos dias vêm do `Intl` no `tema.local` (em fr-FR: MARS, LUN… DIM), e `titulo` e `diasSemana` trocam. Mês de 5 ou 6 semanas: a grade tem a mesma altura, e as células do de 6 ficam mais baixas.
- **Tempos:** os aninhados usam `em`. Nota, círculo e faixa sem `em` já estão na folha quando ela entra; com `em`, a nota se escreve letra a letra (até 1,1 s), o círculo se desenha em 0,6 s e a faixa corre semana por semana. Os dias da faixa vão em `dias` [primeiro, último]: `de` e `ate` seriam lidos como tempo.
- **Letra:** a `letra` (nome do Google Fonts) carrega na hora do render, como as fontes do tema; `""` usa a de texto do tema. A nota cabe na célula sozinha: o tamanho e a quebra em 2 linhas são escolhidos pelo texto, sem medir no navegador. Nota curta (até ~12 letras por linha) sai grande; 2 notas no mesmo dia dividem a célula.
- **Cores:** toda tinta (nota, risco, círculo, carimbo) escurece até ter contraste com o `papel`: um destaque claro (âmbar) vira um tom escuro dele. A `cor` aceita os nomes do tema (`destaque`, `vermelho`, `verde`…).
- **Faixa e carimbo:** as notas passam por cima do marca-texto, e só as células sob o rótulo da faixa deixam a parte de baixo para ele. O carimbo num `dia` da borda entra para dentro da folha e cobre de leve o que está embaixo.
- **Tela:** com `y` 450 e `escala` 1, a folha vai de ~25 a ~870 px (do prego às folhas de baixo) e fica acima da legenda.

```json
{"tipo": "mes", "em": "quartas", "ate": "quartas.fim", "ano": 2026, "mes": 3,
 "notas": [{"dia": 4, "texto": "Lou ♥", "cor": "vermelho", "em": "quartas:mercredi"},
           {"dia": 22, "texto": "Déj. Céline", "em": "quartas:dimanche", "risca": {"em": "annule", "cor": "vermelho"}},
           {"dia": 11, "texto": "Lou", "cor": "destaque", "cheia": true, "em": "quartas:mercredi+0.6"}],
 "circulos": [{"dia": 4, "em": "quartas:chaque"}],
 "faixas": [{"dias": [13, 15], "texto": "vacances", "em": "quartas:vacances"}],
 "carimbo": {"texto": "ANNULÉ", "dia": 22, "em": "annule+0.5"}}
```

`inscricao` e `telafinal` (`cta.tsx`, 28/11/2026) usam o selo da marca (`marca.tsx`, o mesmo do logo). O dono pediu o CTA como sugestão de cada canal: canal sem `cta` não ganha nenhuma das duas.

## Edição do canal (14/12/2026)

A legenda, as caixas, as transições, a cor dos clipes, a câmera, a etiqueta e a tela final têm versões (`edicoes.json`; `docs/CARA.md`). Quem aplica é o `edicao.ts`, com o global `ED`, trocado antes de cada quadro como o tema e o estilo. **Peça nova com caixa** não fixa a cor: usa `emCaixa('titulo' | 'painel' | 'rotulo', <o estilo de sempre>, cor)`, as letras de `tintas(...)`, o fio só com `comFio()` e a caixa alta de `emCaixaAlta()`. Na versão de sempre (`filete`), `emCaixa` devolve o estilo recebido sem mexer.

## Estilos (07/12/2026)

Vieram do estilo "VidRush" (gráficos por cima do vídeo de banco, grade semitransparente, fonte e cor que mudam juntas; estudo do dono). Um vídeo ganha estilo com `"estilo"` no `canal.json` ou no `roteiro.json` (`docs/ROTEIRO.md`). **Vídeo sem estilo não muda nada:** as peças de sempre rodam como antes (conferido em 07/12/2026: compilado igual byte a byte e quadros iguais pixel a pixel ao código anterior).

Com estilo:
- as 5 peças de estilo (`conceito`, `linhatempo`, `impacto`, `cifra`, `tarja`) usam a fonte, a cor e o movimento dele;
- `etiqueta`, `numero`, `barras` e `lista` trocam pela versão no estilo (`EtiquetaE`, `NumeroE`, `BarrasE`, `ListaE`, com as mesmas propriedades): sem o painel escuro, com a fonte, a cor e o movimento do estilo. As `barras` ganham trilho e, com `"marcador": "letra"` ou `"numero"`, A/B/C ou #1 #2 #3 na frente; o `numero` ignora `caixa`;
- as outras peças (`carta`, `mapa`, `diagrama`, CTA…) ficam com o tema do canal;
- o **véu e a grade** entram sozinhos com as peças que escurecem o fundo (`conceito`, `linhatempo`, `impacto`, `cifra`, `barras`, `numero`, `lista`) e saem com elas; `"veu": false` numa peça tira, `"veu": true` põe em outra. No `arquivo`, o fundo também fica sépia, com grão;
- qualquer peça de estilo aceita `"tela": true`: a cartela opaca do estilo (cor de tela, grade e grão) no lugar do vídeo, como a `cifra`;
- sem `cor`, a peça usa o destaque do estilo; `"cor": "destaque"` é o destaque do **canal**.

| estilo | fontes | destaque e paletas | sobre o vídeo | movimento |
|---|---|---|---|---|
| `grade` | Anton + Inter | azul #3B82F6 (`azul`), `amarelo`, `ciano`, `laranja`, `vermelho`, `verde` | véu 0,42 + grade branca a 11%, células de 48 px | `seco`: véu e grade em 0,15 s, texto sobe 18 px em 0,3 s, a frase 0,4 s depois, a bolinha pula; sai em 0,15 s |
| `editorial` | Playfair Display + Inter | ouro #C8A55A (`ouro`), `sepia` (fundo sépia), `frio`, `vidro` (liga a grade) | véu 0,5, sem grade | `lento`: entra subindo em 0,7 s, a frase 0,6 s depois; sai em 0,5 s |
| `arquivo` | Special Elite + Courier Prime | vermelho #B3261E (`arquivo`), `manila`, `necroterio`, `vidro` (liga a grade) | véu 0,38, fundo sépia e grão | `maquina`: tarja corre da esquerda e o texto é batido (30 letras/s); sai em 0,3 s |

| `revista` (14/12/2026) | DM Serif Display + Work Sans | coral #E4572E (`coral`), `vinho`, `oliva` | véu 0,46, sem grade, título sobre tarja cheia | `lento` |
| `prancheta` (14/12/2026) | Space Grotesk + IBM Plex Mono | azul-claro #7FD1FF (`planta`), `giz`, `ambar` | véu 0,5 + grade fina de 32 px | `maquina` |
| `caloroso` (14/12/2026) | Baloo 2 + Nunito | mel #FFB454 (`mel`), `tomate`, `menta` | véu 0,36, sem grade, fundo levemente sépia | `lento` |

Com `"fontes": "canal"`, o estilo usa as fontes do tema do canal. Toda paleta aceita também `canal` (o destaque do tema do canal). Nela, o texto sobre o destaque (tarja, letra das barras, item marcado da linha do tempo) é o do estilo se tiver contraste de 3:1 com a cor do canal; senão, troca sozinho pela cor de tela ou de texto do estilo (`sobreODestaque` em `estilos.ts`, 08/12/2026: no grade, o branco sobre o ciano #5CE1E6 de um canal dava 1,6:1 e virou escuro).

**A tabela fica em `estilos.json`**: fontes (nomes do Google Fonts, carregadas na hora do render), pesos, `caixaAlta`, `italicoImpacto`, `tarjaTitulo` (o título do conceito sobre a tarja), `tarja` (pilula, filete ou faixa), `mov` (seco, lento ou maquina), `cores` (`destaque`, `sobreDestaque` = o texto sobre o destaque, `texto`, `apagado`, `trilho`, `tela`), `veu`, `grade` e `gradeTela` ({`cel`, `opac`} ou null), `sepia`, `grao` e `paletas` (cada uma troca só o que disser). A 1ª paleta é a padrão.
- **Estilo novo:** é uma entrada nova no `estilos.json`, sem código, se os 3 movimentos e as 3 tarjas servirem.
- **Movimento ou tarja nova:** vai em `estilos.ts` e `pecas_estilo.tsx`, com uma linha aqui.

O compilar (`motor/lib/estilo.mjs`) resolve a paleta e manda o estilo pronto no compilado, com as janelas do véu. Ele também confere a cobertura e avisa quando:
- uma peça de estilo dura menos de 3 s ou mais de 12 s (a `linhatempo`, de 4 a 18 s; a `tarja`, de 2 a 10 s);
- duas peças com véu ficam na tela ao mesmo tempo;
- a peça de estilo está num vídeo sem estilo.
