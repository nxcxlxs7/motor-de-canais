# A estrutura do modelo no nosso roteiro

O vídeo modelado estourou por dois motivos: o tema e o jeito de contar. O título traduzido traz o tema. Este arquivo cuida do jeito de contar: o que o modelo faz, e em que momento, para a pessoa não sair.

Vem a **estrutura**, nunca a **frase**. O texto é nosso, escrito do zero, com fatos do país do canal (`docs/DIRETRIZES.md` §2). Traduzir o roteiro do modelo é o que o YouTube chama de conteúdo reutilizado.

## De onde veio

Em 14/12/2026, o dono de um canal em francês contou que a retenção estava fraca. A maioria ainda assistia aos 30 segundos; a perda acontecia no meio. Comparamos nove vídeos do canal com os nove modelos:

| Média por vídeo | Nosso | Modelo |
|---|---|---|
| números por minuto | 6,2 | 5,0 |
| "você" por minuto | 1,9 | 4,9 |
| ressalvas no vídeo | 3,0 | 0,6 |
| palavras por minuto | 149 | 172 |

É uma contagem de palavras em línguas diferentes: mostra onde olhar, não prova a causa. Num deles, a comparação por pontos achou o que faltava: o modelo faz duas chamadas no meio ("o próximo motivo é o que separa casais", "antes do primeiro lugar…") e o nosso não tinha nenhuma.

## O passo a passo

1. **`node motor.mjs <vídeo> modelo`** baixa o vídeo do `pauta.json` e grava `modelo.txt` (a fala, com o minuto) e `modelo-dados.json` (duração, língua, capítulos e os trechos que o público mais repetiu).
2. **`estrutura.json`**: leia o `modelo.txt` inteiro e escreva o mapa (abaixo).
3. **`node motor.mjs <vídeo> estrutura`** confere o mapa, antes de existir roteiro.
4. **O roteiro** segue o mapa. Cada bloco diz que ponto ele traz.
5. **`node motor.mjs <vídeo> estrutura`** de novo mostra os dois lado a lado: o que falta, o que saiu do lugar, o maior trecho parado e o jeito de falar. O `conferir` cobra o mesmo antes da voz.

## O mapa: `estrutura.json`

```json
{
  "formula": "Contagem de cinco a um; cada motivo é uma cena com um casal, e antes de cada um vem o aviso de que o próximo é pior.",
  "pontos": [
    {"id": "venda", "em": 0, "funcao": "gancho", "oQue": "uma venda absurda, com o trator de brinde", "prende": "o número estranho pede explicação"},
    {"id": "contagem", "em": 60, "funcao": "promessa", "oQue": "cinco motivos, o pior no fim", "prende": "só sabe o primeiro lugar quem ficar"},
    {"id": "terreno", "em": 125, "funcao": "item", "oQue": "motivo 5: o terreno vira trabalho", "prende": "começa no paraíso e piora"},
    {"id": "mao-de-obra", "em": 214, "funcao": "virada", "oQue": "e não adianta contratar", "prende": "derruba a saída que a pessoa pensou"},
    {"id": "patrocinio", "em": 300, "funcao": "contexto", "oQue": "uma marca de ferramentas", "prende": "nada: é anúncio", "fora": "o canal não tem patrocinador"}
  ],
  "promessas": [
    {"id": "numero1", "oQue": "a conta que pega quase todos", "abre": 65, "fecha": 765}
  ],
  "nossos": [
    {"id": "lei-daqui", "funcao": "prova", "oQue": "a regra que só existe no nosso país"}
  ]
}
```

- **`formula`**: em uma linha, como o modelo leva a pessoa até o fim.
- **`pontos`**: na ordem do modelo, com `em` em segundos do modelo. No mínimo um a cada 2 minutos e meio, e nunca menos de 5 (3, num vídeo de até 3 minutos). O primeiro é o gancho. `prende` é o principal: por que a pessoa fica ali?
- **`promessas`**: o que o modelo deixa em aberto, quando abre e quando paga.
- **`fora`**: o motivo de um ponto não entrar no nosso. Vale para no máximo um terço deles, e nunca para o gancho nem para uma promessa (muda o assunto, a função fica).
- **`mudou`**: o motivo de um ponto estar fora da ordem do modelo.
- **`nossos`** (opcional): pontos que o modelo não tem.

Escreva com as suas palavras. Cinco palavras seguidas iguais às do `modelo.txt` já são recusadas.

| Função | O que o trecho faz |
|---|---|
| `gancho` | a primeira cena ou frase, que faz parar |
| `promessa` | o que a pessoa vai saber se ficar (também as chamadas do meio: "o próximo é o pior") |
| `aviso` | ressalva, "isto não é conselho", de onde vêm os números |
| `contexto` | o que é preciso saber para seguir |
| `personagem` | a pessoa (ou o bicho, o lugar) que a história segue |
| `item` | um passo da lista ou do dia: o próximo da série |
| `virada` | o que contraria o que a pessoa achava |
| `prova` | a conta, o documento, o caso real que convence |
| `detalhe` | a coisa concreta que faz ver a cena |
| `custo` | o que se perde, quanto custa, o risco |
| `resposta` | paga uma promessa |
| `solucao` | o que a pessoa pode fazer |
| `pedido` | inscrição, comentário, like |
| `fecho` | a última ideia, a imagem que volta |

`aviso` e `pedido` entram no mapa, mas ninguém cobra: o lugar do pedido é o do CTA do canal, e a ressalva depende do nosso assunto.

**Trechos mais repetidos:** é o gráfico que o YouTube mostra na barra do vídeo. Só aparece em vídeo com muitas views (nos que medimos, de umas 200 mil para cima). O pico costuma vir logo depois do que fez a pessoa voltar; o trecho anotado começa 25 segundos antes. Dê um ponto do mapa a cada pico e diga em `prende` o que há ali.

## No roteiro

```json
{"id": "b2", "ponto": "contagem", "abre": "numero1", "texto": "…"},
{"id": "b14", "ponto": "imposto", "fecha": "numero1", "texto": "…"}
```

- **`ponto`**: o ponto que o bloco traz (ou uma lista, se ele traz dois). Vários blocos podem trazer o mesmo.
- **`abre`** e **`fecha`**: o `id` da promessa (ou uma lista deles). Pode ser uma promessa que o modelo não tem.

O `compilar` e a narração ignoram os três campos: marcar um bloco não gera a voz de novo.

## O que bloqueia e o que avisa

| Pendência (o `conferir` não libera a voz) | Aviso (olhe e decida) |
|---|---|
| mapa incompleto, ou com frase do modelo | ponto a mais de 15% do lugar dele no modelo |
| ponto do modelo sem bloco e sem motivo em `fora` | mais de 25% da fala fora dos pontos do modelo |
| ponto fora da ordem sem motivo em `mudou` | promessa do modelo sem par no nosso |
| nenhuma promessa aberta nos primeiros 90 s | números por minuto acima de 1,4 vez o modelo |
| promessa sem resposta | "você" abaixo da metade do modelo |
| trecho sem virar maior que 2:30 e que 1,25 vez o maior do modelo | mais de 2 ressalvas, ou ressalva no primeiro minuto |

"Virar" é começar um ponto (menos `contexto`, `aviso` e `pedido`) ou abrir ou pagar uma promessa.

Como resolver cada aviso do jeito de falar:

- **Números:** na fala fica o que muda a história. Os outros vão para a tela (`numero`, `cifra`, `barras`). "Segundo o instituto tal" também fica melhor na tela.
- **"Você":** ponha a pessoa na cena ("abra a sua conta de luz"), em vez de contar o que o órgão mediu.
- **Ressalva:** a honestidade continua. Uma frase só, depois do primeiro minuto, ou escrita na tela. "Ninguém publica esse número" não precisa ser dito: o espectador não perguntou.

## O que não é medido

- Se o bloco faz mesmo o que o ponto diz. Só lendo.
- Tradução do modelo para outra língua.
- O jeito de falar em língua sem lista de palavras (há listas para português, inglês, espanhol, francês, alemão e italiano). Em italiano, espanhol e português, o "você" costuma ficar escondido no verbo, e a contagem não vale.
- A retenção. Ela sai no YouTube Studio alguns dias depois de publicar. Para comparar, o render grava na memória do canal (`variedade.json` › `blocos`) o ponto e o segundo de cada bloco: o `apagar-sobras` tira o roteiro, mas a memória fica.

## Vídeo que já estava em andamento

O que passou no `conferir` antes da 0.2.13, ou já foi narrado com a voz do canal, segue sem esta regra: refazer a estrutura pediria narrar de novo. Se a pasta tiver um `estrutura.json`, a regra vale.
