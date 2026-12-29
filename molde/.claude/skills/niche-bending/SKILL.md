---
name: niche-bending
description: Use quando ele quiser levar um formato ou um hit gringo para outro país ou língua (niche bending), a partir de um canal que ele citar ou dos hits do garimpo. Versão grátis da skill da TubeLab, roda com o garimpo do motor (yt-dlp), sem o MCP pago.
license: MIT
metadata:
  adaptado_de: "niche-bending v5.1, TubeLab (github.com/TubeLabHQ/youtube-research-skills), licença MIT"
  mudanca: "troca o MCP pago da TubeLab pelo garimpo (yt-dlp); tudo em pt-BR; regras dos canais de modelagem"
---

# Niche bending (versão do garimpo)

## O que é

Um nicho é um mercado mais um formato. O mercado é o que o público quer ver (carros, aviação, dinheiro). O formato é o pacote que se repete: o padrão do título, o jeito da capa e a estrutura, como "Why {coisa} {fato estranho}". Dobrar o nicho é levar um formato que estourou num mercado para outro país ou outra língua. O conteúdo é novo e o formato já foi provado. Nunca inventar um nicho.

**As três partes do título (19/12/2026; corrigidas em 21/12/2026):** **tema**, o assunto principal com o lugar ou a época quando o título diz ("a vida na Idade Média", "os aposentados na Alemanha"); **subtema**, a ideia que o título promete, numa palavra (higiene, durabilidade, descoberta); **fórmula**, o que sobra: a ordem das peças da frase, com as lacunas. Num formato que se repete, o tema e a fórmula ficam e o subtema muda. A explicação inteira está na skill `pautas`, seção "Tema, subtema e fórmula".

Na nossa ideia de canal, a dobra vale de dois jeitos:
- **Formato:** o canal de origem repetiu o padrão em 3 vídeos ou mais acima da mediana dele. É a dobra da TubeLab.
- **Tema quente:** um hit só, da semana, que vale pela pressa. As fazendas de clone chegam em 4 a 9 dias. É aposta de um vídeo e precisa dizer isso.

**Regra da casa:** a versão no destino troca os dados pelos do país (preços, leis, lugares, marcas, órgãos do governo). Tradução pura não tem valor: o YouTube já dubla o original e as fazendas já traduzem. O piloto do leilão francês (encheres-domaine.gouv.fr) é o exemplo.

**O que não temos sem a TubeLab:** estimativa de receita e de audiência, e a busca no índice inteiro do YouTube. Dizer isso no relatório em vez de chutar.

## Ferramentas (todas grátis)

Rodar da pasta do canal:

```
node motor.mjs garimpo novos ["<busca>" ...]
node motor.mjs garimpo canal <@handle | id | link> --n 120
node motor.mjs garimpo checar "<busca 1>" "<busca 2>" --detalhe --janela ano [--original <id do canal de origem>]
node motor.mjs garimpo paises <id do hit> --linguas <destinos, ex.: de,fr-CH,en-IE>
node motor.mjs garimpo capas <arquivo.jpg no scratchpad> <id> <id> ...
```

- **`novos`:** canais gringos novos para modelar (até 30 dias, pelo vídeo longo mais antigo, com a data exata quando o YouTube só diz "1 month ago") com vídeos de 50 mil+ views no último mês, achados pelas buscas dadas ou pelas de `pautas/garimpo/config.json`. De cada canal: idade, vídeos por semana, estouros (50 mil+, com o ritmo em views por dia: **rápido**, 50 mil em até 10 dias; **lento**; ou **subindo**, menos de 50 mil mas com até 7 dias e no ritmo), a marca **público mais velho** (títulos que falam de idade e aposentadoria, ou comentários que dizem a idade), a marca **acertou agora** (os estouros são os vídeos mais novos e os de antes ficaram parados) e o veredito do canal inteiro: **consistente** (3 estouros ou mais, ou 2 em até 6 vídeos), **promissor** (2), **cedo para dizer** (1 rápido em menos de 10 vídeos), **de olho** (1 lento, ou que não puxou os vídeos seguintes: não se modela, vai para a vigia), **um estouro só** (1 em 10 vídeos ou mais: posta muito e acertou uma vez, difícil de modelar). Os de um estouro só entram na vigia (`pautas/garimpo/vigia.json`), que o `rodar` e o `garimpo vigia` releem. Grava `pautas/garimpo/relatorios/AAAA-MM-DD-novos.md` e `.json`. Leva de 5 a 15 min (em segundo plano).
- **`canal`:** os vídeos longos recentes do canal, em ordem de razão (views ÷ mediana dos outros vídeos dele), com idade e duração. Leva uns 2 s.
- **`checar --detalhe`:** busca no YouTube já escrita na língua de destino. Para cada resultado, mostra views, razão do vídeo no próprio canal, inscritos e idade. Leva uns 30 s por busca.
  - **`+30 v`:** o vídeo não está entre os 30 mais recentes do canal, ou seja, é mais antigo.
  - **Título em inglês:** a interface vai em inglês para as views virem certas, e o YouTube traduz o título de alguns vídeos. O canal continua sendo da língua dele.
- **`paises`:** a versão de um hit em cada país de destino, com o agente `paises` (o agente traduz, decide cada título parecido e diz de que país ele fala; o código busca, confere as decisões e diz que países estão livres). Conta o país, não só a língua (regra do dono, 17/12/2026): a versão da Alemanha não tira a Áustria, e um hit americano pode virar a versão irlandesa, em inglês. `de` é a Alemanha, `de-AT` a Áustria; a lista está em motor/garimpo/linguas.json. Resultado em `pautas/garimpo/paises/<id>/paises.md`: 🟢 livre, 🟡 livre com cópia sobre outro país (ele decide) ou 🔴 tomado, concorrência e RPM, com os links.
- **`capas`:** junta as capas numa folha só. Abrir o arquivo com Read para ver.
- **Relatórios do garimpo:** `pautas/garimpo/relatorios/AAAA-MM-DD.json` tem os hits do dia, com canal, razão, views e idade.

## Passo a passo

1. **Escopo.** Começar pelo canal que ele citar. Sem canal, usar o relatório mais recente do garimpo. Se ele citar um destino, dobrar para ele primeiro. Sem destino, o canal já tem o idioma dele (canal.json › idioma); para escolher idioma de canal novo, `garimpo paises <id>` sem `--linguas` confere e ordena todos (30 países em 17 línguas, motor/garimpo/linguas.json): livre primeiro; entre os livres, a nota, o RPM dividido pela concorrência (os canais do nicho na língua do país).
2. **Ler o canal** com `canal --n 120`. Achar de 1 a 3 formatos por trás dos melhores vídeos pela razão:
   - a fórmula: o padrão do título com as lacunas marcadas;
   - o tema que se repete e os subtemas que já estouraram, cada um com o link do vídeo;
   - jeito da capa;
   - duração.
   Um formato precisa de 3 vídeos ou mais acima da mediana do canal. Canal com menos de 10 vídeos quase nunca prova formato: tratar o hit como tema quente.
   **Mecanismos:** `garimpo mecanismos @origem --n 200` conta as palavras e expressões que se repetem nos títulos e quanto os vídeos com elas fazem sobre a mediana (um avião, um objeto, um povo: "P-51 Mustang", "American soldiers"). As fortes entram na dobra; as muito usadas com razão baixa mostram onde o canal insiste sem retorno.
   **A frase ainda rende? (28/12/2026)** Um formato que todo mundo copiou passa a render menos que o normal. Compare, na lista do `canal`, a razão dos vídeos deste mês com a dos antigos no mesmo molde, e o mesmo em outros canais (`checar "<a frase, sem o assunto>" --detalhe --janela mes`). Se só os antigos têm views, diga que cansou na origem. No destino ela pode ser nova: isso não foi medido (`<motor>/docs/TITULOS-E-CAPAS.md`).
   **Achar a origem de verdade:** buscar o padrão do título em inglês com `checar --detalhe --janela mes`. O hit do garimpo pode ser só uma cópia: no teste de 24/11, o hit dos EUA veio de um canal canadense 8 dias antes, com a mesma capa. Contar quantos países o formato já pegou e em quantos dias.
3. **Sem canal citado.** Rodar `garimpo novos` (regra do dono, 10/12/2026: modelar canal novo, de ~1 mês, com estouros recentes de 50 mil+, avaliado inteiro). Pegar os consistentes e os promissores que o motor consegue fazer, com preferência pelos marcados "público mais velho" (regra do dono, 10/12/2026: fisga mais fácil, assiste até o fim e comenta; preferência, não filtro), e ler cada um como no passo 2. Um estouro só em canal que posta muito não serve de modelo, nem o "de olho" (regra do dono, 10/12/2026: "um único vídeo de 3 semanas bateu 50k e o restante no máximo 100 views, não é bom para modelar, mas podemos ficar de olho"); canais novos do mesmo nicho servem de pauta. Os da vigia que acertaram de novo (no fim do relatório do `rodar`) entram como candidatos. Sem nenhum consistente, dizer isso e mostrar os promissores.
4. **Olhar as capas** de todo vídeo usado, com `capas` e Read. Dizer se alguma não carregou.
5. **Dobrar** cada formato para mercados onde a promessa continua fazendo sentido e o público é grande. Mercado novo é outro país ou outra língua, não um assunto vizinho. Dizer qual dado local faz a versão valer mais que a dublagem.
   - **Do mundo ou de um país** (dono, 21/12/2026): o assunto que é igual em todo país (bicho, carro, produto) vai traduzido; o que é de um país (a marca, a loja, o órgão, a lei, o lugar) troca a peça pela do destino, de preferência a que já provou views lá. Só com uma fonte que conte o caso no destino; sem ela, a dobra não vale. Detalhes na skill `pautas`, seção "Tema, subtema e fórmula".
   - **Assunto de outro nicho** no tema de um canal que já existe não é dobra: é o transplante de subtema, na skill `pautas`.
6. **Conferir as 3 melhores dobras.** Dobra que leva um hit (um título para traduzir): o agente `paises`, em segundo plano, com `node motor.mjs garimpo paises <id> --linguas <destinos>`, um hit depois do outro. Dobra de formato, sem um título pronto: `checar --detalhe --janela ano --lingua <destino> --titulo "<título traduzido>"` na língua do destino:
   - **Buscas:** 2 a 4 buscas curtas, de 2 a 5 palavras-chave cada, cada uma dizendo a promessa com outras palavras (ex.: "voitures invendues", "parking voitures neuves"). Frase longa traz lixo, como novela chinesa e jogos.
   - **Canal de origem:** passar `--original <id>` para marcar a dublagem automática dele. Ela não conta como concorrente, mas mostra que o público do destino já viu a ideia.
   - **Contagem:** contar só os resultados com a mesma promessa, porque a busca sempre devolve 20. O código já marca cada um (≈ título parecido, + do tema, · fora, x outra língua ou o original dublado) e dá a nota de concorrência (baixa, média, alta); confira as marcas, porque são pelas palavras do título.
   - **Fazenda de clone:** é um canal pequeno (até ~10 mil inscritos), com título traduzido do gringo e publicado dias depois do original. Fazenda com razão alta no destino quer dizer que o tema já foi pego.
   - **Status, pela legenda do ranking:** se a dobra estiver lotada, descartar ou dobrar mais (outro país, outro recorte com dado local). Dizer quais dobras ficaram sem conferir.
7. **Ranquear de 4 a 6 dobras** pela força do formato na origem, concorrência no destino (pouca na frente; regra do dono, 09/12/2026), tamanho do mercado, quão cedo a dobra está e quanto o dado local pesa. Poucas dobras fortes valem mais que seis forçadas.

## Saída

Gravar em `pautas/bending/AAAA-MM-DD-<canal ou tema>.md` e mandar no chat só o resumo (a melhor dobra e o ranking), com o link do arquivo.

```markdown
# 🔀 Niche bending: {[canal](link), ou "hits do garimpo de {data}"}

- **Melhor dobra:** {uma frase, com números}
- **Origem:** {o canal (inscritos, mediana, quantos vídeos lidos) ou quantos canais do garimpo foram lidos}
- **Sem TubeLab:** sem estimativa de receita e de audiência; busca só pelas palavras listadas abaixo.

## 🏆 Ranking
🟢 aberto: ninguém achado · 🟡 provado e cedo: 1 ou 2 canais pequenos com razão forte, o melhor caso · 🔴 lotado: vários canais ou fazendas de clone · ⚪ não conferido. Potencial é julgamento: Alto, Médio ou Baixo.

| # | Dobra | Formato | Mercado novo | Status | Potencial |
|---|---|---|---|---|---|
| 1 | {nome} | "{padrão do título}" | {mercado e língua} | {🟢, 🟡, 🔴 ou ⚪} | {Alto, Médio ou Baixo} |

## 🔀 Dobras

### 1. {Nome da dobra}

**Nicho:** [{canal de origem}]({link}) · {mercado} · {formato ou tema quente}

[![](https://i.ytimg.com/vi/{id}/mqdefault.jpg)](https://www.youtube.com/watch?v={id}) {até 3 capas na mesma linha}

⬇️ **Dobra:** {mercado novo e a língua}

{Só quando alguém já faz no destino: até 3 capas dele, na mesma linha.}

- **Formato:** "{fórmula, com as lacunas}" · {capa em poucas palavras} · {duração de costume}
- **Tema e subtemas:** {o tema que se repete} · {subtema}: [{título}]({link}) · {subtema}: [{título}]({link})
- **Prova na origem:** {n} vídeos usam o formato · melhor: [{título}]({link}) · {views, razão, idade}
- **Por que esse mercado:** {uma frase}
- **Dado local:** {o que muda no destino: preço, lei, lugar, órgão, marca; e a fonte oficial, se já souber}
- **Já existe lá:** {"ninguém achado", ou [canal](link) · [título](link) · views, razão, inscritos, idade, ou "lotado" com quem}
- **Buscas feitas:** "{busca}" · "{busca}"
- **Primeiros títulos:** "{título traduzido}" ([original]({link})) · "{título}" ([original]({link})) · "{título}" ([original]({link}))
- **Capa:** {a frase e o gatilho dela, o que manter do jeito da capa e o que trocar; se o assunto é de um país, a peça do lugar (marca, loja, placa, dinheiro) e a que entra no destino}
```

- **Tamanho e texto:** cerca de 1.000 palavras, de 4 a 6 dobras, a melhor primeiro. Frases curtas e completas, sem abreviar.
- **Itens de lista:** um fato cada, com menos de 25 palavras (fora citações e títulos literais). Sem seções extras.
- **Se passar do tamanho:** cortar dobras inteiras, nunca a prova.
- **Links:** todo vídeo e canal citado leva link, montado com os ids e handles que os comandos devolvem. Nunca chutar link.

## Armadilhas

- **Formato sem repetição:** não construir formato em cima de hit que a origem nunca repetiu. Um vídeo de sorte prova o tema, não o formato.
- **Cópia:** não copiar título, arte, personagem nem nome da origem. Manter só a estrutura, senão o canal vira cópia (e corre o risco de "conteúdo reutilizado" do YouTube).
- **Promessa que quebra:** não dobrar para um mercado onde ela não faz sentido. "Carros parados no deserto" só funciona onde houver o pátio de verdade, com dado local.
- **"Aberto" sem prova:** não chamar de aberto sem dizer o que foi buscado. Resultado vazio pode ser palavra errada: tentar outras palavras antes.
- **Views truncadas:** as views das buscas só vêm certas com a interface em inglês, e o script já faz assim. Não trocar `lang`.
- **Pressa:** nada de publicar ou programar por esta skill. Ela só pesquisa e propõe; a escolha é dele.
