---
name: criar-canal
description: Use quando a pessoa quiser criar um canal novo ("quero um canal de culinária", "acha uma oportunidade", "quero modelar este canal em francês"). Acha a oportunidade com o garimpo (canal gringo novo, de até ~1 mês, com estouros de 50 mil+ views, avaliado inteiro; e os países onde o título traduzido ainda está livre, com pouca concorrência e RPM alto), monta a marca (nome, voz, cores, fontes, logo, banner) para ela escolher vendo e ouvindo, cria a pasta do canal e deixa a lista do que configurar no YouTube.
---

# Criar um canal

Tudo numa sessão, com um subagente só: o `paises` (passo 5 da oportunidade), cujo trabalho o código confere. ✋ marca onde a pessoa decide: não passe de um ✋ sem a resposta dela. Comandos rodam da pasta do motor; o Python é o do `.venv` (`.venv\Scripts\python` no Windows, `.venv/bin/python` no Mac e Linux), sempre com `-I`.

## 0. Antes de tudo

- `node bin/instalar.mjs` (confere a máquina; diz o que falta). Sem `PEXELS_API_KEY` não há banco de vídeo; `ELEVENLABS_API_KEY` só faz falta se a pessoa escolher uma voz da ElevenLabs (a pergunta está no começo da marca). As chaves ficam em `~/.motor/chaves.env`: a pessoa preenche; nunca peça nem mostre o valor.
- Diga em uma frase o que vai acontecer: oportunidade → marca → pasta → YouTube → primeiro vídeo.

## 1. Oportunidade e idioma ✋

Quem escolhe o idioma é o garimpo. Duas portas:

**A. Nicho ("quero um canal de carros") ou nenhum ("acha uma oportunidade").** O alvo é um **canal novo para modelar inteiro** (regra do dono, 10/12/2026: "achar canais com pouco tempo de vida, 1 mês, pra gente modelar este canal [...] canais que tiveram estouros recentes, 50k+ de views, tem que avaliar também o canal por inteiro"), não um vídeo solto.
1. Pasta do garimpo de descoberta: `~/.motor/garimpo/<nicho>/`. Escreva lá um `config.json` a partir de `motor/garimpo/config.json`: mantenha limites e exclusões; troque `nichos` por um nicho só, com 8 a 15 buscas curtas em inglês (ex.: "car prices", "unsold cars"), 2 ou 3 delas viradas para o público mais velho ("cars for seniors", "after 60", "retirees"). Sem nicho, use a config do motor como está.
2. `python -I motor/py/garimpo.py novos --pasta ~/.motor/garimpo/<nicho>` em segundo plano (5 a 15 min); espere o aviso de fim. Ele pega os vídeos do último mês com 50 mil views ou mais nas buscas e lê cada canal: idade (pelo vídeo longo mais antigo), vídeos por semana, estouros e o **veredito do canal inteiro**. Os 50 mil dependem do tempo (regra do dono, 10/12/2026): cada estouro tem o ritmo em views por dia, **rápido** (50 mil em até 10 dias), **lento** (50 mil+ devagar) ou **subindo** (menos de 50 mil, mas com até 7 dias e no ritmo).
   - **consistente:** 3 estouros ou mais, ou 2 em até 6 vídeos. É o que se modela.
   - **promissor:** 2 estouros.
   - **cedo para dizer:** 1 estouro rápido em menos de 10 vídeos. Pode ser boa escolha ("um vídeo de 5 dias com 50 mil"); diga que é um estouro só.
   - **de olho:** 1 estouro lento, ou que não puxou os vídeos seguintes ("um vídeo de 3 semanas com 50 mil e o resto com 100 views"). Não se modela: vai para a vigia (`vigia.json` da pasta), que o garimpo relê toda semana.
   - **um estouro só:** 1 estouro em 10 vídeos ou mais (posta muito e acertou uma vez). Fica de fora; diga quantos eram.
   - **acertou agora** (marca à parte): os estouros são os vídeos mais novos e os de antes ficaram parados. O canal acabou de achar o formato; é o melhor sinal.
   - **público mais velho** (marca à parte, regra do dono de 10/12/2026: "é um público mais fácil de fisgar e mais fiel", sem se limitar a ele): 25% dos títulos do canal falam de idade, aposentadoria ou netos, ou 10% dos comentários mais curtidos do maior estouro dizem a idade de quem comenta. Vem primeiro dentro de cada veredito.
3. Do relatório (`relatorios/AAAA-MM-DD-novos.md`), fique com até 5 canais que o motor consegue fazer (narração + peças + banco grátis/acervo aberto; nada de vlog, rosto na câmera, review, reação, jogo, notícia do dia, compilação de vídeos de outros, nem formato cujo centro é morte, tragédia ou violência; ver `docs/DIRETRIZES.md`), consistentes primeiro e, entre eles, os do público mais velho. Canais do mesmo nicho podem entrar juntos: um modela, os outros dão pautas.
4. **Formato e origem de cada canal:** `garimpo.py canal <@handle> --n 120` (os estouros têm o mesmo jeito de título? é o formato; e os deste mês ainda rendem como os antigos? se só os antigos têm views, a frase cansou: diga isso, `docs/TITULOS-E-CAPAS.md`) e `garimpo.py mecanismos <@handle> --n 200` (as palavras dos títulos que puxam views; vão para `referencias/analise.md` e guiam as pautas). O canal novo pode ser cópia de um gringo mais antigo: `garimpo.py checar "<padrão do título do maior estouro>" --detalhe --janela ano`; se a versão mais antiga é de outro canal, diga e mostre os dois.
5. **Países de cada canal escolhido: título livre, pouca concorrência e RPM alto**, no maior estouro de cada um dos 3 primeiros canais (regra do dono, 09/12/2026: "mirar onde tem pouca concorrência e onde tal título/modelo de vídeo não foi aplicado; óbvio que deve mirar nos países com maior RPM"). Quem faz é o agente `paises` (dono, 10/12/2026), em segundo plano, numa passada, um hit depois do outro. Mande no pedido os ids dos hits e o comando `.venv/Scripts/python -I motor/py/garimpo.py paises <id> --pasta ~/.motor/garimpo/<nicho>` (no Mac e no Linux, `.venv/bin/python`). Para cada hit:
   - o agente diz de que país o hit fala, traduz o título como iria ao ar em cada país de `motor/garimpo/linguas.json` (a língua do original também entra, sem o país dele) e escreve 3 buscas curtas por língua;
   - o código busca no YouTube o título de cada país e marca cada resultado: ≈ título parecido com o traduzido, + do tema, · fora do tema, x não conta (áudio de outra língua, dublagem, o canal original);
   - o agente decide cada ≈ e diz de que país cada cópia fala. **Conta o país, não só a língua** (regra do dono, 17/12/2026: "aposentados vivendo nos Estados Unidos" vira "aposentados vivendo na Irlanda"): o país está tomado se alguém já publicou a versão dele, ou uma que não fala de país nenhum, e ela pegou (regra do dono, 21/12/2026: com 10 mil views ou mais; com menos e mais de 7 dias, não pegou e não tira; com menos e até 7 dias, ou sem a data, é 🟡 a ver, e a pessoa decide). Cópia sobre outro país é 🟡: não tira, e a pessoa decide. Tema igual com título bem diferente não tira;
   - o código confere as decisões (todo ≈ decidido, toda cópia com o país dela e da língua certa, decisões da rodada de buscas atual) e diz que países estão livres; depois, uma vez por língua com país livre, faz as buscas do tema (a concorrência).
   O resultado fica em `~/.motor/garimpo/<nicho>/paises/<id>/paises.md`. O ranking já vem ordenado: título livre primeiro; entre os livres, os com procura (um vídeo do tema com 10 mil views ou mais na língua) antes dos sem prova; depois, a nota, o RPM dividido pela concorrência (os canais do nicho na língua do país: sem nenhum, o RPM inteiro; com 3, a metade; com 6, um terço). Ele traz o link de cada cópia e de cada ≈ que o agente descartou. Leia os `paises.md`, não as buscas.
   - São 30 países em 17 línguas (`motor/garimpo/linguas.json`, com o RPM de cada um e a fonte); a conferência de todos leva uns 30 a 40 min por hit, em segundo plano. Países da mesma língua dividem os canais: um canal em alemão para a Suíça concorre com os da Alemanha e é visto lá também. País pequeno (Noruega, Dinamarca, Finlândia) tem pouca concorrência e também pouca gente para assistir: diga isso quando ele vier no topo.
   - **Japonês:** o garimpo confere, mas o motor ainda não faz o vídeo (a legenda corta por espaço, e o japonês não tem). Se o japonês ganhar, diga e mostre o país seguinte. Coreano e grego: a marca precisa de fontes com essas letras.
   - Quem escolhe o país é a pessoa (✋ abaixo): mostre de cada canal os países livres, na ordem do ranking, com os canais do nicho, o RPM, a nota, as cópias sobre outro país (🟡, com o link e o país) e os ≈ descartados (link e motivo), para ela conferir se quiser.
   - **Dublagem automática:** um vídeo em inglês com a dublagem do YouTube aparece nas buscas de outras línguas. Ele não é um canal daquela língua (não tira o idioma), mas avise: o público de lá já pode ver a ideia dublada.
   - **Formato tomado por fazenda:** se os outros títulos do mesmo formato já têm cópia no idioma (canais minúsculos com o título traduzido), o idioma não serve para o canal, mesmo com o hit livre.
6. **Fila mínima:** no país escolhido, confira mais 2 estouros do mesmo canal (ou de um canal novo do mesmo nicho) com o agente `paises`, o mesmo comando com `--linguas <código do país escolhido>` (`de` = Alemanha, `de-AT` = Áustria, `en-IE` = Irlanda). O canal precisa nascer com pelo menos 3 pautas livres; senão, tente o país seguinte.
7. Grave `~/.motor/garimpo/<nicho>/oportunidade-AAAA-MM-DD.md`: país, canal modelado (link, idade, inscritos, vídeos por semana, estouros e veredito, formato), as pautas livres (título traduzido, link do original, views, idade), as buscas feitas em cada idioma e o que achou.

**B. A pessoa já pesquisou ("quero modelar este canal em francês").** Leia o canal (`canal --n 120`), ache os formatos e confira os títulos dos 3 melhores no idioma pedido (`checar`). Se algum já foi copiado, avise antes de seguir.

✋ Mostre, de cada canal (até 3): o link, a idade, os vídeos por semana, os estouros e o veredito; os 3 maiores estouros, cada um com o link por extenso (`https://www.youtube.com/watch?v=…`) na própria linha; o formato; e os países onde dá para adaptar (livre, concorrência, RPM), com o link de qualquer cópia citada. A pessoa escolhe o canal e o país; depois da fila mínima, confirma as 3 primeiras pautas.

## 2. Marca ✋

Trabalhe em `cache/marcas/<slug>/` (slug: minúsculas, sem acento, com hífen).

**Voz, trilha e thumb: pergunte primeiro ✋** (regra do dono, 27/12/2026: "sempre que formos criar os canais você deve perguntar para o criador, se ele já tem opção de voz, opção de trilha"; e 29/12/2026: "você deve sempre perguntar se o criador tem opções para criar a thumb, se ele não tem, dê opções pagas e gratuitas"). Com o país escolhido, e antes de listar, gerar ou sugerir qualquer voz ou música, pergunte as três coisas. Para a voz e a trilha:
- **Já tenho:** a pessoa só diz qual é (a voz: o serviço e o nome ou o id; a trilha: qual música e de onde vem) e preenche a chave do serviço em `~/.motor/chaves.env`, se ele pede uma. Não sugira outras.
- **Não tenho, pode ser paga:** você mostra as opções pagas, e ela escolhe ouvindo. Baixar música de um serviço com a conta dela só com o OK.
- **Não tenho, quero grátis:** as vozes da Microsoft (`edge`) e as músicas que o motor gera (para público mais velho ou assunto sem pressa, comece pelas `calmas`).

**Com o que ela faz a thumb:** se já tem (ChatGPT, Canva, um designer), a pessoa só diz qual é. Se não tem, mostre as opções pagas e as gratuitas da tabela de `docs/CAPA.md`, uma linha de cada, e ela escolhe. A resposta vai para o `CLAUDE.md` do canal, na regra Capa ("Feita com"), assim que a pasta existir.

Nunca suponha a resposta, nem gere amostra da voz grátis "para adiantar". Hoje o motor narra com a ElevenLabs e a Microsoft: se a pessoa tem voz de outro serviço, diga que isso pede código novo no motor antes do primeiro vídeo. A música pronta entra no `marca.json` como `"musica": {"arquivo": "…", "credito": "de onde veio e a licença"}` (`docs/CARA.md`; com uma lista de 9 ou mais arquivos, cada vídeo toca 3, em rodízio), e a trilha toca sempre baixa, a 30 dB ou mais da voz.

1. **Nome:** 3 a 5 opções no idioma do canal, curtas, que digam a promessa, sem copiar o nome da origem. Confira cada uma: `garimpo.py checar "<nome>" --janela tudo` (canal com o mesmo nome?) e o @: `https://www.youtube.com/@<handle>` devolver 404 indica livre. ✋ a pessoa escolhe.
2. **Voz**, conforme a resposta dela. Já tem: escreva o `voz-<nome>.json` dessa voz e gere só a amostra dela, para medir o ritmo. Não tem: paga, `python -I motor/py/vozes.py listar elevenlabs --lingua <xx> --busca narrator`; grátis, `listar edge --lingua <xx-XX>`. Escolha 3 parecidas com o narrador da origem (gênero, idade, tom); escreva um `voz-<nome>.json` para cada e um `amostra.txt` com o primeiro parágrafo da primeira pauta; `vozes.py amostra cache/marcas/<slug>/vozes amostra.txt voz-*.json`. A saída dá o ritmo (caracteres por segundo): anote, ele estima a duração dos roteiros. ✋ a pessoa escolhe ouvindo.
3. **A cara: cores, fontes, molde, música e edição** (regra do dono, 14/12/2026: "para que os canais do motor não fiquem todos com a mesma cara"; `docs/CARA.md`). Rode `node bin/cara.mjs sugerir`: ele lê os canais que a pessoa já tem e põe as combinações prontas da mais distante para a mais próxima. Faça 2 ou 3 opções, cada uma a partir de uma combinação diferente que sirva ao assunto, num `opcao-N/marca.json` (formato no topo de `bin/marca.mjs`):
   - `edicao` e `molde` da combinação, e a `musica` só se a pessoa escolheu a trilha grátis do motor (dá para trocar qualquer parte; `node bin/cara.mjs versoes` lista todas);
   - cor de fundo e cor viva longe das dos outros canais: o fundo não precisa ser azul-marinho (vinho, verde-garrafa, café e grafite também servem), e uma das opções usa `"fundo": "claro"` ou `"destaque"`;
   - cores do kit: `base` e `base2` (fundo das peças), `destaque` (a cor viva), `vermelho`, `verde`, `cinza`, `branco`, `creme`;
   - fontes do Google Fonts com os acentos do idioma: uma forte para títulos, uma legível para textos e legenda;
   - símbolo: `{"tipo": "iniciais", "texto": "EP"}` ou um SVG simples seu (`viewBox="0 0 100 100"`, só `currentColor`), num arquivo ao lado;
   - parta do clima das referências (o que o público do nicho já reconhece), sem copiar a marca de ninguém.
   `node bin/marca.mjs cache/marcas/<slug>/opcao-N/marca.json` grava logo, banner e prancha e, antes, mostra o contraste das cores nos pares que o kit usa (texto sobre fundo e vermelho × verde para daltônicos). Opção com ⚠ não vai para a pessoa: troque a cor e rode de novo (`... marca.json contraste` só confere, sem renderizar). Ele também compara com os canais que já existem na máquina e **não renderiza a opção parecida** (60% ou mais igual na marca ou na edição): troque o que o aviso aponta, não use `--mesmo-assim` sem a pessoa pedir. Olhe cada prancha (Read) antes de mostrar. Se a trilha é a grátis do motor, mande com as pranchas a música de cada opção: `node bin/cara.mjs ouvir cache/marcas/<slug>/musicas <música de cada opção>`. ✋ a pessoa escolhe vendo e ouvindo.
4. **Descrição do canal** no idioma, no molde das referências (o que o canal explica, para quem, a frequência), e **palavras-chave** = as das referências traduzidas.
5. **CTA do canal** (sugestão pelo que o nicho faz; quem decide é o criador). Regra do dono, 28/12/2026: todo canal nasce com a receita de retenção e CTA dele, tirada dos concorrentes (`docs/RETENCAO.md`).
   - **Leia primeiro.** Os 2 ou 3 maiores estouros do canal modelado e mais 3 ou 4 de outros canais do mesmo nicho (os do relatório do garimpo), um a um, com uns 20 segundos entre eles: `.venv/Scripts/python -I motor/py/garimpo.py modelo <id> --pasta ~/.motor/garimpo/<nicho>/modelos/<id>` e `… garimpo.py comentarios <id> --n 60 --saida ~/.motor/garimpo/<nicho>/modelos/<id>/comentarios.txt`. Depois, `node bin/receita.mjs ler ~/.motor/garimpo/<nicho>/modelos --saida ~/.motor/garimpo/<nicho>/pedidos.md`: a abertura, o minuto e a frase de cada pedido, o fecho e a pergunta fixada. Leia cada achado; a busca é por palavras.
   - **Sugira o `cta` pelo que a maioria faz:** quem pede cedo leva `"inicio"` no `pedido`; quem pede por volta da metade, `"meio"`; só no fecho, `"fim"`. Diga à pessoa, em duas linhas, em que minuto eles pedem e a que prendem o pedido (frase estrangeira com a tradução). Só quando não houver o que ler (nenhuma fala disponível), use o ponto de partida abaixo e diga que é ele.

   Ponha no `marca.json` da opção escolhida, com o `pedido` do nicho no lugar deste:
   `"cta": {"etiqueta": ["inicio", "meio", "fim"], "pedido": ["meio"], "telaFinal": 12, "canto": "superior-direito", "encaixe": "youtube"}`
   e rode `node bin/marca.mjs cache/marcas/<slug>/opcao-N/marca.json etiqueta telafinal cta`. Mostre `etiqueta.jpg`, `telafinal.png` e `cta.mp4` (a animação): a etiqueta de inscrição e like entra 3 vezes (início, meio e fim), o narrador pede a inscrição nas posições do `pedido`, e a tela final de 12 s mostra outros vídeos do canal enquanto o narrador fecha com o CTA. ✋ O criador escolhe: assim, com menos etiquetas ou pedidos (ex.: `"pedido": ["inicio", "meio"]`), outro canto, outra duração de tela final (10 a 15 s) ou nenhum CTA (tire o `"cta"`). O formato está em `docs/ROTEIRO.md` (seção "CTA do canal").
6. **Estilo** (sugestão do motor; quem decide é o criador). Veja se a origem põe gráficos por cima do vídeo (título-conceito, linha do tempo, número grande, tarja) e quantos por minuto. Se põe, sugira o estilo mais parecido (`docs/ROTEIRO.md`, seção "Estilo"):
   - `grade`: explicativo moderno, azul, grade quadriculada;
   - `editorial`: história e cultura, serifa e ouro;
   - `arquivo`: mistério e documentos, máquina de escrever e sépia;
   - `revista`: comportamento e consumo, serifa grossa e tarja cheia;
   - `prancheta`: engenharia e ciência, papel quadriculado e letra de projeto;
   - `caloroso`: casa, saúde e família, letra redonda e cores de mel.

   Ponha no `marca.json` da opção escolhida: `"estilo": {"nome": "grade", "paleta": "canal", "cobertura": "media"}`. A paleta `canal` usa o destaque da marca, e `"fontes": "canal"`, as fontes dela (use quando outro canal da pessoa já está no mesmo estilo). Quem vê e decide é o criador, no ensaio do primeiro vídeo (skill `produzir`, passo 6). Se a origem não usa gráficos, deixe sem.

## 3. Pasta do canal

```
node bin/novo-canal.mjs <pasta> --nome "<nome>" --idioma <xx-XX> --pais "<país>" --nicho "<nicho>" --origem <link da origem> --marca cache/marcas/<slug>/opcao-N/marca.json
```

- Pasta: `C:\projetos\<slug>` no Windows, `~/projetos/<slug>` no Mac e Linux. O comando recusa Drive, OneDrive, Dropbox, iCloud, Área de Trabalho e Documentos.
- O `cta`, o `estilo`, a `musica`, a `edicao` e o `molde` do `marca.json` vão para o `canal.json` do canal; sem eles, o canal nasce sem CTA, sem estilo e com a cara de sempre. O comando recusa a marca parecida com a de outro canal da máquina.
- Depois, na pasta do canal: com o que a thumb é feita, no `CLAUDE.md` (regra Capa); `canal.json` › `voz` (a escolhida) e `horario` (pergunte; o fim de tarde do país do canal costuma ser o ponto de partida); `node motor.mjs marca`; a análise da oportunidade em `referencias/analise.md`; a fórmula de roteiro do canal modelado em `referencias/estrutura.md` e a receita de retenção e CTA em `referencias/receita.md` (abaixo); as pautas livres em `pautas/fila.md`; nome, descrição e palavras-chave em `referencias/canal-youtube.md`; e as buscas do nicho em `pautas/garimpo/config.json`.
- **A fórmula do canal modelado** (regra do dono, 14/12/2026: trazer a estrutura de roteiro do canal que se modela): leia os 2 ou 3 maiores estouros dele (`.venv/Scripts/python -I motor/py/garimpo.py modelo <id> --pasta ~/.motor/garimpo/<nicho>/modelos/<id>`: a fala e os trechos que o público mais repetiu) e escreva `referencias/estrutura.md`, curto e com as suas palavras: como abre, o que promete e quando paga, o que renova o interesse no meio, como fala com quem assiste, quantos números diz, como fecha; e o que se repete nos 2 ou 3. Cada vídeo do canal ainda faz o mapa do seu modelo (`docs/ESTRUTURA.md`); este arquivo é o ponto de partida.
- **A receita de retenção e CTA** (regra do dono, 28/12/2026): o `novo-canal` cria o `referencias/receita.md` em branco. Preencha com o que saiu da leitura do passo 5 da marca (as falas já estão em `~/.motor/garimpo/<nicho>/modelos/`): a tabela dos concorrentes, a receita por tempo (a primeira frase, a primeira prova, cada pedido com o minuto e a que se prende, a virada, o fecho, a pergunta fixada) e, em cada linha, `costume do nicho` ou `hipótese`. Ponha a data em `**Feita em:**` e `**Estado:** hipótese`: canal novo não tem números no Studio. Com 5 vídeos de 7 dias ou mais no ar, o `node motor.mjs estado` lembra de refazê-la com a curva do próprio canal. Nenhum número vem de outro canal da pessoa.

## 4. O canal no YouTube ✋

Lista para a pessoa (ou para fazer pelo navegador dela, se ela pedir, campo por campo, sem aceitar termos nem escolher arquivos por ela):
- nome, @, foto (`marca/logo.png`), banner (`marca/banner.png`), descrição e palavras-chave (`referencias/canal-youtube.md`);
- país do canal; padrões de envio: categoria e idioma do vídeo e do título iguais aos das referências;
- selo de IA ("conteúdo alterado ou sintético"): ✋ decisão da pessoa, olhando como o canal modelado faz. Antes de perguntar, abra 2 ou 3 vídeos do modelo e veja se a descrição traz "Altered or synthetic content" (ou baixe a página e procure o texto); mostre o que achou. Narrador genérico de IA, pela leitura da página do YouTube, não exige; música de IA ou cena realista feita por IA exigem (`docs/DIRETRIZES.md` §3). A escolha vai para o `CLAUDE.md` do canal;
- dublagem automática: decisão dela (desligar evita que o YouTube dube os vídeos para outras línguas);
- com tela final no CTA: no primeiro vídeo, os elementos de tela final (vídeo, vídeo, inscrição) vão por cima das molduras e do selo; nos seguintes, importar do primeiro.

## 5. Primeiro vídeo

Diga para abrir o Claude Code na pasta do canal: lá, as skills `pautas` e `produzir` seguem daqui. O primeiro vídeo prova a máquina inteira (voz, mídia, render): curto e bem conferido vale mais que longo.
