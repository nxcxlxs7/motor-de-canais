---
name: pautas
description: Use quando o dono pedir pautas novas, o garimpo, o próximo vídeo do canal, ou perguntar o que está estourando lá fora. Roda o garimpo da semana (yt-dlp, grátis), separa os hits que este canal consegue fazer, acha a origem de cada um, confere se o título traduzido ainda está inédito no idioma do canal e traz de 3 a 5 pautas para ele escolher, cada uma com o tema, o subtema e a fórmula do título. Para levar um canal gringo inteiro para cá, a skill é a niche-bending.
metadata:
  inspirado_em: "ideia de outliers da TubeLab (github.com/TubeLabHQ/youtube-research-skills, MIT), feita de graça com yt-dlp"
---

# Pautas do canal

## O que é

O canal modela hits gringos: pega um vídeo que está fazendo muitas vezes a média do próprio canal, traduz o título (trocando a peça do lugar quando o assunto é de um país) e refaz o vídeo para o país do canal, com os dados de lá. As fazendas de clone chegam em 4 a 9 dias, então a pauta boa é a da semana. O idioma e o país estão em `canal.json` (`idioma`, `pais`); o assunto, em `nicho` e nas buscas de `pautas/garimpo/config.json`.

**Regras que valem aqui (do `CLAUDE.md` do canal):**
- **Título:** o do vídeo gringo, traduzido. Quando o assunto é de um país (a marca, a loja, o órgão, a lei, a moeda ou o lugar só existem lá), a peça do lugar troca pela do país do canal: é a versão do país (dono, 21/12/2026; seção "Tema, subtema e fórmula"). Três exceções têm título nosso, numa fórmula de título já provada no nicho: a pauta de **sequência** (dono, 07/12/2026; seção "Lacunas e sequência"), a de **transplante** (dono, 19/12/2026; seção "Tema, subtema e fórmula") e a de **troca de assunto** (dono, 28/12/2026; mesma seção).
- **Só título inédito que pegou:** o país do canal está tomado quando alguém já publicou o título traduzido para ele (ou sem falar de país nenhum) e a cópia pegou. Toda cópia aparece, com o link e as views; a régua é do dono (21/12/2026): com 10 mil views ou mais, tira (🔴); com menos e mais de 7 dias, não pegou e não tira (vai na linha da pauta, com o link); com menos e até 7 dias, ou sem a data, é 🟡 a ver, e ele decide. Tema igual com título muito diferente não tira.
- **Nada é produzido por esta skill:** ela só propõe; a escolha é do dono.

## Comandos (da pasta do canal)

```
node motor.mjs garimpo rodar                                        rodada da semana (~10 min) com pautas/garimpo/config.json
node motor.mjs garimpo canal @handle --n 120                        vídeos de um canal pela razão (formatos que se repetem)
node motor.mjs garimpo novos                                        canais gringos novos (até 30 dias) com estouros de 50 mil+, avaliados inteiros
node motor.mjs garimpo vigia                                        relê os canais de um estouro só que o garimpo vigia (o rodar já relê toda semana)
node motor.mjs garimpo paises <id> --linguas fr                     o título do hit no idioma, com o agente paises (o código confere o que ele decide)
node motor.mjs garimpo checar "busca curta" "outra" --detalhe --janela mes [--original <id do canal de origem>]
         [--lingua fr --titulo "<título traduzido>"]               + a concorrência do tema no idioma e os títulos parecidos (≈)
node motor.mjs garimpo capas <folha.jpg> <id> <id> ...              folha com as capas (abrir com Read)
node motor.mjs garimpo legenda <id> --saida <arq.txt>               o texto falado do vídeo (legenda do autor ou a automática original)
node motor.mjs garimpo comentarios <id> --n 300 --saida <arq.txt>   os comentários mais curtidos; [?] = os que perguntam
node motor.mjs garimpo mecanismos @origem [@outro ...] --n 200      palavras dos títulos que puxam views (num canal ou num nicho)
node motor.mjs resultados                                           o que cada vídeo nosso testou e quanto fez contra os outros na mesma idade
```

- **Razão:** views do vídeo ÷ mediana dos últimos 30 vídeos do canal. Hit = razão alta com views de verdade.
- **Relatório:** `pautas/garimpo/relatorios/AAAA-MM-DD.md` e `.json`. No fim dele, a **vigia** (10/12/2026): os canais novos de um estouro só do nicho (`pautas/garimpo/vigia.json`), relidos a cada rodada; o que "acertou de novo" sai da vigia e vale como canal para modelar.
- **Buscas curtas:** 2 a 5 palavras-chave por busca, já escritas no idioma do canal. Frase longa traz lixo.
- **Títulos em inglês no resultado:** sem `--lingua`, a interface vai em inglês para as views virem certas, e o YouTube mostra em inglês o título que o dono traduziu. Compare o sentido, não as palavras. Com `--lingua`, a busca vem na língua do canal (as views ainda vêm da busca em inglês) e o código confere a língua do áudio do que conta.

## Tema, subtema e fórmula (19/12/2026; corrigida em 21/12/2026)

Um título que estoura costuma ter três partes (a divisão vem de um curso de títulos, relido em 12/2026; ainda não foi medida nos nossos canais). Os exemplos são inventados.
- **Tema:** o assunto principal, com o lugar ou a época quando o título diz: "os carros elétricos na França", "a vida na Idade Média", "os aposentados na Alemanha". É a expressão inteira, como está no título (sem a palavra de ligação, o "na"), e não o nicho ("história", "dinheiro"). Teste: tire o pedaço; se a pessoa perguntar "do quê?", "onde?" ou "quando?", era o tema. Sinônimo não faz tema novo ("a Idade Média" e "os tempos medievais" são o mesmo).
- **Subtema:** a ideia que o título promete, com um nome de uma palavra, mesmo quando ela não vem escrita: "sem chuveiro nem papel higiênico" é higiene; "que duram para sempre" é durabilidade; "o que acharam no porão" é descoberta. Teste: tire o pedaço; se o título deixa de se entender e sobra "o que aconteceu?", era o subtema. Na dúvida, a primeira linha da descrição do hit costuma dizer a ideia com a palavra certa. Sinônimo também não faz subtema novo.
- **Fórmula:** o que sobra, a ordem das peças da frase, com as lacunas entre chaves ("{número} {coisa} que {promessa} em {lugar}"). O ano solto ("(2026)") é peça da fórmula, não do tema: trocar só o ano não faz título novo. Provada é a fórmula que se repete em 3 vídeos ou mais acima da mediana (`garimpo canal`); com um hit só, diga que é aposta.

Para o curso, o YouTube lê o par tema + subtema (não medido): dois vídeos com o mesmo par, na mesma língua, disputam o mesmo público.

**Toda pauta diz as três, cada uma com o link do hit que a provou** (num título traduzido, as três vêm do mesmo hit: um link só), e se o assunto é do mundo ou de um país. Separe lendo o título: o `checar` e o `mecanismos` contam palavras e não sabem o que é tema.

**Do mundo ou de um país** (dono, 21/12/2026):
- **Do mundo:** é igual em qualquer país (um bicho, um carro, um produto, a ciência, a história de outro lugar). Vai a traduzida.
- **De um país:** a marca, a loja, o órgão, a lei, a moeda ou o lugar só existem lá. Vai a versão do país: a peça troca pela que existe no país do canal e faz o mesmo papel, de preferência a que já provou views lá (busque o assunto no idioma do canal com o `checar`). O país do título troca pelo do canal onde o original diz um país; onde não diz, não se põe.

| Tipo de pauta | Tema | Subtema | Fórmula | Título |
|---|---|---|---|---|
| **Traduzida** (a regra) | do hit | do hit | do hit | o do hit, só traduzido |
| **Versão do país** (assunto de um país) | o do hit, com a peça do lugar (o país, a marca, a loja, o órgão) do país do canal | do hit | do hit | o do hit, traduzido, com essa troca |
| **Sequência** | do hit | a lacuna que o hit deixou | provada no nicho | nosso |
| **Transplante** | do canal | de um hit de outro nicho | provada no nicho | nosso |
| **Troca de assunto** (o título do hit já foi feito no país) | outro, com prova no mesmo tipo de vídeo | do hit | do hit | nosso |

- **Versão do país:** só quando o mesmo fato existe lá. Antes de propor, ache uma página que conte o caso no país do canal e ponha o link na pauta. Sem ela, não há pauta: o assunto de um país traduzido ao pé da letra promete o que não existe aqui (`<motor>/docs/DIRETRIZES.md` §6). O agente `paises` escreve o título sozinho: mande junto a peça trocada, para ele conferir o título já com ela.
- **A capa troca junto (dono, 24/12/2026):** na versão do país, a peça do lugar troca no título e na capa. A pauta diz o que a capa do hit mostra de lá (a marca, a loja, a placa, o dinheiro, o texto) e o que entra no lugar na nossa. Assunto do mundo não troca nada.
- **Título nosso** (sequência, transplante e troca de assunto): na sequência e no transplante, as palavras do tema ficam e o que muda é o subtema; na troca de assunto, é o contrário. Com tema e subtema iguais aos de um vídeo que já existe, trocar só a fórmula dá o mesmo vídeo com outra frase.

**Todo título nosso passa por quatro perguntas** (dono, 28/12/2026; os números em `<motor>/docs/TITULOS-E-CAPAS.md`). As respostas vão na pauta:
1. **Que pergunta ele deixa?** O título conta o começo da história e esconde o fim. Escreva a pergunta que sobra para quem lê. Se não sobra nenhuma, ele já contou tudo: reescreva.
2. **O assunto tem prova?** O link de um vídeo do mesmo tipo em que ele estourou. Assunto sem prova não entra: num caso medido, 0 de 18 passaram de 100 mil views, contra 2 de 10 com prova.
3. **Tem um detalhe de verdade?** Um número, um lugar ou uma data que a fonte da pauta traz.
4. **A frase ainda rende?** Rode o `checar` com a frase sem o assunto, na língua do canal, com `--detalhe --janela mes` e depois `--janela ano`. Se os vídeos novos ainda fazem o normal do canal deles (razão perto de 1× ou acima), rende. Se só os antigos têm views, cansou: troque a frase e guarde o assunto. Com poucos vídeos novos, diga que não dá para saber.

### Transplante de subtema

Um assunto que estourou em outro nicho e que ninguém do nosso fez:
1. **Achar o hit de outro nicho.** No relatório da semana, os nichos que não são o do canal, se o `config.json` tiver mais de um. Senão, `garimpo checar "<assunto em inglês>" "<outro>" --detalhe --janela mes`, com 2 a 4 buscas de nichos com público parecido (uns 50 s por busca; não grava nada no canal). A régua é a mesma: 50 mil views ou mais, de preferência razão 10× ou mais, e um formato que o motor faz.
2. **Separar o tema e o subtema dele.** Só o subtema vem.
3. **Pôr o subtema no tema do canal e ver se é verdade lá:** uma página que conte o fato, com o link na pauta. Sem fonte, não há pauta: título que promete o que não aconteceu é enganoso (`<motor>/docs/DIRETRIZES.md` §6).
4. **Escrever o título** numa fórmula já provada no nicho do canal (`garimpo canal` e `mecanismos` na origem). Nunca fórmula inventada, nem um título que já existe com uma palavra trocada.
5. **Inédito:** `checar` no idioma do canal, com `--lingua` e `--titulo`, como qualquer pauta. Se alguém já fez o mesmo tema e subtema com outro título, a pauta não cai, mas isso vai na linha dela, com o link: a vantagem do transplante é ninguém ter feito.
6. **Na lista:** no máximo 2 das 3 a 5 pautas, com a marca "transplante" e a palavra aposta (o subtema foi provado com outro público), e os dois links: o hit do subtema e o da fórmula. Na fila, a origem é o hit do subtema: ele é o `modelo` do `pauta.json`, porque é a estrutura dele que vem para o roteiro.

### Troca de assunto

O hit é bom, mas o título já foi feito no país (28/12/2026). A frase e a ideia ficam, e entra outro assunto que também já deu certo. Assunto é outro de verdade: trocar uma palavra por um sinônimo é copiar.
1. **Achar o assunto novo:** um que já estourou no mesmo tipo de vídeo, em qualquer canal ou língua (`garimpo canal` e `mecanismos` na origem, `checar` em inglês). O link vai na pauta.
2. **Ver se é verdade:** uma página que conte o fato com o assunto novo. Sem fonte, não há pauta.
3. **As quatro perguntas** acima, e **inédito:** `checar` no idioma do canal, com `--lingua` e `--titulo`. Se alguém já fez essa mistura no país, troque o assunto de novo.
4. **Na lista:** com a marca "troca de assunto" e a palavra aposta (mesmo com prova, a maioria não estoura), e os dois links: o hit da frase, que é o `modelo` do `pauta.json`, e o do assunto. Somada ao transplante, no máximo 2 das 3 a 5 pautas. Título traduzido e livre vem sempre antes.

Exemplo inventado: "Engenheiros soltaram um piano do alto de uma torre. Veja o que sobrou" já existe no idioma do canal. Outro vídeo, com outra frase, estourou soltando um cofre. O título nosso: "Engenheiros soltaram um cofre de 90 metros. Veja o que sobrou", com os 90 metros da fonte.

### Exemplo de transplante

Exemplo inventado: o hit de outro nicho é "Idade Média: como se vivia sem banheiro"; o tema é a Idade Média, e o subtema, higiene. Num canal de navegação antiga em que a fórmula "{n} meses no mar: {o que ninguém conta}" já se provou, o título nosso fica "6 meses no mar: como se vivia sem banheiro numa caravela".

## O teste de cada pauta (22/12/2026)

O canal só aprende se cada vídeo disser o que mudou e alguém ler o resultado depois (`<motor>/docs/RESULTADOS.md`). Cada pauta leva uma linha de teste:
- **Uma peça só** em relação aos vídeos que o canal já fez: `assunto`, `roteiro` (a estrutura), `duracao`, `titulo` (a fórmula) ou `capa`. Com duas mudanças, não dá para saber qual funcionou.
- **Ou nenhum:** a pauta que só repete o que rendeu é boa também, e a maioria deve ser assim. No máximo 2 das 3 a 5 pautas testam algo.
- **Sai do placar, não da imaginação:** rendeu uma vez, repita a mesma mudança em outro vídeo (com as mesmas palavras no `mudou`: é por elas que o placar junta os dois); fraco duas vezes, pare; nunca testado, só com um motivo (um hit que fez assim, com o link).
- **Regra só com o dono:** quando o placar sugerir, com 2 vídeos que renderam com a mesma mudança, proponha a ele; com o OK, vai para os "Aprendizados" do `CLAUDE.md` do canal.

## Passo a passo

1. **O placar e a rodada.** Rode `node motor.mjs resultados` (lê as views do dia, uns segundos; na primeira vez, até uns 2 minutos) e diga ao dono, em uma ou duas linhas, o que rendeu e o que foi fraco desde a última vez. "Cedo para dizer" também se diz. Rode `date`. Se o relatório de hoje existe, use (com o garimpo agendado, `node motor.mjs agendar`, o da semana já pode estar pronto: até 3 dias serve); senão, rode `garimpo rodar` em segundo plano e espere o aviso de fim (sem ficar olhando o arquivo).
2. **Filtrar o JSON do dia.** Fique com o que serve ao canal:
   - assunto do canal;
   - formato que o motor faz: narração com voz sintética, peças do kit, banco grátis e acervo aberto (nada de vlog, gente na câmera, review, reação, jogo, notícia do dia, compilação de vídeos de outros);
   - sem a tragédia como isca: pauta cujo centro é morte, acidente com vítimas, desastre ou violência vai ao dono marcada "tema sensível" (`<motor>/docs/DIRETRIZES.md` §5), nunca direto para a proposta;
   - promessa que faz sentido no país do canal, com as leis, os preços e os órgãos de lá;
   - de preferência razão 10× ou mais, 50 mil views ou mais (pedido do dono, 10/12/2026: nada de vídeo com poucas views), até 7 dias, 8 a 20 min.
   Também valem os estouros dos canais novos do nicho: o relatório `-novos` mais recente (até 7 dias; senão, `garimpo novos` em segundo plano), consistentes e promissores primeiro, e os marcados "acertou agora" antes dos outros. Os 50 mil dependem do tempo (regra do dono, 10/12/2026): um estouro rápido de poucos dias vale; um lento, ou que não puxou os vídeos seguintes, é "de olho" e não vira pauta-modelo. Os canais da vigia que acertaram de novo também entram.
   Sobrando poucos, diga isso em vez de forçar pauta fraca.
3. **Achar a origem.** O hit pode ser cópia. Busque o padrão do título em inglês (`checar --detalhe --janela mes`): a versão mais antiga é a origem, e o título vem dela. Rode `canal` na origem: 3 vídeos ou mais acima da mediana com o mesmo jeito de título = formato provado; senão, é tema quente (aposta de um vídeo). Separe o título da origem em tema, subtema e fórmula, e diga se o assunto é do mundo ou de um país (de um país: a versão do país, com a página que prova o caso).
4. **Conferir o título e a concorrência no idioma do canal: agente `paises`** (dono, 10/12/2026). Mande ao agente, em segundo plano e numa passada, os ids das origens que sobraram e o comando `node motor.mjs garimpo paises <id> --linguas <o país do canal em motor/garimpo/linguas.json: fr = França, fr-CH = Suíça>`. Para cada origem:
   - o agente traduz o título como iria ao ar e escreve 3 buscas curtas;
   - o código busca, também o título inteiro, marca cada resultado (≈ título parecido, + do tema, · fora, x outra língua ou o original dublado) e dá a nota de concorrência do tema (baixa, média, alta);
   - o agente decide cada ≈ e diz de que país cada cópia fala, e o código confere as decisões e diz se o país do canal está livre.
   O resultado fica em `pautas/garimpo/paises/<id>/paises.md`, com o título traduzido, as buscas e o link de cada cópia ou ≈ descartado.
   - 🔴 num hit bom: antes de descartar, veja se cabe a troca de assunto (seção "Troca de assunto").
   - Mesmo título traduzido já publicado para o país do canal, ou sem falar de país nenhum: o código lê as views e a data da cópia (regra do dono, 21/12/2026). Com 10 mil views ou mais, pegou: 🔴 tomado. Com menos e mais de 7 dias, não pegou: não tira, e vai na linha da pauta com o link ("cópia que não pegou"). Com menos e até 7 dias, ou sem a data: 🟡 a ver, com o link; ele decide. Cópia na língua sobre outro país: 🟡, com o link e o país dela; ele decide (conta o país, não só a língua: regra do dono, 17/12/2026). Tema com título bem diferente, ou nada: 🟢 livre.
   - **Procura:** com o tema medido, o código diz "com procura" quando a língua tem um vídeo do tema com 10 mil views ou mais, e "sem prova" quando não tem. Língua livre sem prova pode ser língua sem público: diga isso na pauta.
   - Livre com concorrência alta: 🟡, diga quantos vídeos do tema e o maior. Regra do dono (09/12/2026): mirar onde o título não foi feito e a concorrência é pequena.
5. **Transplante:** procure 1 ou 2 subtemas de outro nicho que caibam no tema do canal (a seção acima). Não achou nenhum bom, diga isso e siga sem.
6. **Capas e teste** das pautas que sobraram: a linha de teste de cada uma (a seção acima) e as capas, com `capas` e Read. De cada capa do hit, anote a frase e o **gatilho**, a vontade que ela dá em quem não viu o vídeo (ameaça, briga, recorde, mistério…; `<motor>/docs/TITULOS-E-CAPAS.md`). Num assunto de um país, anote também a peça do lugar que aparece na capa do hit e a que entra na nossa.
7. **Ranquear de 3 a 5:** livres primeiro (as com procura antes das sem prova), depois a concorrência (baixa na frente), a força na origem, a idade e quanto o dado do país muda o vídeo. Variedade de assunto (10/12/2026): o YouTube olha o canal inteiro, e muitos vídeos seguidos do mesmo assunto parecem fábrica. Se os últimos vídeos e a fila já têm 2 do mesmo assunto, a pauta do mesmo assunto vai para depois de uma diferente (`node motor.mjs variedade` mostra as palavras de título que se repetem e a mesma frase com outro assunto). O mesmo vale para a frase do título (28/12/2026): se metade dos últimos vídeos tem o mesmo molde, a pauta com outra frase vai na frente. Na dúvida entre duas, `garimpo mecanismos` na origem (e nos canais do mesmo nicho) mostra as palavras que puxam views ali: a pauta com o mecanismo forte vai na frente.
8. **Lacunas da pauta escolhida:** quando o dono escolher, siga a seção abaixo antes de passar para a `produzir`.

**Cuidado com o YouTube:** tudo em sequência. Muitas buscas em paralelo fazem o YouTube pedir login: enquanto o agente `paises` busca, a sessão não roda outro comando do garimpo.

## Lacunas e sequência (07/12/2026)

Um hit dá mais que um vídeo. O YouTube mostra o vídeo novo primeiro a quem viu um parecido; se essa gente fica satisfeita, ele alarga. Quem terminou o hit ficou querendo saber alguma coisa, e o vídeo que responde a isso cai no mesmo público. Pedir "mais 10 vídeos no estilo" leva ao grupo lotado ("as maiores X", "as piores X", "as mais chocantes X"): quem viu um já viu todos.

Só para a pauta escolhida (não para a lista toda):
1. **Ler o hit:** `garimpo legenda <id> --saida pautas/estudo/<id>-legenda.txt` e `garimpo comentarios <id> --saida pautas/estudo/<id>-comentarios.txt` (Read nos dois).
2. **Escrever `pautas/estudo/<id>.md`**, curto:
   - **Promessa:** o que o título promete e por que clicaram (a razão do vídeo);
   - **O que não cumpriu:** o que o título promete e o vídeo deixa de fora (às vezes o narrador admite: "não deu para falar de todos");
   - **O que perguntam:** as perguntas [?] mais curtidas, agrupadas por assunto;
   - **O ângulo que ninguém cobriu:** nem o hit, nem as cópias (`checar`).
3. **A nossa versão cumpre a promessa inteira.** Vai na proposta da `produzir`: é o que faz o vídeo valer mais que a dublagem e que o original.
4. **Sequência:** de 2 a 4 pautas que respondem às lacunas, numa ordem em que cada vídeo deixa a pergunta que o seguinte responde (o fechamento anuncia o próximo e a tela final mostra a capa dele: `cta.proximo` no `docs/ROTEIRO.md` do motor).
   - **Título:** nosso: o tema do hit, a lacuna como subtema, numa fórmula de título já provada no nicho (a do hit, ou outra que o `garimpo canal` e o `mecanismos` da origem mostrem). Nunca fórmula inventada, nem um título que já existe com uma palavra trocada.
   - **Inédito:** `checar` no idioma do canal, como qualquer pauta.
   - **Na fila:** logo depois da pauta-mãe, com "sequência de #n" no Estado e a pergunta que cada uma deixa.
5. **No chat:** a promessa, o que não cumpriu, as 2 a 4 pautas da sequência (título, a pergunta que responde, a que deixa) e o link do hit por extenso. O dono escolhe quais entram.

## Saída

Grave em `pautas/AAAA-MM-DD.md`: melhor pauta numa frase, tabela (título no idioma · tipo · origem com link · views, razão e idade · 🟢/🟡/🔴 · procura) e, para cada pauta, o tipo, se o assunto é do mundo ou de um país, o **tema**, o **subtema** e a **fórmula** (cada um com o link do hit que o provou), a cópia que não pegou (com o link), quando houver, origem, caminho (cópia de quem), formato, buscas feitas, dado do país, jeito da capa, com a frase e o gatilho (num assunto de um país, com a peça que troca), as respostas das quatro perguntas, se o título é nosso, e o **teste** (a peça e o que muda, ou nenhum). Todo vídeo e canal com link montado dos ids que os comandos devolvem; nunca chute link. As 🟢 entram em `pautas/fila.md`, com "transplante" ou "troca de assunto" no Estado quando for o caso; a 🟡 só entra se o dono disser.

No chat, mande a melhor pauta, a tabela e o link do arquivo, e pergunte qual vira proposta. **Regra do dono (27/11/2026): cada pauta vai no chat com o link do vídeo gringo que vamos modelar** (`https://www.youtube.com/watch?v=…`, por extenso, na própria linha da pauta), e com o link da cópia ou da versão de outro país quando citar uma. No transplante vão os dois: o do hit do subtema e o do hit da fórmula; na troca de assunto, o do hit da frase e o do assunto. Embaixo de cada pauta, uma linha: tema · subtema · fórmula · do mundo ou de um país · teste. A proposta segue na skill `produzir`.

## Ajustar

Outro assunto: mexa em `pautas/garimpo/config.json` (nichos e buscas em inglês, views mínimas, razão mínima, duração, tamanho máximo do canal, palavras e canais excluídos) e avise o que mudou. Cada busca a mais soma uns 20 s à rodada.
