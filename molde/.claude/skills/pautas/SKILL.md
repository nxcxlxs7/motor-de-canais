---
name: pautas
description: Use quando o dono pedir pautas novas, o garimpo, o próximo vídeo do canal, ou perguntar o que está estourando lá fora. Roda o garimpo da semana (yt-dlp, grátis), separa os hits que este canal consegue fazer, acha a origem de cada um, confere se o título traduzido ainda está inédito no idioma do canal e traz de 3 a 5 pautas para ele escolher. Para levar um canal gringo inteiro para cá, a skill é a niche-bending.
metadata:
  inspirado_em: "ideia de outliers da TubeLab (github.com/TubeLabHQ/youtube-research-skills, MIT), feita de graça com yt-dlp"
---

# Pautas do canal

## O que é

O canal modela hits gringos: pega um vídeo que está fazendo muitas vezes a média do próprio canal, traduz o título e refaz o vídeo para o país do canal, com os dados de lá. As fazendas de clone chegam em 4 a 9 dias, então a pauta boa é a da semana. O idioma e o país estão em `canal.json` (`idioma`, `pais`); o assunto, em `nicho` e nas buscas de `pautas/garimpo/config.json`.

**Regras que valem aqui (do `CLAUDE.md` do canal):**
- **Título:** o do vídeo gringo, só traduzido. Exceção (dono, 07/12/2026): a pauta de **sequência** (seção "Lacunas e sequência") tem título nosso, numa fórmula de título já provada no nicho.
- **Só título inédito:** o idioma só está livre se ninguém publicou ainda aquele título traduzido. Um clone com 15 views já tira a pauta. Tema igual com título muito diferente não tira.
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
```

- **Razão:** views do vídeo ÷ mediana dos últimos 30 vídeos do canal. Hit = razão alta com views de verdade.
- **Relatório:** `pautas/garimpo/relatorios/AAAA-MM-DD.md` e `.json`. No fim dele, a **vigia** (10/12/2026): os canais novos de um estouro só do nicho (`pautas/garimpo/vigia.json`), relidos a cada rodada; o que "acertou de novo" sai da vigia e vale como canal para modelar.
- **Buscas curtas:** 2 a 5 palavras-chave por busca, já escritas no idioma do canal. Frase longa traz lixo.
- **Títulos em inglês no resultado:** sem `--lingua`, a interface vai em inglês para as views virem certas, e o YouTube mostra em inglês o título que o dono traduziu. Compare o sentido, não as palavras. Com `--lingua`, a busca vem na língua do canal (as views ainda vêm da busca em inglês) e o código confere a língua do áudio do que conta.

## Passo a passo

1. **Data e rodada.** Rode `date`. Se o relatório de hoje existe, use (com o garimpo agendado, `node motor.mjs agendar`, o da semana já pode estar pronto: até 3 dias serve); senão, rode `garimpo rodar` em segundo plano e espere o aviso de fim (sem ficar olhando o arquivo).
2. **Filtrar o JSON do dia.** Fique com o que serve ao canal:
   - assunto do canal;
   - formato que o motor faz: narração com voz sintética, peças do kit, banco grátis e acervo aberto (nada de vlog, gente na câmera, review, reação, jogo, notícia do dia, compilação de vídeos de outros);
   - sem a tragédia como isca: pauta cujo centro é morte, acidente com vítimas, desastre ou violência vai ao dono marcada "tema sensível" (`<motor>/docs/DIRETRIZES.md` §5), nunca direto para a proposta;
   - promessa que faz sentido no país do canal, com as leis, os preços e os órgãos de lá;
   - de preferência razão 10× ou mais, 50 mil views ou mais (pedido do dono, 10/12/2026: nada de vídeo com poucas views), até 7 dias, 8 a 20 min.
   Também valem os estouros dos canais novos do nicho: o relatório `-novos` mais recente (até 7 dias; senão, `garimpo novos` em segundo plano), consistentes e promissores primeiro, e os marcados "acertou agora" antes dos outros. Os 50 mil dependem do tempo (regra do dono, 10/12/2026): um estouro rápido de poucos dias vale; um lento, ou que não puxou os vídeos seguintes, é "de olho" e não vira pauta-modelo. Os canais da vigia que acertaram de novo também entram.
   Sobrando poucos, diga isso em vez de forçar pauta fraca.
3. **Achar a origem.** O hit pode ser cópia. Busque o padrão do título em inglês (`checar --detalhe --janela mes`): a versão mais antiga é a origem, e o título vem dela. Rode `canal` na origem: 3 vídeos ou mais acima da mediana com o mesmo jeito de título = formato provado; senão, é tema quente (aposta de um vídeo).
4. **Conferir o título e a concorrência no idioma do canal: agente `paises`** (dono, 10/12/2026). Mande ao agente, em segundo plano e numa passada, os ids das origens que sobraram e o comando `node motor.mjs garimpo paises <id> --linguas <idioma do canal, 2 letras>`. Para cada origem:
   - o agente traduz o título como iria ao ar e escreve 3 buscas curtas;
   - o código busca, também o título inteiro, marca cada resultado (≈ título parecido, + do tema, · fora, x outra língua ou o original dublado) e dá a nota de concorrência do tema (baixa, média, alta);
   - o agente decide cada ≈, e o código confere as decisões.
   O resultado fica em `pautas/garimpo/paises/<id>/paises.md`, com o título traduzido, as buscas e o link de cada cópia ou ≈ descartado.
   - Mesmo título traduzido já publicado: 🔴 tomado. Tema com título bem diferente, ou nada: 🟢 livre.
   - Livre com concorrência alta: 🟡, diga quantos vídeos do tema e o maior. Regra do dono (09/12/2026): mirar onde o título não foi feito e a concorrência é pequena.
5. **Capas** das pautas que sobraram, com `capas` e Read.
6. **Ranquear de 3 a 5:** livres primeiro, depois a concorrência (baixa na frente), a força na origem, a idade e quanto o dado do país muda o vídeo. Variedade de assunto (10/12/2026): o YouTube olha o canal inteiro, e muitos vídeos seguidos do mesmo assunto parecem fábrica. Se os últimos vídeos e a fila já têm 2 do mesmo assunto, a pauta do mesmo assunto vai para depois de uma diferente (`node motor.mjs variedade` mostra as palavras de título que se repetem). Na dúvida entre duas, `garimpo mecanismos` na origem (e nos canais do mesmo nicho) mostra as palavras que puxam views ali: a pauta com o mecanismo forte vai na frente.
7. **Lacunas da pauta escolhida:** quando o dono escolher, siga a seção abaixo antes de passar para a `produzir`.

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
   - **Título:** nosso, numa fórmula de título já provada no nicho (a do hit, ou outra que o `garimpo canal` e o `mecanismos` da origem mostrem). Nunca fórmula inventada, nem um título que já existe com uma palavra trocada.
   - **Inédito:** `checar` no idioma do canal, como qualquer pauta.
   - **Na fila:** logo depois da pauta-mãe, com "sequência de #n" no Estado e a pergunta que cada uma deixa.
5. **No chat:** a promessa, o que não cumpriu, as 2 a 4 pautas da sequência (título, a pergunta que responde, a que deixa) e o link do hit por extenso. O dono escolhe quais entram.

## Saída

Grave em `pautas/AAAA-MM-DD.md`: melhor pauta numa frase, tabela (título no idioma · origem com link · views, razão e idade · 🟢/🔴) e, para cada pauta, origem, caminho (cópia de quem), formato, buscas feitas, dado do país e jeito da capa. Todo vídeo e canal com link montado dos ids que os comandos devolvem; nunca chute link. As 🟢 entram em `pautas/fila.md`.

No chat, mande a melhor pauta, a tabela e o link do arquivo, e pergunte qual vira proposta. **Regra do dono (27/11/2026): cada pauta vai no chat com o link do vídeo gringo que vamos modelar** (`https://www.youtube.com/watch?v=…`, por extenso, na própria linha da pauta), e com o link da cópia ou da versão de outro país quando citar uma. A proposta segue na skill `produzir`.

## Ajustar

Outro assunto: mexa em `pautas/garimpo/config.json` (nichos e buscas em inglês, views mínimas, razão mínima, duração, tamanho máximo do canal, palavras e canais excluídos) e avise o que mudou. Cada busca a mais soma uns 20 s à rodada.
