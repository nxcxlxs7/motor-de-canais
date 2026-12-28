# Retenção e CTA: a receita de cada canal

O que faz a pessoa ficar, se inscrever, dar like e comentar muda de nicho para nicho. Este arquivo diz **como descobrir** isso num canal; a resposta de cada um fica no `referencias/receita.md` dele.

**Nenhum número passa de um canal para outro.** O minuto do pedido, a altura do like e o jeito de abrir saem do que a concorrência daquele nicho faz e do que o Studio daquele canal mostra.

## De onde veio

Em 28/12/2026, o dono de um canal em italiano pediu para entender por que a retenção era baixa e quase ninguém se inscrevia. Lemos a fala inteira de 14 vídeos dos canais modelados e a curva de 6 vídeos nossos no Studio. Duas suspeitas caíram: os vídeos fracos não perdiam mais gente na abertura (faltou alcance), e o pedido no meio, que parecia inofensivo, custava alguns pontos da curva. Sem os números, a receita teria consertado a coisa errada. Ele pediu o mesmo nos outros canais, cada um pelo seu nicho, e em todo canal novo.

## O passo a passo

### 1. Ler os concorrentes

De 6 a 14 vídeos que estouraram, dos canais modelados e de outros do mesmo nicho, na língua que for. Para cada um, com intervalo de uns 20 segundos entre as consultas (o YouTube recusa quem pede demais):

```
node motor.mjs garimpo legenda <id> --saida pautas/estudo/<id>-legenda.txt
node motor.mjs garimpo comentarios <id> --n 60 --saida pautas/estudo/<id>-comentarios.txt
node motor.mjs receita ler pautas/estudo --saida pautas/estudo/pedidos.md
```

O `receita ler` mostra a abertura, o minuto e a frase de cada pedido, o fecho e o comentário fixado. Ele acha palavras, não entende o texto: leia cada achado antes de contar. Num canal novo, as falas são as do `garimpo modelo`, e o comando é `node bin/receita.mjs ler <pasta>`, da pasta do motor.

Anote de cada um, com as suas palavras:
- **a abertura:** o que está na primeira frase, e em que segundo o título se cumpre;
- **a primeira prova ou surpresa**, e a pergunta que fica aberta;
- **inscrição, like e comentário:** o minuto, a frase e, principalmente, **a que o pedido está preso** (uma promessa que vem a seguir, uma pergunta sobre a vida de quem assiste, ou nada);
- **o fecho:** agradece? puxa o próximo vídeo? termina numa frase da história?
- **a pergunta fixada** nos comentários, se há.

O que aparece na maioria é o costume do nicho. O que só um faz é ideia, não regra.

### 2. Ler o nosso canal no Studio

Com 5 vídeos ou mais de 7 dias no ar. Em cada vídeo, Estatísticas › Engajamento: quantos por cento ainda assistem a 0:30, 1:00, 1:30, 2:00 e na metade, e o tempo médio; em Público e Visão geral, os inscritos, os likes e os comentários que ele trouxe. Anote:

```
node motor.mjs resultados studio <vídeo> --cliques 5,8 --minutos 6:20 --curva "0:30=69 1:00=59 1:30=54 2:00=52 metade=40" --views 43400 --inscritos 35 --likes 165 --comentarios 9
node motor.mjs receita
```

O `receita` mostra tudo lado a lado, por mil views, e em que altura os nossos vídeos pedem. Anote também onde a curva cai de repente e o que a fala dizia ali.

Como ler sem se enganar:
- **Compare vídeos de views parecidas.** Quando o YouTube mostra o vídeo para muita gente nova, a parte que fica no começo diminui. Um vídeo de 40 mil views com 60% pode estar melhor que um de 500 com 75%.
- **Vídeo fraco com boa retenção** não tem problema de roteiro: olhe a capa (cliques) e o assunto.
- **Queda pequena e seca, sempre na mesma altura,** pode ser anúncio, não a fala.
- **Um vídeo só não prova nada.** O assunto pesa tanto quanto o pedido.

### 3. Comparar e escrever a receita

No `referencias/receita.md`, com o estado no topo (`hipótese` ou `com os números do canal`) e a data. A receita é uma tabela por tempo: quando, o que entra, e se está **provado** (nos números do canal), se é **costume do nicho** (a maioria dos concorrentes faz) ou se é **hipótese** (ideia nossa). Ela responde:

| Pergunta | De onde sai |
|---|---|
| O que está na primeira frase | as aberturas dos que estouraram |
| O que segura até o trecho em que a curva para de cair | a nossa curva |
| Quando pedir a inscrição, e presa a quê | o costume do nicho e o ponto em que a nossa curva já se firmou |
| Quando pedir o like, ou se não vale pedir | o costume do nicho |
| Que pergunta pedir nos comentários, e onde | o costume do nicho e os comentários dos nossos |
| Como fechar | os fechos do nicho |

Um pedido por vez: cada um pede uma ação diferente. E curto, porque a curva cai em volta dele.

**Canal novo não tem Studio.** A primeira receita sai só dos concorrentes, com o estado `hipótese`. Com 5 vídeos de 7 dias ou mais no ar, o `estado` e o `resultados` lembram de refazê-la.

### 4. O dono decide ✋

Mostre a ele, em poucas linhas: o que os concorrentes fazem, o que o nosso faz e o que muda. Título e frase estrangeiros vão com a tradução. Mudar o `cta` do canal (`canal.json`) é decisão dele. Aprovada, a receita vira uma linha nas "Regras do canal" do `CLAUDE.md`, com a data e a partir de que vídeo vale.

### 5. Testar

- Vale para os próximos roteiros. O que já foi narrado, renderizado, programado ou publicado fica como está.
- O `teste` do `pauta.json` diz a mudança com as mesmas palavras em todos os vídeos que a seguem: `{"peca": "roteiro", "mudou": "…"}` (`docs/RESULTADOS.md`).
- O `compilar` mostra em que minuto o narrador pede, para comparar com a receita.
- Uma semana depois de cada vídeo, anote a curva dele. Depois de 10, o `receita` lembra de comparar.

## O texto muda sempre

A receita diz o lugar e a função, nunca a frase. O pedido, a pergunta e o fecho são escritos de novo a cada vídeo, ligados ao assunto dele: frase fixa em vários vídeos é o que o YouTube chama de conteúdo repetitivo (`docs/DIRETRIZES.md` §2), e o `conferir` cobra.

## O comentário fixado

Se os concorrentes fixam uma pergunta, a receita pode pedir o mesmo: um fato do vídeo e a pergunta logo depois, no `publicacao.md`. Quem publica e fixa é o dono, ou a sessão com o OK dele. Serve também para os vídeos que já estão no ar.

## O que não é medido

- Se o pedido funcionou. A curva mostra quem saiu em volta dele; os inscritos podem ter vindo do assunto.
- O pedido dito sem nenhuma das palavras da lista, e o da etiqueta na tela.
- Língua sem lista. Há listas para português, inglês, espanhol, francês, alemão, italiano, coreano e japonês.
