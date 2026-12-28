# O roteiro de um vídeo (`roteiro.json`)

Um vídeo é uma pasta com um `roteiro.json`. Nele vão a narração e as cenas. Não existe código próprio por vídeo: tudo o que aparece na tela é uma peça do kit (`motor/remotion/kit/LEIA-ME.md`), ligada a um instante da fala.

Vídeo de mapa (satélite vivo, câmera de um lugar a outro, efeitos presos ao mapa): `"tipo": "mapa"` no roteiro, com as etapas `geo` e `mapas` a mais. O formato está em `docs/MAPA.md`.

```
<canal>/videos/<vídeo>/
  roteiro.json     o que se escreve
  midia/           clipes e fotos deste vídeo (+ creditos.json)
  gerado/          narração, timeline, trilha, compilado, partes do render (pode apagar e refazer)
  saida/           final.mp4 (-14 LUFS), celular.mp4, previa.mp4, folhas de quadros
```

## Etapas

```
node bin/motor.mjs <vídeo>                  narrar, trilha, compilar
node bin/motor.mjs <vídeo> rapido           só compilar (depois de mexer nas cenas)
node bin/motor.mjs <vídeo> contato 12 40 95 folha de quadros nesses segundos (saida/contato-N.jpg)
node bin/motor.mjs <vídeo> render           o vídeo inteiro (saida/final.mp4 e previa.mp4)
node bin/motor.mjs <vídeo> render celular   também saida/celular.mp4 (~300 MB a mais num vídeo de 13 min)
node bin/limpar.mjs <canal> [--apagar]       o que ocupa disco por causa do motor; --apagar apaga só o seguro
node bin/apagar-sobras.mjs <vídeo> [publicado] [--apagar]   apaga as sobras: só ficam o final e a thumb (o título e a descrição, até publicar)
```

- **narrar:** gera a voz por bloco e o `gerado/timeline.json` com o tempo de cada palavra e de cada marcador. Tem cache: mexer só nos marcadores ou nas cenas não gera a voz de novo (nem gasta crédito).
- **trilha:** música sintetizada (sem direitos autorais), do tamanho do vídeo.
- **compilar:** resolve os tempos e confere o roteiro. A conferência é por código: os avisos dizem o que está errado (peça que não existe, tempo que não existe, clipe que falta, desenho ou foto de uma animação que não existe ou está sem crédito, peça que termina antes de começar). Com erro, o render não sai.
- **contato:** alguns quadros para revisar antes do render (bem mais rápido que renderizar). `rapido contato 62 75` compila e já tira a folha.
- **render:** em partes, cada uma num Chrome novo; se cair, rode de novo e as partes prontas são aproveitadas. O número de abas e de pedaços se ajusta à RAM livre (ele mostra a RAM livre no começo; com menos de 4 GB, avisa para fechar o que não está em uso).
- **Tela preta no meio** (28/12/2026): no fim, o render procura trecho preto na prévia e diz o minuto e o clipe. É aviso: uma imagem escura pode ser de propósito; olhe cada um.
- **Como um contêiner descartável** (01/12/2026): render, contato e marca escrevem tudo o que é bruto (pacote, cópias dos clipes, áudio, perfil do Chrome) numa pasta temporária só deles (`gerado/tmp-<pid>`, ou `motor-marca-<pid>` no Temp), apagada no fim, no erro e no Ctrl+C. Com o final conferido (a duração bate), as partes também são apagadas; `render manter-partes` guarda. Se o render cair, as partes ficam para retomar.

## Cabeçalho

```json
{
  "titulo": "…",
  "voz": {"motor": "elevenlabs", "id": "<voice_id>", "modelo": "eleven_v4", "ajustes": {"stability": 0.5}},
  "inicio": 0.8, "cauda": 4.0, "aparar": true,
  "trilha": {"pulso": ["blocoA", "blocoB"], "tambores": ["blocoA", "blocoB"]},
  "volMusica": 0.045,
  "legenda": {"oculta": [["titre-0.2", "km0-0.3"]]},
  "beats": […], "fundo": […], "fx": […], "sons": […],
  "fontes": […]
}
```

- **voz:** sem ela, vale a do `canal.json`. Voz grátis para rascunho: `{"motor": "edge", "id": "pt-BR-AntonioNeural", "velocidade": "-2%"}`. A chave da ElevenLabs fica em `~/.motor/chaves.env`, nunca no roteiro.
- **inicio / cauda:** segundos de silêncio antes da 1ª fala e depois da última.
- **aparar** (opcional, no roteiro ou no `canal.json`; 07/12/2026): corta o silêncio que a voz sintética deixa nas pontas de cada bloco (medido: a ElevenLabs deixa ~0,4 s no fim; o Edge, ~0,2 s no começo e ~0,9 s no fim). Aí a `pausa` vira o silêncio de verdade entre as falas e o ritmo fica mais firme (num vídeo de 44 blocos, uns 18 s a menos). O áudio no cache não muda: a etapa narrar só mede as pontas (ffmpeg, -45 dB) e o render corta. Sem ele, nada muda.
- **trilha:** entre quais blocos entram o pulso grave e os tambores (o trecho tenso). Sem isso, a música fica calma. As músicas `calmas` não têm batida e ignoram os dois.
- **musica** (no `canal.json`; num vídeo só, `"trilha": {"musica": …}`): qual das músicas do motor toca, ou `{"arquivo": "trilha/x.mp3", "credito": "…"}`, a música pronta do criador, sempre a 30 dB ou mais da voz. Sem ela, a de sempre. `docs/CARA.md`.
- **edicao** (opcional, no `canal.json` ou no roteiro; 14/12/2026): legenda, caixas, transição, cor dos clipes, câmera, etiqueta e tela final do canal. Sem ela, nada muda. `docs/CARA.md`.
- **volMusica:** volume da trilha (0,045 fica baixo, embaixo da voz).
- **musicaAbaixoDaVoz** (no `canal.json` ou no roteiro; 16/12/2026, pedido do dono: "a trilha tem que ser um som suave de fundo que quase não aparece"): quantos dB a trilha fica abaixo da voz. O padrão é 30. A etapa `trilha` mede a voz de cada vídeo e grava a música nessa distância, já contando a `volMusica`; o render leva o filme a −14 LUFS por igual, sem subir as pausas. Com a mesma `volMusica` de antes, a trilha saía a 15 dB da voz num canal e a 24 dB em outro. Sem a chave, nada muda. Trocou o número? Rode `trilha` de novo antes do render.
- **musicaForaDaVoz** (no `canal.json` ou no roteiro; 17/12/2026): `true` tira da música a faixa de frequência da fala (250 Hz a 4 kHz) até ela ter no máximo 15% da energia nessa faixa; um número troca os 15%. O grave fica, e a música passa a ficar embaixo da voz em vez de cobrir o narrador. Mesmo volume em LUFS não quer dizer mesmo incômodo: num canal, a música antiga tinha 10% da energia nessa faixa e nenhuma reclamação; a nova (violão), 66 a 71%, e o vídeo que viralizou juntou 16 reclamações da música em 34 comentários. A etapa `trilha` mostra quanto havia, quanto ficou e o corte (ex.: `faixa da voz: 62% → 12% (corte de 12 dB)`). Sem a chave, nada muda.
- **legenda:** a legenda sai da própria fala, palavra por palavra. Em francês, `"pontuar": true` (no roteiro ou no `canal.json` › `legenda`) devolve à palavra anterior o "?", o "!", o ":" e o ";" que vêm separados por espaço. `oculta` lista trechos sem legenda (o título, o cartão final); `"legenda": false` tira toda.
- **escurecer** (opcional): `{"entra": 0.6, "sai": [2.4, 0.2]}` é o padrão (sai do preto no começo e volta no fim).
- **fusao** (opcional): segundos de fusão entre clipes de fundo (padrão 0,3).
- **tema** (opcional): troca cores do canal só neste vídeo.
- **estilo** (opcional, no roteiro ou no `canal.json`; 07/12/2026): veja "Estilo" abaixo.
- **fontes:** lista de fontes dos fatos (vai para a pesquisa, não para a tela).

## Estilo (`estilo`)

Gráficos por cima do vídeo de banco, no jeito "VidRush": véu e grade que entram com a peça, título-conceito, linha do tempo, número em tela cheia, frase de impacto e tarja. A fonte, a cor e o movimento mudam juntos. Os estilos, as paletas e as peças estão em `motor/remotion/kit/LEIA-ME.md` (seção "Estilos").

```json
"estilo": {"nome": "grade", "paleta": "amarelo", "cobertura": "media"}
```

- **nome:** `grade` (Anton, azul, grade quadriculada, entrada seca), `editorial` (Playfair, ouro, entrada lenta), `arquivo` (máquina de escrever, tarja vermelha, sépia e grão), `revista` (serifa grossa, coral, tarja cheia), `prancheta` (papel quadriculado azul, letra de projeto) ou `caloroso` (letra redonda, mel, cápsulas). Só o nome também vale: `"estilo": "grade"`.
- **paleta** (opcional): uma das paletas do estilo; `"canal"` usa o destaque do tema do canal, e o texto por cima dele sai claro ou escuro conforme o contraste com essa cor. Sem ela, a primeira.
- **cobertura** (opcional): quantas peças por minuto o vídeo pede. `baixa` = uma a cada ~2 min, `media` = uma por minuto, `alta` = duas por minuto. Ponha a peça onde a fala explica algo: o objeto (conceito), a data (linha do tempo), o número (cifra), a conclusão (impacto), o lugar ou a hora (tarja).
- **fontes** (opcional): `"canal"` usa as fontes do tema do canal no lugar das do estilo (14/12/2026); `false`, num roteiro, volta às do estilo.
- **grade** (opcional): `"sempre"` deixa a grade do estilo no vídeo inteiro, não só com as peças.
- **veu** (opcional): troca a força do véu do estilo (0 a 0,85).
- **Onde vai:** no `canal.json`, vale para todos os vídeos do canal; no roteiro, troca só o que disser (`"estilo": {"paleta": "verde"}` muda só a paleta); `"estilo": false` no roteiro desliga.

Com estilo, `etiqueta`, `numero`, `barras` e `lista` mudam de cara sozinhas (mesmas propriedades). As outras peças e o CTA ficam com o tema do canal. Enquanto `impacto` e `cifra` estão na tela, a legenda some (sem precisar de `legenda.oculta`).

O compilar mostra o resumo (`estilo: grade (azul): 12 peça(s), 1,1 por minuto, 34% do tempo; maior buraco 48,0 s`) e avisa:
- **duração:** peça de estilo com menos de 3 s (não dá para ler) ou mais de 12 s (a imagem parece parada); a `linhatempo` vai de 4 a 18 s, a `tarja` de 2 a 10 s;
- **véu duplo:** duas peças com véu (`conceito`, `linhatempo`, `impacto`, `cifra`, `barras`, `numero`, `lista`) ao mesmo tempo;
- **cobertura** (em vídeo de 3 min ou mais, com `cobertura` dada): menos de 60% ou mais de 160% do alvo por minuto, ou um trecho sem peça maior que o dobro do intervalo do alvo (na `media`, mais de 2 min);
- **sem estilo:** peça de estilo num vídeo sem `estilo` (isso é erro: não renderiza).

As peças do CTA (`inscricao`, `telafinal`) não contam na cobertura, e o trecho da tela final fica de fora.

## Blocos (`beats`)

```json
{"id": "km0", "pausa": 0.5, "texto": "{km0}Zéro kilomètre. Le bon de commande est posé sur le tableau de bord. {prixmoyen}C'est un peu moins…"}
```

- **id:** nome curto do bloco, único.
- **texto:** o que a voz diz. `{marcador}` logo antes da palavra marca o instante em que ela é dita (ids únicos no vídeo inteiro).
- **pausa:** silêncio depois do bloco (s). 0,35 é o padrão; antes de capítulo, ~0,8. Sem `aparar`, soma-se ao silêncio que a voz já deixa no fim do bloco.
- **ponto, abre, fecha:** a estrutura do vídeo modelado: que ponto do `estrutura.json` o bloco traz e que promessa ele abre ou paga (`docs/ESTRUTURA.md`). A narração e o compilar ignoram os três; o `conferir` cobra.
- Blocos de 15 a 35 s. O ritmo depende da voz: meça na primeira narração (caracteres ÷ segundos) e use para estimar a duração.

## Tempos

Todo campo `em`, `ate`, `de`, `t` e `troca` aceita:

| escrito | quer dizer |
|---|---|
| `12.5` | 12,5 s desde o começo do vídeo |
| `"cheque"` | o marcador `{cheque}` |
| `"km0b:jour-là"` | a palavra "jour-là" dita no bloco `km0b` (sem acento nem pontuação na comparação) |
| `"km0b:six#1"` | a 2ª vez que "six" aparece no bloco (`#0` é a 1ª) |
| `"km0"`, `"km0.inicio"`, `"km0.fim"` | começo ou fim do bloco (`"km0"` só quando não há marcador com esse nome) |
| `"inicio"`, `"fim"` | começo e fim do vídeo |
| qualquer um `+` ou `-` segundos | `"cheque+0.2"`, `"gancho:rouler-0.5"`, `"fim-0.3"` |

## Fundo (`fundo`)

Clipes ou fotos de `midia/`, um depois do outro, com fusão entre eles e zoom lento:

```json
{"midia": "route4-0.mp4", "em": "gancho:rouler-0.4", "desde": 6, "veu": 0.3}
```

- **em:** quando entra. Cada um vai até o `em` do seguinte (ou até o fim do vídeo + 0,5 s); `ate` muda isso.
- **desde:** segundo do clipe onde começa. Clipe mais curto que o trecho é desacelerado até a metade da velocidade.
- **veu:** escurece o clipe para o texto aparecer (0 a 0,85; 0,3 a 0,6 é o normal).
- **zoom:** `[de, até]` (padrão `[1.04, 1.12]`).
- Foto (`.jpg`, `.png`) também vale. A duração dos clipes é medida sozinha (`gerado/midia.json`).
- **repetir:** `true` numa mídia que já entrou antes no fundo, quando a volta é de propósito (retomar no fim a imagem do começo). Sem ele, o compilar avisa: a mesma imagem voltando no vídeo é o que o YouTube chama de repetitivo (10/12/2026). A mídia já usada em outro vídeo do canal sai com faixa vermelha na folha do `midia` e vira pendência do `conferir` (`docs/DIRETRIZES.md` §2).

## Peças (`fx`)

```json
{"tipo": "etiqueta", "em": "retraite+0.2", "ate": "deuxfacons-0.3", "texto": "Alain et Brigitte", "sub": "68 et 66 ans", "x": 70, "y": 250}
```

- **tipo:** uma das peças do kit (`motor/remotion/kit/LEIA-ME.md`). O resto são as propriedades dela.
- **Ordem:** a lista é a ordem de desenho (a última fica por cima).
- **Cores:** `"cor": "destaque"` usa a cor do tema do canal com esse nome (`destaque`, `vermelho`, `verde`, `cinza`, `branco`, `creme`, `base`); hex também vale.
- **Valor que troca no meio:** `{"troca": <tempo>, "antes": "…", "depois": "…"}` em qualquer propriedade (ex.: o subtítulo de uma etiqueta que muda no meio da fala).
- Itens de listas, barras e cartas têm o próprio `em` (entram um por um, na fala).
- **Print da fonte (14/12/2026):** `print` mostra a página de onde saiu a informação, com um marca-texto passando no trecho. Só de governo, ciência e jornalismo sério. `docs/PRINT.md`.
- **Animação (10/12/2026):** `cena`, `diagrama` e `mapa` contam como trecho animado. Com `canal.json` › `"animacao": {"cadaMinutos": 2}`, o compilar avisa cada trecho do conteúdo (até a tela final) de mais de 2 minutos sem nenhuma delas e mostra quanto do vídeo é animado. O roteiro troca com `"animacao": {"cadaMinutos": 3}` ou desliga com `"animacao": false`. Canal sem a chave: nada muda. Os desenhos dessas peças se revisam um a um, ampliados, com `node bin/motor.mjs <vídeo> desenhos` (`saida/desenhos-*.jpg`).

## Efeitos sonoros (`sons`)

```json
{"som": "carimbo", "em": ["zero+0.3", "facture+0.3"], "vol": 0.28}
```

- **som:** um arquivo de `motor/assets/sons/` sem o `.wav` (pop, whoosh, ping, carimbo, moedas, papel, boom, tick, ding1…5…).
- **em:** um tempo ou uma lista; **vol** (padrão 0,2); **dur** (s, padrão 3; os longos somem devagar).

## CTA do canal (etiqueta de inscrição, pedido do narrador e tela final)

O canal escolhe na criação (`canal.json` › `cta`; regra do dono de 28/11/2026: é sugestão, cada criador define a sua). Canal sem `cta` não muda nada. Desde 28/12/2026, a sugestão sai do que os concorrentes do nicho fazem, e a receita do canal (`referencias/receita.md`, `docs/RETENCAO.md`) diz em que minuto pedir e a que prender cada pedido. Sem concorrente para ler, o ponto de partida é este:

```json
"cta": {"etiqueta": ["inicio", "meio", "fim"], "pedido": ["meio"], "telaFinal": 12, "canto": "superior-direito", "encaixe": "youtube"}
```

- **etiqueta:** onde a etiqueta de inscrição e like aparece (peça `inscricao`, ~6 s, com os sons de whoosh, clique e pop). Lista vazia: nenhuma.
- **pedido:** onde o narrador pede a inscrição. O roteiro marca o bloco com `"cta": "meio"` (ou `"inicio"`, `"fim"`); a etiqueta daquela posição entra junto com a fala e fica enquanto ela dura (até 10 s). Se o canal pede e o roteiro não tem, o compilar avisa. As três são só o nome da posição: o `"inicio"` pode cair em 1:10 e o `"meio"` em 60%, conforme a receita. O compilar mostra o minuto de cada pedido.
- **telaFinal:** segundos de tela final (10 a 15; 0 = sem). O roteiro marca o bloco de fechamento com `"telaFinal": true`: a tela final (peça `telafinal`, a marca com 2 molduras de vídeo e o selo de inscrição) entra no começo dele, a legenda some e a etapa narrar estica o vídeo até completar os segundos pedidos. O YouTube só põe os elementos de tela final nos últimos 5 a 20 s; o compilar avisa acima de 20 s.
- **canto:** `superior-direito` (padrão), `superior-esquerdo`, `inferior-direito` ou `inferior-esquerdo` (os de baixo ficam acima da legenda).
- **encaixe** (28/12/2026): `"youtube"` põe as molduras e o selo da tela final na medida e no lugar em que o editor do YouTube deixa pôr os elementos: vídeo de no mínimo 32,3% da largura, entre 13,1% e 84,8% da altura, e o botão de inscrição de 296 px em cima do selo. Canal novo já nasce com ele; sem ele, a tela final é a de antes. Ao ligar num canal que já publica, acerte os elementos no Studio uma vez e, dali em diante, use "Importar do vídeo" a partir desse.
- **textos** (opcional): `{"inscrever": "…", "inscrito": "…"}`. Sem isso, os rótulos do YouTube na língua do canal (Abonnieren, S'abonner, Iscriviti, Suscribirse, Inscrever-se, Subscribe).
- **sons** (opcional): `false` tira os efeitos da etiqueta.
- **Posições automáticas:** sem pedido do narrador naquela posição, a etiqueta do início entra no primeiro bloco depois dos 25 s (o gancho fica limpo), a do meio no bloco mais perto da metade e a do fim no último bloco antes da tela final, sempre longe uma da outra.

No roteiro:

```json
{"id": "pedido", "cta": "meio", "texto": "Bevor wir weitermachen: Wenn Ihnen solche Hintergründe gefallen, abonnieren Sie den Kanal und geben Sie dem Video ein Like."},
…
{"id": "fechamento", "telaFinal": true, "texto": "Das war es für heute. Schauen Sie sich eines dieser Videos an, und abonnieren Sie den Kanal, damit Sie nichts verpassen."}
```

- **O texto muda a cada vídeo (10/12/2026).** O pedido e o fechamento são escritos de novo em cada roteiro, no tom do canal e ligados ao assunto do vídeo, sem slogan: o `conferir` aponta o trecho de 6 palavras igual a um dos 10 últimos vídeos do canal (`docs/DIRETRIZES.md` §2). O slogan da marca fica na tela final, não na fala. Vale também para o aviso ("isto não é conselho") e o convite para comentar.
- `"cta": false` no cabeçalho desliga tudo neste vídeo; `"cta": {…}` troca só o que disser (ex.: `{"etiqueta": ["meio"]}`).
- `"cta": {"quando": {"inicio": "b3:Lufthansa"}}` fixa o instante de uma etiqueta (qualquer tempo da tabela acima).
- **Vídeo em sequência** (07/12/2026): `"cta": {"proximo": {"pergunta": "Warum ignorierte die Crew den ersten Alarm?", "capa": "proximo.jpg"}}`. A pergunta que este vídeo deixa aparece na tela final no lugar do slogan, depois de "Próximo vídeo:" na língua do canal (até 90 caracteres); a capa do próximo (em `midia/`, opcional) enche a moldura da esquerda, com a etiqueta "Próximo vídeo". O fechamento do narrador anuncia o mesmo. No Studio, o elemento "vídeo específico" vai por cima dessa moldura quando o próximo sair.
- No YouTube Studio, os elementos de tela final (vídeo, vídeo, inscrição) vão por cima das molduras e do selo. Depois do primeiro vídeo, dá para importar a tela final de um vídeo para o outro.
- A marca mostra as duas peças antes do primeiro vídeo: `node motor.mjs marca etiqueta telafinal cta` (o `cta.mp4` é a animação).
