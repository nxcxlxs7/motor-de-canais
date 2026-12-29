# O que mudou

Cada versão diz o que muda para quem tem canal. Depois do `git pull` no motor, em cada canal: `node motor.mjs atualizar` (o ensaio) e `node motor.mjs atualizar --aplicar`.

**Canal criado antes da 0.2.0:** o atalho dele ainda não conhece o `atualizar`. Na primeira vez, rode da pasta do motor: `node bin/atualizar.mjs <pasta do canal>` e depois com `--aplicar`.

## 0.2.37 (29/12/2026)

Com o que a thumb é feita: o motor pergunta antes.

**Para o dono do canal**
- **O motor pergunta se você já tem com o que fazer a thumb** (ChatGPT, Canva, um designer), ao criar o canal e, nos canais que já existem, antes da próxima capa. Se não tem, mostra as opções pagas e as gratuitas, e você escolhe. A resposta fica anotada no `CLAUDE.md` do canal, e a proposta de cada vídeo diz com o que a capa vai ser feita.
- **As opções, com preço e cuidado de cada uma,** estão em `docs/CAPA.md`, lidas em 29/12/2026. Preço muda: a página é aberta de novo antes de dizer um número.
- **Thumb feita com IA não pede o selo de IA,** pela página do YouTube, desde que não engane (`docs/DIRETRIZES.md` §3). O selo do vídeo continua seguindo o que está dentro dele.
- **Como pegar:** `git pull` no motor e, em cada canal, `node motor.mjs atualizar --aplicar`; junte à mão, na regra Capa do `CLAUDE.md` do canal, o "Feita com". Vídeo pronto não muda.

**Para quem mexe no motor**
- Só texto: `docs/CAPA.md`, `docs/DIRETRIZES.md`, a `criar-canal`, o passo 13 da `produzir` e o `CLAUDE.md` do molde. Nenhum código confere se a pergunta foi feita.

## 0.2.36 (28/12/2026)

O que faz clicar: as regras de título e de capa de dois estudos do dono (1.590 vídeos de 57 canais).

**Para o dono do canal**
- **Pauta nova, a troca de assunto.** Quando o título de um hit bom já foi feito no seu país, a frase fica e entra outro assunto, que também já tenha estourado. O título é nosso, vai marcado como aposta e sempre depois dos títulos traduzidos e livres.
- **Todo título nosso responde a quatro perguntas** antes de chegar a você: que pergunta ele deixa, onde está a prova do assunto, qual é o detalhe de verdade e se a frase ainda rende este mês.
- **A frase da capa tem 2 ou 3 palavras e um gatilho:** mexe com quem nunca viu o vídeo, e o vídeo cumpre. As versões da capa testam frases diferentes, não só cores.
- **O motor avisa quando a frase da capa se repete no canal.** O comando `capa` guarda as frases em `capas.json`, na pasta do canal. Repetida, ela rende menos a cada vez.
- **O motor avisa quando os títulos ficam todos no mesmo molde:** metade dos 10 últimos com a mesma frase e só o assunto trocado. Aparece no `variedade` e no `conferir`, sem travar nada.
- `docs/TITULOS-E-CAPAS.md` tem os números, os cuidados e as frases que rendiam ou já tinham cansado em dezembro de 2026. As tabelas são de canais em inglês de bicho e ciência: em outro nicho, meça antes.
- **Como pegar:** `git pull` no motor e, em cada canal, `node motor.mjs atualizar --aplicar`; junte à mão no `CLAUDE.md` do canal o que mudou nas regras Título e Capa. Vídeo pronto não muda. A memória das capas começa vazia: as antigas não entram.

**Para quem mexe no motor**
- `lembrar` e `frase` em `motor/py/capa.py`; `mesmoMoldeDeTitulo` e os limites `titulo` e `tituloFracao` em `motor/lib/variedade.mjs`; `placar` devolve também `titulos`.
- Testes novos em `testes/capa.test.mjs` e `testes/unidade.test.mjs`.

## 0.2.35 (28/12/2026)

O acabamento da capa e da tela final.

**Para o dono do canal**
- **Capa com seta, faixa e selo.** No `capa.json`: `"seta": {"de": [300, 420], "ate": [660, 420]}` aponta o que o texto diz, `"faixa": "A CASA TEM 6 QUARTOS"` põe um texto curto numa caixa embaixo, `"selo": "FRANCE"` no alto à direita. Cor, tamanho e lugar mudam; o comando avisa quando tapam o texto ou a duração do vídeo. Eram desenhados à mão, por fora do motor. `docs/CAPA.md`.
- **Tela final na medida do YouTube.** Com `"encaixe": "youtube"` no `cta` do `canal.json`, as molduras têm o tamanho do vídeo que o Studio põe em cima (antes eram maiores, e a capa desenhada sobrava em volta) e o selo fica onde o botão de inscrição cabe. Canal novo já nasce assim. Num canal que já publica, ligue, acerte os elementos no Studio no primeiro vídeo e importe dele nos seguintes.
- **A peça `medidor` aceita outra moeda** (`prefixo` e `sufixo`); o "€" era fixo.
- **Como pegar:** o `git pull` no motor basta. Sem as chaves novas, nada muda.

**Para quem mexe no motor**
- `seta` e `placa` em `motor/py/capa.py`; `encaixe` na `TelaFinal` (`motor/remotion/kit/cta.tsx`), com as medidas do Studio no comentário.
- Teste novo: `testes/capa.test.mjs`.

## 0.2.34 (28/12/2026)

Os defeitos que os canais foram achando no caminho e que estragavam vídeo ou passavam calados.

**Para o dono do canal**
- **A legenda não come mais a aspa que abre, o "%" e o "€" soltos.** Aparecia `dolore"` sem a aspa do começo, e em francês e alemão "30" no lugar de "30 %". Vale para o que for narrado daqui em diante; num vídeo já narrado, rodar `narrar` de novo acerta sem gastar crédito.
- **Tela preta no meio do vídeo é avisada** no fim do render, com o minuto e o clipe. Só avisa: imagem escura pode ser de propósito.
- **O clipe baixado sai pronto para o render** (sem B-frames, começando em 0, com um quadro inteiro por segundo, até 1920 px), o que evita quadro preto no começo da cena e render que cai.
- **O crédito não vai mais para o arquivo errado.** Baixar uma mídia nova com um nome já usado não baixava nada e trocava o crédito do arquivo velho; agora a nova ganha o número livre seguinte, e o comando diz qual.
- **Dois vídeos feitos ao mesmo tempo se enxergam:** a folha de mídia marca o clipe que já está em outro vídeo em produção, e a `variedade` e o `conferir` comparam com os já narrados e ainda sem render (antes, só com os renderizados).
- **O compilar confere os desenhos e as fotos das animações** (`diagrama`, `cena`, `mapa`): arquivo que não existe trava antes do render, e sem crédito é avisado. Clipe trocado por outro com o mesmo nome é medido de novo.
- **A folha de quadros e o render copiam só a mídia que entra no vídeo**, e não a pasta inteira (que passa de 2 GB).
- **Quando a Wikimedia recusa a busca**, o motor espera e tenta de novo, e diz que foi recusa; antes, a folha dizia "0 candidatos".
- **Como pegar:** o `git pull` no motor basta. Vídeo pronto não muda.

**Para quem mexe no motor**
- `motor/lib/preto.mjs` (novo; olha a prévia em ~2 s), `memoriaComProducao` em `motor/lib/variedade.mjs`, `arquivosDaPeca` em `motor/lib/compilar.mjs`, `preparar` e `commons` em `motor/py/midia.py`. `publicoDoVideo(video, {texto})` leva só o citado; o Studio segue com a pasta toda.
- `node bin/motor.mjs <vídeo> rapido contato 62 75` agora compila e tira a folha (o `rapido` ignorava o resto).
- Testes novos: `legenda`, `midia` e `render` (sem rede e sem Chrome).

## 0.2.33 (28/12/2026)

Pedido do dono: levar para os outros canais, e para todo canal futuro, o estudo de retenção e de pedido de inscrição feito num canal em italiano, cada um pelo que a concorrência do nicho dele faz.

**Para o dono do canal**
- **Cada canal tem a sua receita de retenção e CTA**, em `referencias/receita.md`: o que vai na primeira frase, quando pedir a inscrição, o like e o comentário e a que prender cada pedido, como fechar. Sai do que os concorrentes do nicho fazem e dos números do próprio canal no Studio, e diz o que está provado e o que é hipótese. Nenhum número passa de um canal para outro. O método está em `docs/RETENCAO.md`.
- **`node motor.mjs receita ler <pasta>`** lê as falas salvas dos concorrentes e mostra a abertura, o minuto e a frase de cada pedido, o fecho e o comentário fixado. `node motor.mjs receita` mostra em que pé está a receita, os números do Studio lado a lado e em que altura os nossos vídeos pedem.
- **A curva do Studio fica guardada:** `resultados studio <vídeo> --curva "0:30=69 1:00=59 metade=40" --views … --inscritos … --likes … --comentarios …`.
- **Canal novo já nasce com isso.** A `criar-canal` lê os concorrentes antes de sugerir o CTA (era o mesmo para todos) e preenche a primeira receita, como hipótese. Com 5 vídeos de 7 dias ou mais no ar, o `estado` e o `resultados` lembram de refazê-la com a curva do canal.
- **O clipe contra a fala:** a `produzir` manda conferir o lugar, a espécie e o texto dentro do clipe antes de baixar.
- **O que não é medido:** se o pedido funcionou. A curva mostra quem saiu; os inscritos podem ter vindo do assunto.
- **Como pegar:** `node motor.mjs atualizar --aplicar` traz a `produzir`, o atalho e a receita em branco. No `CLAUDE.md` do canal, ponha à mão a regra "Retenção e CTA" e as duas linhas de comando, do `molde/CLAUDE.md`. O CTA do canal não muda sozinho, e vídeo pronto também não.

**Para quem mexe no motor**
- `motor/lib/receita.mjs` e `bin/receita.mjs` (novos): os pedidos por listas de palavras em oito línguas (português, inglês, espanhol, francês, alemão, italiano, coreano e japonês), o estado da receita, o lembrete e a curva. O `compilar` diz em que minuto o narrador pede.
- `referencias/receita.md` entra no molde como arquivo do dono: o `atualizar` cria se faltar e nunca sobrescreve.
- Teste novo: `testes/receita.test.mjs`, que cria um canal numa pasta temporária e confere que a regra, o passo e o lugar da receita nascem com ele.

## 0.2.32 (28/12/2026)

Pedido do dono: trilhas do motor melhores e menos irritantes.

**Para o dono do canal**
- **Músicas calmas.** `"musica": "calmas"` no `canal.json`: nove músicas de piano, piano elétrico com contrabaixo e violão, com poucas notas e sem batida. Cada vídeo toca três, em rodízio, sem as do vídeo anterior. Tocam sempre a 30 dB ou mais da voz e fora da faixa da fala. Dá para ficar só com algumas (`pecas`) e mudar quantas tocam (`porVideo`). `docs/CARA.md`.
- **Para ouvir:** `node bin/cara.mjs ouvir <pasta> calmas`, da pasta do motor.
- **O que não é medido:** se a música é bonita. O motor confere que nenhuma nota briga com o acorde e que todas saem no mesmo volume.
- Canal que já existe não muda; para usar, basta o `git pull` no motor e trocar a `musica`.

**Para quem mexe no motor**
- `motor/py/calma.py` (novo): os instrumentos, as nove peças, `compor` (uma peça) e `tocar` (as do vídeo). `lufs` aceita a curva de um corte. `abaixoDaVoz` vale para a música com `pecas`. A trilha de um vídeo de 20 min leva cerca de 1 minuto e usa 675 MB de memória.
- Teste novo: `testes/calmas.test.mjs`.

## 0.2.31 (27/12/2026)

Pedido do dono: conferir se a regra contra a repetição (0.2.7) funcionou. Medindo 75 vídeos de três canais, funcionou para frase, pedido e imagem entre vídeos; esta versão fecha o que ainda passava.

**Para o dono do canal**
- **O mesmo clipe com dois nomes agora é avisado.** O `compilar` só comparava o nome do arquivo; o mesmo clipe de banco (Pexels, Pixabay, Storyblocks, Envato) baixado duas vezes passava. Havia um caso em 5 de 13 vídeos.
- **O link do vídeo é o nosso, não o do modelo.** O motor pegava o primeiro link do `publicacao.md`, que costuma ser o do vídeo modelado. Por isso dois vídeos ficaram com o mesmo link e nunca eram comparados, e o registro de testes guardava a data do modelo. Agora vale a linha "**Programado para …:** <link>" (ou Publicado, No ar, Link). O que foi gravado errado se conserta sozinho no próximo `resultados`, render ou `variedade semear`.
- **Avisos novos, que não travam a narração:** a expressão curta que está em metade dos 10 últimos vídeos, a despedida que faz sempre os mesmos gestos (agradecer, mandar escolher, pedir comentário, marcar o próximo encontro), a abertura que começa sempre do mesmo jeito e o vídeo com 5 ou mais cenas marcadas com `"repetir": true`. O placar (`node motor.mjs variedade`) mostra os mesmos números do canal.
- **Vídeo no ar fora da memória:** o `conferir` e o `variedade` dizem quantos são. `node motor.mjs variedade semear` põe todos.
- **O que não é medido:** sinônimo e paráfrase, imagem parecida de outra fonte, e se a abertura repetida ajuda ou atrapalha a retenção.
- **Como pegar:** o código vale com o `git pull` no motor. `node motor.mjs atualizar --aplicar` troca a `produzir`; no `CLAUDE.md` do canal, ponha à mão a frase nova da regra "Variedade", do `molde/CLAUDE.md`. Vídeo pronto não muda.

**Para quem mexe no motor**
- `motor/lib/moldes.mjs` (novo): os gestos da despedida e o jeito da abertura, por listas de palavras em seis línguas. Chamar para a tela final e pedir a inscrição ficam de fora: são o CTA que o dono escolheu.
- `variedade.mjs`: `linkProprio`, `acertarLinks`, `acertarMemoria`; `midiaRepetidaNoVideo(fundo, creditos)`; `conferirVariedade` e `placar` recebem o `idioma`; `mesmoVideo` não junta dois roteiros de pastas diferentes. `resultados.mjs`: `acertarRegistro` e `foraDaMemoria`. O `estado` usa o mesmo link.

## 0.2.30 (27/12/2026)

Decisão do dono depois de um estudo de títulos: na versão do país, a peça do lugar já trocava no título, e nada mandava trocar na capa.

**Para o dono do canal**
- **A capa também troca a peça do país.** Quando o assunto é de um país, a marca, a loja, a placa, o dinheiro e o texto que só existem no país do modelo viram os do país do canal, como no título. Da capa do modelo fica a ideia (a composição, a expressão, a seta), nunca a imagem. A capa só mostra do caso o que a página que o prova diz. Assunto do mundo não muda.
- **Onde aparece:** a pauta diz a peça que sai e a que entra, a proposta mostra a capa já com a troca, e a entrega da capa diz o que trocou.
- **O que não é medido:** nenhum comando sabe o que a imagem mostra; a troca se confere olhando a folha da capa. E nos casos do estudo em que a versão do país rendeu, título e capa trocaram juntos: não dá para dizer quanto foi da capa.
- **Como pegar:** `node motor.mjs atualizar --aplicar` troca a `pautas`, a `produzir` e a `niche-bending` (se o canal não mexeu nelas). No `CLAUDE.md` do canal, ponha à mão a frase nova da regra "Capa", do `molde/CLAUDE.md`. Nada muda nas capas prontas.

**Para quem mexe no motor**
- Só texto: as três skills, o `molde/CLAUDE.md` e uma nota em `docs/CAPA.md`.

## 0.2.29 (27/12/2026)

Pedido do dono: ao criar um canal, perguntar primeiro se a pessoa já tem voz e trilha; e o canal poder usar uma música pronta, sempre baixa.

**Para quem cria um canal**
- **A `criar-canal` pergunta antes de sugerir voz e trilha.** Quem já tem só diz quais são e preenche a chave do serviço. Quem não tem diz se quer paga (e recebe as opções) ou grátis (as vozes da Microsoft e as músicas do motor). Antes, ela gerava amostra da voz grátis e das músicas do motor sem perguntar.
- **O canal pode tocar uma música pronta.** `"musica": {"arquivo": "trilha/calma.mp3", "credito": "…"}` no `canal.json`. Com uma lista de arquivos, cada vídeo toca 3 (`porVideo`), as menos usadas e sem as do vídeo anterior; o `trilha/uso.json` do canal guarda o rodízio. O motor emenda e repete a música até o fim do vídeo, e ela toca sempre a 30 dB ou mais da voz, fora da faixa da fala, mesmo que o número pedido seja menor. `docs/CARA.md`.
- **Aviso de trilha alta.** Canal sem `musicaAbaixoDaVoz`, ou com menos de 30, recebe um aviso na etapa `trilha`. O som dele não muda.
- Canal que já existe não muda; para usar, basta o `git pull` no motor.

**Para quem mexe no motor**
- `achar`, `rodizio` e `tocar_prontas` no `motor/py/musica.py`; `PRONTA_ABAIXO` lá e no `motor/lib/volume.mjs`; `arquivosDaMusica` no `motor/lib/cara.mjs`; o `novo-canal` copia o arquivo para `trilha/` do canal.

## 0.2.28 (23/12/2026)

Pedido do dono: usar o mesmo canal em dois computadores.

**Para o dono do canal**
- **O canal acha o motor em qualquer computador.** O `canal.json` guarda o caminho do motor no computador em que o canal nasceu. Se essa pasta não existir, o `node motor.mjs` usa agora a `motor-de-canais` ao lado da pasta do canal. Quando o caminho salvo existe, nada muda, e o `canal.json` não é reescrito a cada troca de computador.
- **Como pegar:** `node motor.mjs atualizar --aplicar` troca o `motor.mjs`, a `produzir` e o agente `peca-nova` (se o canal não mexeu neles). Se o atalho antigo não achar o motor, rode da pasta do motor: `node bin/atualizar.mjs <pasta do canal> --aplicar`.

**Para quem mexe no motor**
- Teste novo: `testes/atalho.test.mjs`.

## 0.2.27 (22/12/2026)

Pedido do dono depois de estudar um canal que cresceu mudando uma coisa por vez e lendo o resultado: o motor publicava e esquecia.

**Para o dono do canal**
- **O registro de testes.** Cada pauta diz o que muda em relação aos vídeos anteriores, uma peça só (assunto, estrutura do roteiro, duração, título ou capa), ou que não testa nada. Depois de publicado, `node motor.mjs resultados` lê as views do canal e mostra quanto cada vídeo fez contra os outros **na mesma idade** (2, 7 e 28 dias): rendeu, igual, fraco ou cedo para dizer. Rendeu é 2× a mediana dos vizinhos ou mais, e acima de 3 em cada 4 deles. A mudança que rendeu em 2 vídeos é proposta a você como regra.
- **No começo quase tudo é "cedo para dizer".** O YouTube só mostra as views de agora, então as de 2 e 7 dias só existem para o que for lido daqui em diante. A leitura sai sozinha quando a skill `pautas` roda e depois de publicar; para não depender disso, `node motor.mjs agendar --leitura --instalar` põe a leitura de todo dia no Agendador do Windows.
- **O que não é medido:** cliques na capa e minutos por visualização, que só o Studio mostra. Dá para anotar: `node motor.mjs resultados studio <vídeo> --cliques 5,8 --minutos 6:20`.
- **Como pegar:** `node motor.mjs atualizar --aplicar` troca a `pautas`, a `produzir` e o `motor.mjs` (se o canal não mexeu neles). No `CLAUDE.md` do canal, ponha à mão a regra "Um teste por vídeo" e os três comandos `resultados`. Na primeira vez, `node motor.mjs resultados` leva até uns 2 minutos, porque lê a data exata de cada vídeo. Nada muda nos vídeos prontos.

**Para quem mexe no motor**
- `motor/lib/resultados.mjs` (a regra, os limites e o `resultados.json` do canal), `bin/resultados.mjs` (o comando) e `docs/RESULTADOS.md`. O `render.mjs` e o `apagar-sobras` chamam o `registrarFeito`; o `conferir` cobra o formato do `teste` do `pauta.json` (sem o campo, só sai em "não medido").
- `garimpo.py datas <id>…`: a data exata de cada vídeo, dez por consulta. `agendar.mjs --leitura`: a tarefa diária, separada da do garimpo.
- Teste novo: `testes/resultados.test.mjs`.

## 0.2.26 (21/12/2026)

Decisões do dono depois de um estudo de títulos (21/12/2026): a cópia que não pegou deixa de tirar a pauta, a conferência diz se a língua tem público, e o tema e o subtema ganham a definição certa.

**Para o dono do canal**
- **Só a cópia que pegou tira a pauta.** Até aqui, um clone com 15 views já tirava o país. No estudo, cópias pequenas não impediram a seguinte de estourar, na mesma língua, mais de uma vez. Agora a busca continua mostrando toda cópia, com o link, mas a cor sai das views e da idade dela: com 10 mil views ou mais, 🔴 tomado; com menos e mais de 7 dias, ela não pegou, o país fica livre e a cópia vai na linha dele ("cópia que não pegou"); com menos e até 7 dias, ou sem a data, 🟡 a ver, e você decide. As views e a data vêm da página de cada cópia pequena (a busca não traz a data, e a busca na língua do país às vezes lê as views errado).
- **Livre com procura ou sem prova.** Língua sem concorrente pode ser língua sem público. Cada país livre diz agora se a língua tem um vídeo do tema com 10 mil views ou mais ("com procura") ou não ("sem prova"), e os com procura vêm primeiro; entre eles, a ordem segue o RPM dividido pela concorrência.
- **Tema e subtema corrigidos.** O tema é o assunto principal com o lugar ou a época quando o título diz ("a vida na Idade Média", "os aposentados na Alemanha"), não só o "onde/quando". O subtema é a ideia que o título promete, numa palavra (higiene, durabilidade, descoberta), mesmo quando ela não vem escrita.
- **Do mundo ou de um país.** Cada pauta diz qual é. O assunto que é igual em todo país vai traduzido; o de um país (a marca, a loja, o órgão, a lei, o lugar) troca a peça pela do país do canal, com a página que prova o caso. Sem ela, não há pauta.
- **O ano trocado não faz outro título:** "(2026)" que virou "(2027)" é cópia.
- **Como pegar:** `node motor.mjs atualizar --aplicar` troca a `pautas`, a `produzir`, a `niche-bending` e o agente `paises` (se o canal não mexeu neles). O `CLAUDE.md` do canal não é trocado: as regras "Título" e "País livre" de lá ainda falam da regra antiga; troque as duas pelas do `molde/CLAUDE.md`. O garimpo vale na hora, do motor. As pautas já conferidas não mudam de cor sozinhas: rode o `garimpo paises` de novo.

**Para quem mexe no motor**
- `motor/py/garimpo.py`: `PEGOU`, `CEDO_DIAS` e `PROCURA` (10 mil, 7 dias, 10 mil); `situacao_copia` e `idade_copia`; `ler_copias` (as views e a data das cópias citadas com menos de 10 mil views na busca, pela página do vídeo, uma vez só, gravadas no `idiomas.json` com o dia); o `ler_video` lê também as views e a data (`ficha`). O país ganha o estado `"a ver"` e os campos `procura`, `a_ver` e `nao_pegou`; o código de saída é 0 com algum país livre ou a ver. O `paises.json` do agente não muda.
- Testes: `testes/unidade.test.mjs` (a régua da cópia, a leitura das cópias pequenas e a procura).

## 0.2.25 (21/12/2026)

Três aprendizados de um vídeo de 16/12/2026 que ficaram numa cópia de trabalho e não tinham entrado no motor.

**Para o dono do canal**
- **O mapa avisa quando vai cortar.** A peça `mapa` cobre a tela inteira de 16:9 com a base: numa caixa mais alta que isso, o alto e o baixo ficam fora do vídeo; numa mais larga, as pontas dos lados. Num vídeo, o mapa do Atlântico perdeu as Bahamas assim. Agora o `bin/mapa.mjs` avisa e mostra a caixa que cabe (a menor de 16:9 com o mesmo centro); com `--ajustar`, já desenha nela e diz qual pôr no `caixa` da peça.
- **Artigo de revista que bloqueia vem do Europe PMC.** Duas revistas de biologia abrem uma verificação anti-robô (403), e a checagem de fatos ficava sem a cópia. Agora o `fontes`, quando o site recusa e o link tem o DOI, busca o mesmo artigo no Europe PMC (público, sem chave): o texto completo quando ele é de acesso aberto lá, senão a referência e o resumo. A cópia diz de onde veio o texto; a URL da fonte continua a da revista. Link sem o DOI: `node motor.mjs <vídeo> fontes --artigo <URL> <DOI, PMCID ou PMID>`.
- **Imagem de outra espécie leva etiqueta.** Regra nova na `produzir` (passo 7): foto ou clipe de outra espécie, outro modelo ou outro lugar numa fala que nomeia a coisa leva uma `etiqueta` dizendo o que aparece ("na foto, …"), conferida ao escolher a mídia, não só na revisão. Num vídeo, cinco fotos de outra espécie só apareceram nas folhas de quadros.
- **Como pegar:** `node motor.mjs atualizar --aplicar` troca a `produzir` e o `motor.mjs` (se o canal não mexeu neles). O resto vale na hora, do motor. Nada muda nos vídeos prontos.

**Para quem mexe no motor**
- `motor/lib/caixa-tela.mjs` (`caixaNaTela`), usada pelo `bin/mapa.mjs`. Teste: `testes/caixa-tela.test.mjs`.
- `motor/py/fontes.py`: `europe_pmc`, `texto_jats` (o XML do texto completo em texto corrido, sem as referências e os metadados), `doi_do_link` e a opção `--artigo`. Na lista `fatos/fontes.json`, a fonte vinda assim tem `tipo` `europepmc` ou `europepmc-resumo` e o campo `via`.

## 0.2.24 (21/12/2026)

**Para o dono do canal**
- **Os desenhos das animações passam por uma folha só deles antes do render.** Num vídeo sobre orcas, dois desenhos ruins passaram e só você viu, com o vídeo já programado: uma baleia que era uma bolha cinza, mais simples que as orcas da mesma cena, e uma mão do tamanho da orca, com a foca passando entre os dedos. Na folha de quadros o desenho sai pequeno e misturado ao resto. Agora `node motor.mjs <vídeo> desenhos` mostra cada desenho sozinho e grande, na ordem das cenas, e os da mesma cena lado a lado.
- **Regra nova na produção:** cada bicho é desenhado a partir de uma foto de referência dele, não de memória; mão e corpo humano só na escala certa e segurando de verdade (ou filmagem no lugar); os desenhos de uma cena com o mesmo acabamento; e o que não parece a coisa, ou não se entende sem a fala, é refeito antes do render.
- **O que não é medido:** se o desenho ficou bom é quem olha a folha que diz. O motor só põe cada um grande na tela.

**Para quem mexe no motor**
- `motor/lib/desenhos.mjs` (`listarDesenhos`, `htmlDaFolha`, `folhaDesenhos`) e a etapa `desenhos [<nome>…]` no `bin/motor.mjs`: lê o compilado (ou o roteiro, se ele for mais novo), junta as camadas do `diagrama` e os atores da `cena` com o que anda junto deles, deixa de fora o que tem crédito de outra fonte, recorta cada SVG no que ele desenha (`getBBox` no Chrome do Remotion) e grava `saida/desenhos-1.jpg`, `2`… (6 por folha, 1920 × 1080). Avisa o desenho sem crédito e o arquivo que falta. No teste, 77 desenhos em 13 folhas levaram 2 s.
- `motor/lib/print.mjs` exporta o `chrome()` e o `conectar()`.
- Molde: a skill `produzir` (passos 7 e 10), o `CLAUDE.md` (o comando e a regra da animação) e a ajuda do `motor.mjs`. Os canais pegam com `node motor.mjs atualizar --aplicar`; no `CLAUDE.md` de um canal que já existe, ponha o comando e a frase nova da regra "Animação no lugar do genérico" à mão.
- Teste novo: `testes/desenhos.test.mjs` (quem entra, a ordem, o filtro e a folha, sem Chrome) e `testes/desenhos.lento.mjs` (a folha de verdade, no `npm.cmd run test:quadros`).

## 0.2.23 (19/12/2026)

**Para o dono do canal**
- **O garimpo conta o país, não só a língua.** Até aqui, uma cópia em alemão tirava a Alemanha, a Áustria e a Suíça juntas, mesmo quando ela falava dos Estados Unidos. Agora cada país é conferido com o título dele ("…in Österreich"), e só está tomado quando alguém já fez a versão dele, ou uma que não fala de país nenhum (serve para todos). Cópia na mesma língua sobre outro país não tira: sai em 🟡, com o link e o país dela, e você decide.
- **A língua do original também entra.** Um hit americano pode virar a versão da Irlanda, do Reino Unido, da Austrália, do Canadá ou da Nova Zelândia, em inglês. O país do próprio hit sai. Se o hit não fala de país nenhum, a língua inteira dele sai: o original já serve para todos.
- **São 30 países em 17 línguas.** A conferência de todos leva mais tempo que antes (estimativa: de 30 a 40 minutos por hit, em segundo plano; no teste, 5 países levaram 4 minutos). Nas pautas de um canal nada fica mais lento: só o país dele é conferido.
- **Contagem em japonês corrigida:** uma palavra só, como "estacionamento", contava como duas, e vídeo fora do tema entrava na concorrência. Num teste com 5 hits, o número de canais do nicho no Japão caiu de 23 para 6 num deles e de 18 para 11 em outro.
- **O pedido de login do YouTube não passa mais despercebido:** no Windows, a mensagem "confirm you’re not a bot" às vezes se perdia por causa do apóstrofo, e a busca parecia só vazia. Agora o garimpo para e avisa (código 4).
- **O que não é medido:** de que país cada cópia fala é o agente quem diz, pelo título, pela descrição e, sem eles, pela fala; o link está no relatório. A concorrência é medida uma vez por língua: no YouTube, a mesma busca feita "da Irlanda" e "dos Estados Unidos" trouxe 11 dos 12 vídeos iguais.

**Para quem mexe no motor**
- `motor/garimpo/linguas.json`: cada país de "outros" ganhou `codigo` (`de-AT`, `en-IE`, `pt-PT`…). `--linguas` aceita esses códigos e `todos`; `fr` segue sendo só a França.
- `buscas.json`: `pais_do_hit` (obrigatório quando a língua do hit está na conferência) e `titulo` por país (`{"Alemanha": "…", "Áustria": "…"}`) ou um texto só, o mesmo em todos (uma busca). `paises.json` passou a ser por língua, e cada cópia diz o `pais`; o `estado` saiu, porque quem diz se o país está livre é o código.
- `garimpo.py`: `alvos_do_motor()`, `alvos_do_hit()`, `titulo_do_pais()`, `juntar()`, `conferir_paises()` por país, `sobre()` (o começo da descrição e as tags dos ≈, na mesma consulta da língua do áudio) e `quantas()` (os pares encadeados do japonês e do coreano).
- O agente `paises` e as skills `criar-canal`, `niche-bending` e `pautas` seguem a regra nova. Os canais pegam com `node motor.mjs atualizar`. No `CLAUDE.md` do canal que já existe, troque a regra "Idioma livre só com título inédito" pela do molde novo: o `atualizar` não escreve nele.
- Teste novo em `testes/unidade.test.mjs`: a versão da Áustria não tira a Alemanha, a cópia sem país tira todos, a sobre os Estados Unidos não tira ninguém, e o país escrito errado avisa.

## 0.2.22 (19/12/2026)

**Para o dono do canal**
- **Cada pauta diz por que o título funciona:** vem com o **tema** (o "onde" ou o "quando", que diz ao YouTube para quem mostrar o vídeo), o **subtema** (o assunto dentro do tema) e a **fórmula** (a ordem das peças da frase), cada um com o link do hit que o provou.
- **Tipo novo de pauta, o transplante:** o assunto de um hit de outro nicho, posto no tema do seu canal, com uma fórmula que já estourou no seu nicho. O título é nosso, como na pauta de sequência. São no máximo 2 por rodada, marcadas como aposta, e só com uma fonte que mostre que o fato é verdade no tema do canal.
- **Versão do país:** o título traduzido pode trocar o lugar ou a personagem pelo do país do canal, quando o mesmo caso existe lá e há uma página que o conte.
- **O que não muda:** a regra segue sendo o título do gringo, só traduzido, e título inédito. Quem escolhe a pauta é você.
- **No `CLAUDE.md` do canal que já existe:** o `atualizar` não escreve nele. Troque a regra "Título" pela do molde novo, que tem as duas exceções (sequência e transplante).
- **O que não é medido:** quem separa tema, subtema e fórmula é a sessão, lendo o título; nenhum código confere essa parte. A divisão vem de um curso de títulos, e o efeito nas views dos nossos canais ainda não foi medido: compare as pautas de transplante com as traduzidas depois de algumas publicadas.

**Para quem mexe no motor**
- Só texto: as skills `pautas` (seção "Tema, subtema e fórmula", passo 5 e a saída), `niche-bending` (leitura do formato e modelo do relatório) e `produzir` (a proposta), e a regra do título no `molde/CLAUDE.md`. Nada de código.
- O garimpo de um canal costuma buscar só o nicho dele, então o hit de outro nicho vem do `garimpo checar` com buscas em inglês (uns 50 s cada, sem gravar nada no canal).

## 0.2.21 (17/12/2026)

**Para o dono do canal**
- **O garimpo confere 17 idiomas, não 6.** Entraram norueguês, sueco, dinamarquês, holandês, finlandês, japonês, coreano, grego, polonês, tcheco e romeno, além dos que já estavam (alemão, francês, italiano, espanhol, inglês e português). Cada idioma tem o RPM do país principal e dos outros que leem o mesmo título (título livre em inglês vale para Estados Unidos, Reino Unido, Irlanda, Austrália, Canadá e Nova Zelândia; em alemão, para Alemanha, Suíça e Áustria). O RPM é o típico de cada país, média de todos os nichos, de um levantamento público de dezembro de 2026 (a fonte está em `motor/garimpo/linguas.json`): serve para comparar países, não para prever ganho.
- **A ordem nova:** título livre primeiro; entre os livres, a nota, que é o RPM dividido pela concorrência, os canais do mesmo nicho no país (com vídeo do tema de mil views ou mais). Sem canal, o RPM inteiro; com 3, a metade; com 6, um terço. A tabela mostra os canais do nicho, o RPM e a nota. Antes, a ordem era fixa e a concorrência só empurrava o país 1 ou 3 posições.
- **Menos buscas ao YouTube:** o `paises` busca primeiro só o título traduzido em cada idioma; as 3 buscas do tema (a concorrência) ficam para os idiomas em que o título está livre. Ele grava a cada idioma: se o YouTube pedir para confirmar que não é robô, para (código 4) e, rodado de novo depois, continua de onde parou.
- **O que não é medido:** o tamanho do público de cada país (Noruega e Dinamarca têm pouca concorrência e também pouca gente para assistir) e o RPM do nicho.
- **Japonês:** o garimpo confere, mas o motor ainda não faz o vídeo: a legenda corta por espaço, e o japonês não tem. Coreano e grego precisam de fontes com essas letras na marca.

**Para quem mexe no motor**
- `motor/py/garimpo.py`: `palavras()` lê qualquer alfabeto (japonês e coreano viram pares de letras; ø, æ e ł viram o, ae e l), `ESCRITA` (japonês, coreano e grego pela escrita), palavras vazias das línguas novas, `lingua_base()` (o "nb" do áudio norueguês), `nota_final()`, `YouTubeRecusou` (em `yt()`), `medir_lingua()` e `medir_paises()` em duas etapas. `motor/garimpo/linguas.json` ganhou `rpm` e `outros`.
- O agente `paises` (no motor e no molde) e as skills `criar-canal` e `niche-bending` seguem o fluxo novo. Os canais pegam com `node motor.mjs atualizar`.
- Testes novos em `testes/unidade.test.mjs`: as línguas de outros alfabetos, a nota, a recusa do YouTube e as duas etapas do `paises` (com a recusa no meio).

## 0.2.20 (17/12/2026)

**Para o dono do canal**
- **A música sai da faixa de frequência da voz.** No vídeo de um canal que viralizou (33 mil views), 16 de 34 comentários reclamaram da música ("insupportable", "on n'arrive pas à suivre le sujet"). A distância em volume (LUFS) entre a voz e a trilha era a mesma dos vídeos de antes (15 a 16 dB), que não tiveram nenhuma reclamação. O que mudou, desde a 0.2.14, foi a música: a antiga tinha 90% da energia no grave, abaixo de 250 Hz, e a nova do canal (violão) tem 66 a 71% entre 250 Hz e 4 kHz, onde está a fala. Ela cobria o narrador. Em outro canal, a música nova ficou com 48 a 53% nessa faixa; no terceiro, ficou no grave.
- **Agora, com `"musicaForaDaVoz": true` no `canal.json`:** a etapa `trilha` corta a faixa da fala da música até ela ter no máximo 15% da energia ali, e mostra o antes e o depois (no teste: violão de 62% para 12%, com 12 dB de corte; a música de outro canal, de 42% para 10%, com 9 dB). O grave fica. Com os 30 dB da 0.2.18, a música passa a ficar a uns 33 a 35 dB da voz.
- **Canal novo** já nasce com a chave. Canal que já existe: ponha `"musicaForaDaVoz": true` no `canal.json`. Vídeo que já tem `trilha.wav`: rode `node motor.mjs <vídeo> trilha` de novo antes do render.
- **Sem a chave, nada muda.** Vídeo publicado não muda (o YouTube não troca o áudio).

**Para quem mexe no motor**
- `motor/py/trilha.py`: `FAIXA_VOZ`, `espectro`, `fatia_da_voz`, `curva_fora_da_voz` e `tirar_da_voz` (ffmpeg `firequalizer`, fase linear). Teste em `testes/volume.test.mjs`.
- Toda música nova se ouve embaixo de uma narração, não sozinha (`docs/CARA.md`).

## 0.2.19 (17/12/2026)

**Para o dono do canal**
- **Peça nova `mes`: a folha do calendário de parede.** O mês em grade, com o nome do mês e os dias da semana no idioma do canal, notas escritas à mão letra a letra, risco de caneta, dia circulado, faixa de marca-texto sobre dias seguidos e um carimbo. Nasceu num vídeo de um canal em francês (a vida de um casal de aposentados contada pela folha do calendário da cozinha). Exemplo em `motor/remotion/kit/LEIA-ME.md`.
- **A `cena` ganhou o bicho em pé e a ondulação.** `rot` gira o desenho, `onda` faz o corpo ondular de ponta a ponta (enguia, cobra-d'água, alga, fita) ou só uma parte, e `sobre` põe uma peça presa ao ator (a nadadeira que ondula sozinha). Nasceu num vídeo sobre um peixe comprido de um canal em italiano.
- **As duas já estavam nesta máquina desde 14/12** (os vídeos desses canais já saíram com elas), mas fora do GitHub. Agora estão no motor.
- **Nada muda nos vídeos de antes:** sem as propriedades novas, a `cena` faz o mesmo de sempre. Conferido: a mesma `cena` (dois peixes, mar, chão, rótulo), renderizada pela versão de antes e pela nova, deu quadros iguais pixel a pixel.

**Para quem mexe no motor**
- `motor/remotion/kit/pecas_calendario.tsx` (a peça `Mes`), registrada no `Video.tsx` e na lista `PECAS` do `motor/lib/compilar.mjs`; `pecas_cena.tsx` com `rot`, `onda` e `sobre`. Documentadas no `kit/LEIA-ME.md`.

## 0.2.18 (16/12/2026)

**Para o dono do canal**
- **A trilha baixa e no mesmo padrão em todos os canais.** Pedido do dono: "a trilha tem que ser um som suave de fundo que quase não aparece" e "deixa tudo em um padrão e deixa tudo baixo". Medidos os 27 vídeos prontos de três canais: todos com a mesma `volMusica` (0,045), mas a trilha saía a 15 dB abaixo da voz num canal, 19 em outro e 24 no terceiro, porque a voz e a música de cada canal têm volumes diferentes e o ajuste final (um loudnorm dinâmico) subia as pausas da fala.
- **Agora, com `"musicaAbaixoDaVoz": 30` no `canal.json`:** a etapa `trilha` mede a voz de cada vídeo e grava a música a 30 dB abaixo dela, e o render leva o filme inteiro a −14 LUFS com um ganho só e um limitador nos picos. A distância entre voz e trilha fica a mesma no vídeo todo, também nas pausas. No vídeo pronto, o limitador dos picos da voz deixa a trilha uns 2 dB mais perto (cerca de 28 dB).
- **Canal novo** já nasce com 30. Canal que já existe: ponha `"musicaAbaixoDaVoz": 30` no `canal.json`. Vídeo que já tem `trilha.wav`: rode `node motor.mjs <vídeo> trilha` de novo antes do render.
- **Sem a chave, nada muda.** O vídeo que já está no ar não muda: o YouTube não troca o áudio de um vídeo publicado.

**Para quem mexe no motor**
- `motor/lib/volume.mjs` (`abaixoDaVoz`, `medirLufs`, `filtroFinal`), a medida da voz no `motor/py/trilha.py` (`lufs_da_voz`, os blocos do `timeline.json`) e o filtro do final no `motor/lib/render.mjs`. Teste: `testes/volume.test.mjs`.

## 0.2.17 (15/12/2026)

**Para o dono do canal**
- **O vídeo entregue leva o título na língua do canal.** Pedido do dono: "se é em italiano salva em italiano". Um canal em italiano mandava `ancestrale-final.mp4` e `ictiotitano-completo.mp4`, com palavra em português no nome. Agora `node motor.mjs <vídeo> entregar` faz `saida/entrega/<título>.mp4` (ex.: `Diventi ciò che ti mangia nell'oceano preistorico più letale.mp4`), com o título do `pauta.json` sem os caracteres que o Windows recusa (`?`, `:`, `"`, `/`). É esse arquivo que vai para o PC de casa e para o YouTube. A regra nasceu num canal em alemão (08/12/2026) e agora vale para todos.
- **Não ocupa disco a mais:** é um link para o `saida/final.mp4`, refeito a cada `entregar` (render novo ou título trocado). No disco o render continua `final.mp4`. O `apagar-sobras` mantém a `saida/entrega/`.
- **Como pegar:** `node motor.mjs atualizar --aplicar` troca a `produzir` e o `motor.mjs` (se o canal não mexeu neles). O `CLAUDE.md` do canal nunca é sobrescrito: o `atualizar` lista a regra nova ("Nome do arquivo entregue"), para colar na seção "Regras do canal".
- **Nada muda no vídeo.**

**Para quem mexe no motor**
- `motor/lib/entrega.mjs` (`nomeDeEntrega`, `entregar`) e a etapa `entregar` do `bin/motor.mjs`, que roda antes de abrir o vídeo (como a `capa`: o roteiro pode já ter saído). Teste: `testes/entrega.test.mjs`.

## 0.2.16 (15/12/2026)

**Para o dono do canal**
- **A aba do navegador é fechada depois de ler.** Uma sessão abriu o vídeo modelado no navegador do app para ler os dados dele e deixou a aba aberta: a reprodução automática do YouTube passou a tocar outros vídeos sozinha, por horas. Regra nova no `CLAUDE.md` do canal ("Navegador"): toda aba aberta para ler algo é fechada assim que termina de ler. A skill `produzir` lembra no passo que lê a transcrição pelo navegador.
- **Como pegar:** `node motor.mjs atualizar --aplicar` troca a `produzir` (se o canal não mexeu nela). O `CLAUDE.md` do canal nunca é sobrescrito: o `atualizar` lista a regra nova, para colar na seção "Regras do canal".
- **Nada muda no vídeo.**

## 0.2.15 (14/12/2026)

**Para o dono do canal**
- **Fila do render.** Pedido do dono: "as vezes eu esqueço de avisar e os canais começam os renders juntos, que muitas vezes bugam o pc ou travam todos os renders e nada renderiza". Agora só um render roda por vez no PC, de qualquer canal. Quem chega com outro rodando espera e começa sozinho quando chegar a vez, na ordem de chegada. Enquanto espera, diz a posição e quem está renderizando (`fila do render: 2º na fila; renderizando agora: <canal>/<vídeo> (desde 14:10)`).
- **Render que cai não segura a fila.** Fechado à força, com erro ou com Ctrl+C: o próximo começa em até 10 s. Se o processo morreu sem que o Windows avisasse, em até 3 min.
- **`node motor.mjs estado`** mostra o vídeo que está renderizando ou na fila, e a fila inteira, de todos os canais.
- **O que fica gravado:** um arquivo de menos de 1 KB por render, em `~/.motor/fila-render/`, apagado no fim do render.
- **A folha de quadros (`contato`) não entra na fila:** leva 1 a 2 minutos e não pode esperar um render de uma hora.
- **Nada muda no vídeo**, nem no molde: não precisa de `atualizar`.

**Para quem mexe no motor**
- `motor/lib/fila.mjs` (`esperarVez`, `lerFila`), chamado no começo do `renderizar` (`motor/lib/render.mjs`). Script novo que renderize um vídeo inteiro passa pela mesma fila.
- Teste: `testes/fila.test.mjs`, com processos de mentira (fila vazia, espera, três chegando juntos, relógio atrasado, render morto).

## 0.2.14 (14/12/2026)

**Para o dono do canal**
- **Cada canal com a cara dele.** Pedido do dono: "para que os canais do motor não fiquem todos com a mesma cara, estilo de edição super igual, branding tudo no mesmo padrão". Três canais feitos aqui tinham de 94% a 100% da edição igual. Agora cada um escolhe (`docs/CARA.md`):
  - **a música**, entre 8 (violão, ambiente, sintetizador, cordas, marimba, piano elétrico, guitarra e a de sempre), todas feitas na própria máquina, sem direitos de terceiros;
  - **a edição**: legenda, caixas, transição, cor dos clipes, câmera, etiqueta de inscrição e tela final, cada uma com 3 a 6 versões;
  - **o molde da marca**: 5 selos, 5 banners e fundo escuro, claro ou na cor viva.
- **Marca parecida não passa.** Na criação, o motor compara a marca nova com a dos canais que já estão na máquina e recusa a parecida. `node motor.mjs cara` mostra o placar do seu canal.
- **Nada muda sozinho.** Canal sem essas escolhas sai como antes: a mesma música, byte a byte, e os mesmos quadros (conferido nos 3 casos de teste). Trocar a cara de um canal que existe é decisão do dono, a partir de um vídeo novo. O vídeo que já está em andamento termina com a cara antiga (`docs/CARA.md` diz como).
- **Print da fonte com marca-texto.** Pedido do dono: "mostra o print da informação passando por um marca-texto, fica bem legal e mostra que a gente tirou a informação de uma fonte". O motor fotografa a página real, recorta o título e o parágrafo, e o marca-texto passa no trecho no ritmo da fala, com o nome do site na tela (`docs/PRINT.md`).
  - **Só site confiável:** governo, justiça, universidade, organismos, ciência e jornalismo sério. Blog, wiki, rede social e loja são recusados. O trecho tem de estar na página, palavra por palavra.
  - **Opcional:** cada vídeo decide se usa e quantas vezes (até 1 a cada 2 minutos); cada canal tem o jeito (folha, tela cheia ou recorte) e a cor dele.
  - **O que fica gravado:** até duas imagens e um arquivo de dados por print, em `midia/` do vídeo, de 10 a 160 KB cada. Saem no `apagar-sobras`, com o resto do vídeo.
  - **Alguns sites não deixam fotografar** (pedem verificação ou assinatura). O motor não dribla: use outra fonte, ou salve a página em PDF e use `--pdf`.
  - **Direitos:** é citação, com trecho curto e a fonte na tela. Isso reduz o risco, não zera (`docs/DIRETRIZES.md` §4).
- **3 estilos novos** de sobreposição: `revista`, `prancheta` e `caloroso`. E `"estilo": {"fontes": "canal"}` usa as fontes do canal no estilo.
- **Ainda não:** o vídeo de mapa segue com a edição de sempre e sem o print.

**No molde (o que o `atualizar` traz)**
- Atalho `motor.mjs`: `cara`, `<vídeo> print` e `print fonte <link>`.
- Skill `produzir`: o print da fonte, depois da checagem de fatos.
- `CLAUDE.md` do canal: as regras "Cara do canal" e "Print da fonte" e os comandos (o `atualizar` lista o que falta; o arquivo do canal não é sobrescrito).

**Para quem mexe no motor**
- **Dependência nova no Python:** `pypdfium2` (desenha a página do PDF). Rode `node bin/instalar.mjs` de novo.
- `motor/lib/cara.mjs`, `motor/lib/caras.json`, `bin/cara.mjs`, `motor/py/musica.py`, `motor/assets/musicas.json`, `motor/remotion/kit/edicao.ts`, `edicoes.json` e `marcas.json`. Peça nova com caixa usa `emCaixa` e `tintas`, não cor fixa.
- `bin/print.mjs`, `motor/lib/print.mjs`, `motor/lib/fontes-confiaveis.json`, `motor/py/print_pdf.py` e `motor/remotion/kit/pecas_print.tsx`.
- Testes: `testes/cara.test.mjs` e `testes/print.test.mjs`, sem rede; a captura de página, com o Chrome, em `testes/print.lento.mjs` (`npm run test:quadros`).

## 0.2.13 (14/12/2026)

**Para o dono do canal**
- **A estrutura do vídeo modelado vem para o nosso.** Pedido do dono, sobre um canal com a retenção fraca: "pegar a estrutura de roteiro que o canal/vídeo que ele está modelando fez e trazer para o nosso, focar nos pontos chaves, o que ele usou para prender o público". Cada vídeo ganha um mapa do modelo (`estrutura.json`): o gancho, as promessas, as viradas e as chamadas do meio, com o segundo de cada um e o motivo de a pessoa ficar. O roteiro segue esse mapa com texto, contas e casos nossos, nunca com as frases do modelo. O formato está em `docs/ESTRUTURA.md`.
- **A conferência cobra antes da voz.** O `conferir` não libera a narração se falta um ponto do modelo sem motivo escrito, se a ordem mudou sem motivo, se nenhuma promessa abre nos primeiros 90 segundos, se uma promessa fica sem resposta ou se um trecho longo passa sem nada novo.
- **O jeito de falar, ao lado do modelo:** números por minuto, "você" por minuto, ressalvas e fontes ditas em voz alta. Isso só avisa. É uma contagem de palavras em seis línguas (português, inglês, espanhol, francês, alemão e italiano); nas outras sai como "não medido".
- **O que mostrou em vídeos reais:** em nove vídeos de um canal em francês comparados com os modelos, o nosso falava com quem assiste 1,9 vez por minuto, contra 4,9, e tinha 3 ressalvas por vídeo, contra 0,6. Num deles, o modelo chamava para o próximo motivo duas vezes no meio e o nosso, nenhuma.
- **Vídeo em andamento:** o que já passou no `conferir` ou já foi narrado segue sem a regra. O que está no roteiro ou no ensaio precisa do mapa: `node motor.mjs <vídeo> modelo`, o `estrutura.json` e `"ponto"` em cada bloco.
- **Ainda não:** ler a curva de retenção do YouTube Studio. O render já grava na memória do canal (`variedade.json` › `blocos`) o ponto e o segundo de cada bloco, para comparar depois.

**No molde (o que o `atualizar` traz)**
- Atalho `motor.mjs`: `<vídeo> modelo` (a fala do modelo e os trechos que o público mais repetiu, quando o YouTube mostra o gráfico) e `<vídeo> estrutura` (a tabela modelo × nosso).
- Skill `produzir`: o estudo do modelo, a pesquisa, a proposta e o roteiro seguem o mapa.
- `CLAUDE.md` do canal: a regra "Estrutura do modelo" e os dois comandos (o `atualizar` lista o que falta; o arquivo do canal não é sobrescrito).

**Para quem mexe no motor**
- `motor/lib/estrutura.mjs` (a regra), `motor/lib/fala.mjs` (as listas de palavras), `bin/estrutura.mjs` e `garimpo.py modelo`. Testes em `testes/estrutura.test.mjs`, sem rede.
- A skill `criar-canal` lê os 2 ou 3 maiores estouros do canal modelado e deixa a fórmula dele em `referencias/estrutura.md`.

## 0.2.12 (10/12/2026)

**Para o dono do canal**
- **Vídeo de mapa no motor** (etapa 1 do plano do canal de mapa, aprovado pelo dono: "Aprovo, pode começar"). Um `roteiro.json` com `"tipo": "mapa"` vira imagem de satélite viva, com a câmera indo de um lugar a outro no ritmo da narração e efeitos presos ao mapa: contornos, etiquetas, setas, rotas, números, cartões e capítulos. Ele usa a mesma narração, trilha, folha de quadros e render em partes dos outros vídeos, com duas etapas a mais: `geo` (acha os lugares e busca os contornos) e `mapas` (monta só as imagens de satélite que a câmera vai mostrar). O formato está em `docs/MAPA.md`. Veio do motor de mapa de um canal de geografia, sem o que era só de lá: o nome do canal, o Brasil fixo nas buscas (agora `"mapa": {"pais": …}`), as animações de cada episódio e a tabela periódica.
- **Disco:**
  - o cache dos pedaços de mapa fica em `~/.motor/cache/mapa` e serve para todos os vídeos. Ele cresce com a área coberta, não com o número de vídeos, e tem limite de 8 GB: passando disso, saem os pedaços usados há mais tempo. O `limpar` mostra o tamanho;
  - as imagens montadas de um vídeo ficam em `gerado/mapas/` e saem no `apagar-sobras`. Medido no vídeo de prova (11:30): 38 imagens, 34 MB, montadas em 11 minutos.
- **Crédito obrigatório na descrição** (a linha pronta está em `docs/MAPA.md`): satélite Sentinel-2 cloudless **2016** (EOX, CC BY 4.0; os anos seguintes não permitem uso comercial), OpenStreetMap, Terrain Tiles, IBGE e Natural Earth.
- **Prova:** um longo já publicado (11:30) refeito pelo motor com a mesma entrada. Os lugares, os contornos e o compilado saíram iguais aos do motor antigo, fora o caminho dos sons. Dos 12 quadros comparados com o vídeo publicado, 11 ficaram iguais (35 a 39 dB de PSNR, só o ruído da compressão). O outro era uma animação de corte feita em código só para aquele episódio, que ficou de fora.
- **Ainda não:** o vídeo em pé (etapa 2), as animações de corte como peças do kit (etapa 3) e a capa de satélite (por enquanto, a capa sai pelo `capa.py`). Roteiro que pede uma animação que o motor não tem recebe um aviso do compilar, com o trecho, e ali aparece só o mapa.

**Para quem mexe no motor**
- `motor/py/mapa_geo.py`, `mapa_sat.py` e `mapa_imagens.py`; `motor/lib/mapa.mjs` (o `compilar.ts` empacotado pelo esbuild na memória); `motor/remotion/mapa/` (composições `Mapa` e `SomMapa`, com `{compilado, geo, mapas}` por inputProps); `gerado/mapas` entra na pasta pública do vídeo. O registro das animações de tela cheia (`mapa/animacoes.ts`) começa vazio.
- Python: `mapbox-vector-tile` e `shapely` no `requirements.txt` (rode `node bin/instalar.mjs` de novo ou `pip install -r requirements.txt` no `.venv`). O GitHub instala o `requirements.txt` antes do `npm test`.
- Teste novo, sem rede: `testes/mapa.test.mjs` (geo de coordenadas fixas, compilar contra `testes/esperado/mapa.json`, o plano das imagens com imagens prontas e a poda do cache). A montagem das imagens a partir dos tiles precisa de rede e não está no `npm test`: foi conferida na prova.

## 0.2.11 (10/12/2026)

**Para o dono do canal**
- **Canal novo é de até 30 dias, não 45.** O dono pediu canais de "1 mês" e cobrou: "mas eu pedi por 30 dias". O `garimpo novos` usava 45 de folga, porque a lista do YouTube só diz "1 month ago" para qualquer vídeo de 30 a 59 dias. Agora o padrão é 30 e, quando a data fica em dúvida, o garimpo lê a data exata do vídeo mais antigo do canal (uma consulta a mais por canal na dúvida). Rodada de verdade com duas buscas do nicho de aposentados: 8 canais com a regra antiga, 6 com a nova; dos 3 canais com a data em dúvida, 2 tinham mais de 30 dias.
- A vigia (canais novos dos hits do `rodar`) usa os mesmos 30 dias.
- Se o YouTube não responder, fica a data aproximada, e o relatório escreve "(data aproximada)" ao lado da idade.

**No molde (o que o `atualizar` traz)**
- As skills `pautas` e `niche-bending` dizem 30 dias.

## 0.2.10 (10/12/2026)

**Para o dono do canal**
- **Animação no lugar do genérico.** Pedido do dono: "quando estiver escasso de imagens/vídeo, substitui pelas suas animações; senti falta de animações nos vídeos do oceano". Num vídeo de 22 minutos sobre tubarões, de 30 quadros (um a cada 45 s), 1 era animação e uns 10 eram mar ou costa genéricos, usados onde faltou imagem do assunto. Com a regra da variedade (a mesma imagem não volta em outro vídeo), vai faltar mídia cada vez mais.
- **Peça nova, a `cena`:** animação 2D em tela cheia. O ambiente é desenhado pela peça (mar com raios de luz e bolhas, abismo com neve marinha, céu com nuvens ou fundo liso, com chão opcional) e os desenhos do canal (`midia/`, SVG chapado virado para a direita) andam por caminhos em curva, com a cauda que ondula, o corpo que flutua, o rastro da rota e um rótulo que acompanha. A câmera muda de enquadramento ou segue um desenho. Serve a qualquer canal: o bicho nadando, a rota do tubarão, o carro na estrada (`"cauda": false`).
- **Regra no molde** (skill `produzir` e `CLAUDE.md` do canal): cena sem mídia do assunto, ou cuja fala explica o que a filmagem não mostra (rota, comportamento, tamanho, comparação), vira `cena`, `diagrama` ou `mapa`, não mar, céu ou cidade genéricos.
- **Aviso no `compilar`:** com `canal.json` › `"animacao": {"cadaMinutos": 2}`, cada trecho do conteúdo de mais de 2 minutos sem animação vira aviso, e o resumo diz quanto do vídeo é animado. O roteiro troca com `"animacao": {...}` ou desliga com `"animacao": false`. Canal sem a chave: nada muda.

**No molde (o que o `atualizar` traz)**
- A skill `produzir` com a regra. O `CLAUDE.md` do canal não é trocado: a regra "Animação no lugar do genérico" vai à mão (o modelo está em `molde/CLAUDE.md`).

**Para quem mexe no motor**
- `node testes/ver-peca.mjs <fx.json> --midia <pasta>` leva desenhos para o piloto de teste (peças que leem `midia/`). Desenhos de teste em `testes/fixture/desenhos/`.

## 0.2.9 (10/12/2026)

**Para o dono do canal**
- **Os 50 mil views dependem do tempo.** Regra do dono: "se um canal postou um vídeo faz 5 dias e ele está com 50k, pode ser uma boa escolha; se o canal tem um mês de vida e somente 1 único vídeo postado há 3 semanas bateu 50k e o restante no máximo 100 views, não é bom para modelar, mas podemos ficar de olho". O `garimpo novos` agora dá a cada estouro o ritmo em views por dia: **rápido** (50 mil em até 10 dias), **lento** (50 mil+ devagar) ou **subindo** (menos de 50 mil, mas com até 7 dias e no ritmo). `--por-dia` muda o ritmo (padrão: 5 mil por dia).
- **Veredito novo, "de olho":** um estouro só que é lento, ou que não puxou os vídeos seguintes (2 ou mais depois dele com mediana abaixo de 2.500 views). Não se modela. O "cedo para dizer" fica para o estouro rápido.
- **Marca "acertou agora":** os estouros são os vídeos mais novos do canal e os de antes ficaram parados. O canal acabou de achar o formato; vem antes dos outros no mesmo veredito.
- **Vigia dos canais:** cada canal do motor tem a sua lista (`pautas/garimpo/vigia.json`) com os canais novos do nicho que tiveram um estouro só ("cedo para dizer", "de olho", "um estouro só"). Entram pelo `novos` e pelos hits do `rodar`. O `rodar` (o garimpo agendado da semana) relê cada um: com estouro novo, o canal sai da vigia e aparece no fim do relatório, em "Acertaram de novo"; depois de 8 semanas sem nada, sai. No máximo 30 canais. É código, não agente: não gasta crédito, só uma consulta ao YouTube por canal vigiado por semana. `node motor.mjs garimpo vigia` relê na hora; `--tirar @canal` tira um.
- As skills `pautas`, `niche-bending` e `criar-canal` usam o ritmo, o "de olho" e a vigia.

**No molde (o que o `atualizar` traz)**
- O atalho `motor.mjs` conhece o `garimpo vigia`, e as skills `pautas` e `niche-bending` estão atualizadas. O `CLAUDE.md` do canal não é trocado: na lista de comandos, a linha do garimpo ganha `vigia` (o modelo está em `molde/CLAUDE.md`).

## 0.2.8 (10/12/2026)

**Para o dono do canal**
- **O yt-dlp se atualiza sozinho.** Pedido do dono. O garimpo inteiro depende dele, e o YouTube muda de tempos em tempos: a versão velha para de funcionar até sair a nova (sai a cada 2 ou 3 semanas, e em horas quando quebra). O `instalar` só instala o que falta, então o motor ficava na versão do dia da instalação. Agora, uma vez por dia, antes da primeira consulta ao YouTube (`garimpo`, `variedade semear`, `auditar`, o garimpo agendado), o motor roda `pip install -U yt-dlp` no Python dele. A primeira consulta do dia demora uns 15 segundos a mais; as outras, nada. Sem internet, avisa e segue com a versão que tem. `MOTOR_SEM_ATUALIZAR=1` desliga.

Nada muda nos canais: vale depois do `git pull` no motor.

## 0.2.7 (10/12/2026)

**Para o dono do canal**
- **Variedade: o canal não pode parecer fábrica.** Pedido do dono, depois de ver canais perderem a monetização por "conteúdo genérico ou repetitivo" (num deles, 13 de 30 vídeos fechavam com a mesma frase). Medidas as legendas dos canais do motor, o corpo e as aberturas variavam, mas as frases fixas do narrador (o slogan do pedido de inscrição, o aviso "não é conselho", o convite para comentar) se repetiam em boa parte dos vídeos, e a mesma foto voltava no mesmo vídeo.
- **A memória do canal:** `variedade.json`, na pasta do canal, guarda de cada vídeo o texto narrado, o pedido e o fechamento, as peças e a mídia (fonte e página de origem). O render grava; o `apagar-sobras` grava se faltar e não apaga (é do canal, não do vídeo). O que já está no ar entra com `node motor.mjs variedade semear` (pelas legendas do YouTube e o `handle` do `canal.json`). **Não guarda as imagens nem os vídeos:** é um arquivo de texto, e de cada imagem fica só uma linha (nome do arquivo, site e link da página). Medido em 10/12/2026: de 11 a 12 KB por vídeo, quase tudo o texto narrado (um canal com 300 vídeos dá uns 3,5 MB). As imagens continuam saindo no `apagar-sobras`.
- **O `conferir` ganhou o item "variedade"** (para o modo automático antes da voz): frase de 6 palavras já dita em 3 vídeos, expressão que está em metade dos vídeos, pedido ou fechamento com trecho de um dos 10 últimos, abertura ou fecho parecidos com um dos 10 últimos, mídia já usada em 2 vídeos. Avisos (não param): frase em 2 vídeos, trecho de 12 palavras colado, trecho que volta 3 vezes no roteiro, a mesma sequência de peças de um dos 5 últimos, o terceiro vídeo recente do mesmo assunto. Ver um vídeo: `node motor.mjs <vídeo> variedade`. Termo do nicho que precisa repetir: `canal.json` › `"variedade": {"permitidas": ["…"]}`.
- **`node motor.mjs variedade`:** o placar do canal (frases que se repetem, parecença das aberturas e dos fechos, mídia em mais de um vídeo, assuntos). **`variedade auditar @canal`** faz o mesmo para qualquer canal, pelas legendas: serve para quem perdeu a monetização ver o que repete antes de pedir a revisão.
- **Mídia:** o `compilar` avisa a mesma imagem ou clipe em duas cenas do vídeo (`"repetir": true` no fundo, se a volta é de propósito), e a folha do `midia` marca com faixa vermelha o que já saiu em outro vídeo do canal.
- Regra nova no molde (`CLAUDE.md` do canal, skills `produzir` e `pautas`, `docs/DIRETRIZES.md` §2 e §8, `docs/ROTEIRO.md`): o pedido, o fechamento, o aviso e o convite para comentar são escritos de novo a cada vídeo, sem slogan na fala; a pauta do mesmo assunto não vai em sequência. O `CLAUDE.md` do canal não é sobrescrito: o `atualizar` lista a regra e os comandos para pôr à mão.

**Para quem mexe no motor**
- `garimpo canal --json` (a lista crua, para o `semear`). As legendas baixadas ficam em `cache/variedade/<canal>/`.

## 0.2.6 (10/12/2026)

**Para o dono do canal**
- **`garimpo novos`: canal novo para modelar.** Pedido do dono: achar canais gringos com pouco tempo de vida (~1 mês) que tiveram estouros recentes de 50 mil+ views, e avaliar o canal inteiro, porque um estouro só num canal que posta todo dia não dá para modelar. O comando pega os vídeos do último mês com 50 mil+ views nas buscas (as dadas ou as de `pautas/garimpo/config.json`), lê cada canal e dá a idade (pelo vídeo longo mais antigo), os vídeos por semana, os estouros, a língua do áudio e o veredito: **consistente**, **promissor**, **cedo para dizer** ou **um estouro só**. Canal grande (acima de `max_inscritos`) e redação que posta 150 vídeos no mês ficam de fora.
- **Público mais velho primeiro.** Pedido do dono: preferência por canais do público mais velho (fisga mais fácil, assiste até o fim, comenta), sem se limitar a eles. O `novos` marca "público mais velho" quando 25% dos títulos do canal falam de idade, aposentadoria ou netos, ou 10% dos comentários mais curtidos do maior estouro dizem a idade de quem comenta (inglês, português, espanhol, francês, alemão e italiano); esses vêm primeiro dentro de cada veredito. Relatório em `pautas/garimpo/relatorios/AAAA-MM-DD-novos.md`. Opções: `--dias 45`, `--min-views 50000`, `--por-busca 30`.
- **Agente `paises`: o título do hit em cada país.** Pedido do dono: um agente para a checagem do garimpo. Ele traduz o título como iria ao ar, escreve as buscas e decide se cada título parecido (≈) é o mesmo título; o `node motor.mjs garimpo paises <id> --linguas fr` busca no YouTube e confere as decisões por código (todo ≈ decidido, cópia só do idioma certo, decisões da rodada de buscas atual). Resultado em `pautas/garimpo/paises/<id>/paises.md`: livre ou tomado, concorrência e RPM, com o link de cada cópia e de cada ≈ descartado. A skill `pautas` confere o título das pautas com ele (passo 4), e a `niche-bending`, as dobras de um hit. Uma passada, um hit depois do outro: muitas buscas ao mesmo tempo fazem o YouTube pedir login.
- A skill `niche-bending` usa o `novos` quando não há canal citado, e a `pautas` também olha os estouros dos canais novos do nicho e prefere hits de 50 mil+ views.
- O `config.json` de exemplo do motor passa a pedir 50 mil views no `rodar` (era 20 mil). O `pautas/garimpo/config.json` de cada canal é do dono e não muda: para subir o piso, troque `min_views` nele.

**Para quem mexe no motor**
- A skill `criar-canal` acha a oportunidade pelo `novos`: até 3 canais com o veredito, os maiores estouros e os países onde dá para adaptar; a pessoa escolhe o canal e o país. Os países e a fila mínima saem do agente `paises` (também em `.claude/agents/` do motor; um teste garante que é igual ao do molde).

## 0.2.5 (09/12/2026)

**Para quem mexe no motor**
- **Colaboração:** o motor aceita mudanças por pull request (README, "Colaborar"). O GitHub roda o `npm test` e a varredura em cada pedido e em cada envio ao `main` (`.github/workflows/testes.yml`).
- **`node bin/varrer.mjs`:** antes de cada push, lê todos os objetos que vão subir (binários também) atrás das chaves de `~/.motor/chaves.env`, dos nomes dos canais ao lado do motor e de `~/.motor/nomes.txt` (um por linha, só na sua máquina), e de padrões de chave e de e-mail. Sai com erro se achar algo. `--tudo` varre a história inteira.

Nada muda nos canais.

## 0.2.4 (09/12/2026)

**Para o dono do canal**
- **Pixabay sem vídeo feito por IA:** o `midia folha --fonte pixabay` deixa de fora o que o Pixabay marca como feito por IA (num teste com baleias, 4 de 6 vídeos eram). Imagem realista de IA pede o selo de IA no YouTube. Com `--ia sim`, eles voltam, com "IA" na folha e `"ia": true` no `creditos.json`. A marcação do Pixabay falha às vezes: confira a cara do clipe mesmo assim.

## 0.2.3 (09/12/2026)

**Para o dono do canal**
- **Licenças da Wikimedia:** o `midia folha --fonte wikimedia` deixava passar o "CC BY-NC 4.0" (proíbe uso comercial) e o "CC BY-ND" (proíbe alterar a imagem; o vídeo recorta, anima e escreve por cima). Agora só entram CC0, domínio público, CC BY e CC BY-SA. Nenhuma foto baixada pelos canais até aqui tinha essas licenças.

## 0.2.2 (09/12/2026)

**Para o dono do canal**
- **`fechar` agora se chama `apagar-sobras`** (pedido do dono): `node motor.mjs <vídeo> apagar-sobras [publicado] [--apagar]`. Faz o mesmo de antes: do vídeo só ficam o render final e a thumb. O `fechar` continua funcionando, como apelido.
- O `estado` diz "sobras apagadas" no lugar de "fechado".

**No molde (o que o `atualizar` traz)**
- O atalho `motor.mjs` conhece o `apagar-sobras` (e o `fechar`), e a skill `produzir` usa o nome novo (passos 14 e 15).
- **O `CLAUDE.md` do canal não é trocado pelo `atualizar`:** troque à mão, na lista de comandos e na regra "Fechar o vídeo", `fechar` por `apagar-sobras` (o modelo novo está em `molde/CLAUDE.md`).

## 0.2.1 (09/12/2026)

**Para o dono do canal**
- **Concorrência por país no garimpo.** Regra: mirar onde o título ainda não foi feito e a concorrência é pequena; entre os livres, o RPM maior. O `garimpo idiomas` agora busca também o título traduzido inteiro, busca na língua de cada país (o título que o dono do vídeo traduziu aparece como o público de lá vê; as views vêm da busca em inglês), marca cada resultado (≈ título parecido, + do tema, · fora do tema, x não conta), confere a língua do áudio do que conta (dublagem e título traduzido de vídeo em inglês não contam) e dá a nota de concorrência do tema em cada país (baixa, média, alta; vídeo com menos de mil views não conta no número de vídeos). No fim, um ranking: título livre primeiro; entre os livres, a ordem do RPM, e a concorrência empurra o país para trás (média: 1 posição; alta: 3). `--saida` grava o ranking em JSON.
- **`buscas.json` do `idiomas`:** cada idioma pode levar o título traduzido: `"de": {"titulo": "…", "buscas": ["…"]}`. A forma antiga (`"de": ["…"]`) ainda vale, mas aí o título não é conferido nesse idioma. A janela padrão passou de mês para ano.
- **`garimpo checar`** ganhou `--lingua`, `--titulo` e `--titulo-original`: a mesma nota e as mesmas marcas para a pauta no idioma do canal.

**No molde (o que o `atualizar` traz)**
- Skill `pautas`: o passo 4 confere o título e a concorrência (`checar --lingua --titulo`); concorrência alta com título livre é 🟡; o ranking põe a concorrência baixa na frente.
- Skill `niche-bending`: a conferência das dobras usa a nota de concorrência.

## 0.2.0 (08/12/2026)

**Para o dono do canal**
- **Checagem de fatos antes da voz.** `node motor.mjs <vídeo> fontes` baixa uma cópia de cada página e PDF citados na `pesquisa.md`; o agente `checador-de-fatos` acha cada afirmação do roteiro nessas cópias; `node motor.mjs <vídeo> fatos` confere o trabalho dele (o trecho citado está na cópia, os números batem, todo número do roteiro foi checado). Precisa do `pypdf`: rode `node bin/instalar.mjs` no motor.
- **Modo automático, se você quiser** (`canal.json` › `autonomia`, em `docs/AUTONOMIA.md`). A proposta e a narração seguem sozinhas quando `node motor.mjs <vídeo> conferir` passa: pauta, proposta, duração, cópia do modelo, fatos, avisos e crédito. Sem `autonomia`, nada muda.
- **Teto de crédito de voz:** com `autonomia.tetoCaracteres`, a narração para antes de gastar mais que isso; `narrar sem-teto` passa, com o seu OK.
- **Comandos novos no canal:** `estado` (onde está cada vídeo e o que espera você), `consumo` (tokens do Claude Code gastos no canal), `agendar` (o garimpo da semana sozinho, no Agendador do Windows; só instala com `--instalar`), `atualizar`, `conferir`, `fontes` e `fatos`.
- **Peça nova do kit por um agente** (`peca-nova`), com conferência por código (TypeScript, testes e folha de quadros), quando a fala explica algo que o kit não mostra.
- **Marca:** `marca` mostra o contraste das cores antes de renderizar (texto sobre fundo e vermelho × verde para daltônicos); `marca contraste` só confere.
- **Estilo com a cor do canal** (`"paleta": "canal"`): o texto sobre a cor de destaque fica claro ou escuro pelo contraste (antes, branco sobre ciano claro ficava ilegível).
- **Canal novo** nasce com git local (só na sua máquina) e com os agentes em `.claude/agents/`.

**No molde (o que o `atualizar` traz)**
- `motor.mjs` (atalho): `estado`, `atualizar`, `consumo`, `agendar`, `conferir`, `fontes`, `fatos`, `marca contraste`.
- Skill `produzir`: o passo 8 é a checagem de fatos (a numeração dos seguintes subiu um); `pauta.json` no passo 1; `conferir` antes de narrar; o modo automático; a linha `**Programado para …:** <link>` no `publicacao.md`; o agente `peca-nova` no "mostrar o objeto".
- Skill `pautas`: usa o relatório do garimpo agendado, se tiver até 3 dias.
- Agentes novos: `checador-de-fatos` e `peca-nova`.
- `CLAUDE.md` do canal (o `atualizar` só lista; você decide o que entra): os comandos novos, a regra "Fatos conferidos antes da voz", a regra "Estado dos vídeos" e o texto novo de "Propor antes de narrar".
- `.gitignore`: as cópias das fontes (`videos/*/fatos/fontes/`) e o `agendado.log` ficam fora (o `atualizar` acrescenta as linhas que faltam no fim do `.gitignore` do canal).

**Por dentro**
- Testes: `npm test` (rápido) e `npm run test:quadros` (quadros renderizados); `testes/ver-peca.mjs` mostra uma peça sem vídeo de verdade.
- `motor/lib/molde.mjs`: a lista do molde num lugar só, para criar e atualizar canal.

## 0.1.0 (07/12/2026)

Primeira versão pública: motor geral (vídeo a partir do `roteiro.json`), garimpo, mídia com crédito, vozes, marca, capas, CTA e estilos de sobreposição, `novo-canal`.
