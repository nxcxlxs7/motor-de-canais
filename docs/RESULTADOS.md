# O registro de testes do canal (`resultados.json`)

O que cada vídeo mudou de propósito e quantas views fez depois. Serve para uma coisa só: na hora de escolher a próxima pauta, repetir o que rendeu e parar o que não rendeu, em vez de lembrar de cabeça.

## O teste de um vídeo

Um vídeo que testa algo muda **uma peça só** em relação aos que o canal já fez. Com duas, não dá para saber qual fez a diferença.

| `peca` | O que muda | Exemplo |
|---|---|---|
| `assunto` | o tema ou o subtema | "primeiro vídeo sobre netos" |
| `roteiro` | a estrutura (a do modelo, a ordem, contar uma história no lugar de uma lista) | "a história de um casal, não uma lista" |
| `duracao` | o tamanho do vídeo | "25 min em vez de 16" |
| `titulo` | a fórmula do título | "começa pelo número" |
| `capa` | o desenho ou o texto da capa | "sem rosto, só o objeto" |

Vai no `videos/<vídeo>/pauta.json`:

```json
"teste": {"peca": "duracao", "mudou": "25 min em vez de 16"}
```

Quando o vídeo repete uma mudança já testada, escreva o `mudou` com as mesmas palavras: é por elas que o placar junta os dois.

`"teste": null` quando o vídeo não testa nada, só repete o que rende. Os dois são respostas boas; o campo faltando é que não diz nada (o `conferir` mostra em "não medido", sem travar).

## Os comandos (da pasta do canal)

```
node motor.mjs resultados                         lê as views do canal (no máximo uma vez a cada 20 h) e mostra o placar
node motor.mjs resultados --sem-rede              só mostra, sem ler
node motor.mjs resultados anotar <vídeo> capa "sem rosto"     o teste de um vídeo que já foi publicado ("nenhum": não testou)
node motor.mjs resultados studio <vídeo> --cliques 5,8 --minutos 6:20     o que só o YouTube Studio mostra
    também --curva "0:30=69 1:00=59 1:30=54 2:00=52 metade=40" --views 43400 --inscritos 35 --likes 165 --comentarios 9 (docs/RETENCAO.md)
node motor.mjs agendar --leitura --instalar       a leitura sozinha, todo dia (Agendador do Windows)
```

## Como o resultado é medido

- **Na mesma idade.** O YouTube só mostra as views de agora, e vídeo novo sempre parece pior que vídeo antigo. Por isso cada leitura fica guardada com a hora, e a comparação é aos 2, 7 e 28 dias de cada vídeo.
- **As views daquele dia** saem da leitura de antes e da de depois, em linha reta, se as duas estiverem perto (até metade do prazo: para os 2 dias, entre 1 e 3). Sem elas, o placar mostra "—". Nunca é chute.
- **Contra os vizinhos:** a mediana dos 10 vídeos do canal publicados mais perto deste, com pelo menos 5 na mesma idade. Rendeu: 2× ou mais, e acima de 3 em cada 4 deles. Fraco: 0,5× ou menos, e abaixo de 3 em cada 4. O resto é igual aos outros. O segundo corte existe porque em canal de altos e baixos quase metade dos vídeos passa de 2× a mediana sem mudar nada. Os cortes são escolha do motor, não uma medida do YouTube.
- **Quando vira regra:** com 2 vídeos que renderam com a mesma mudança, e nenhum fraco, o placar sugere propor ao dono. Um só pode ser sorte, e duas mudanças diferentes na mesma peça (dois assuntos novos, por exemplo) não provam uma à outra.

**No começo, tudo é "cedo para dizer".** O que já estava no ar entra com as views de hoje, mas ninguém leu as de 2 e 7 dias. Enquanto isso, o placar mostra quantas vezes o vídeo faz a mediana dos outros, de todas as idades, que é uma conta grosseira.

## O que não é medido

- Cliques na capa, minutos por visualização, curva de retenção, inscritos por vídeo e faturamento: só o Studio, e só entram se alguém os escrever (o faturamento não entra).
- As views vêm arredondadas da lista do canal ("64 mil"), e o número público pode estar atrás do que o Studio mostra.
- Por que rendeu. O teste diz o que mudou de propósito; feriado, notícia e a época do ano mudam junto.

## O que fica guardado

`<canal>/resultados.json`, só texto: de cada vídeo, o título, o link, o modelo, a duração, o teste e as leituras (uns 10 KB com 26 vídeos e uma leitura; cada leitura diária soma uns 2 KB, e depois de 35 dias só a última de cada vídeo fica). É do canal: o `apagar-sobras` não mexe nele. O que o vídeo fez entra no fim do render e, se faltar, no `apagar-sobras`, antes de o roteiro sair.
