# Títulos e capas: o que faz clicar, e o que já cansou

As regras de título e de capa que saíram de dois estudos do dono (24/12/2026), com os números de cada uma. As skills `pautas` e `produzir` trazem a regra curta; aqui está o porquê.

**O que foi medido:** 1.590 vídeos de 57 canais em inglês, quase todos de bicho e ciência, lidos em 22/12/2026. Só conta vídeo com 10 dias ou mais (1.462 capas). E 441 vídeos de 11 buscas sobre um hit e as cópias dele. "Vezes o normal" é views ÷ a mediana do canal; "dobrou" é 2 vezes o normal ou mais.

**O que vale para qualquer canal são as regras. As tabelas de frases, não:** elas são daquele nicho, em inglês, em dezembro de 2026. Em outro nicho, ou meses depois, meça de novo (seção "A frase ainda rende?").

## Título

O título traduzido do hit continua sendo a regra. O que está aqui serve para escolher entre os hits e para escrever os títulos que são nossos (sequência, transplante e troca de assunto).

1. **Copiar igual, na mesma língua, quase sempre morre.** De 38 cópias de um título que fez 8,2 milhões, 1 passou de 100 mil views, e 29 não chegaram a mil. De 14 cópias de outro, nenhuma. É por isso que o título precisa estar livre no país.
2. **Em outra língua, a ideia é nova.** O mesmo hit fez 2,4 milhões em espanhol, 644 mil em japonês num canal de 3 mil inscritos e 103 mil em árabe num canal de 919. São exemplos que deram certo; o estudo não contou os que falharam.
3. **Trocar o assunto só por outro com prova.** A frase fica, o assunto muda. Com um assunto que já tinha estourado naquele tipo de vídeo, 2 de 10 passaram de 100 mil (a melhor, 3,2 milhões). Com um que nunca tinha, 0 de 18 (a melhor, 2 mil). Mesmo com prova, a maioria não estoura: é aposta.
4. **O título deixa uma pergunta.** Ele conta o começo da história e esconde o fim. "Experimento mostra os bichos do fundo do mar" já conta tudo. "Cientistas soltaram uma vaca a 1.629 metros. Veja o que a comeu" deixa a pergunta. Cada pedaço faz um trabalho: quem fez (confiança), o que ninguém espera (surpresa), o número exato (prova) e o que falta saber (curiosidade).
5. **Um detalhe de verdade.** Um número, um lugar ou uma data que esteja na pesquisa.
6. **O vídeo cumpre, e logo.** O assunto do título aparece no começo da fala, e a resposta vem no vídeo. O YouTube proíbe título e capa que enganam [2801973].
7. **Varie a frase dos títulos do canal.** Tudo no mesmo molde cansa quem assiste e é o que o YouTube chama de conteúdo repetitivo (`DIRETRIZES.md` §1).

## A frase ainda rende?

Uma frase estoura, todo mundo copia, e ela passa a render menos que o normal. Antes de usar uma num título nosso, olhe os vídeos deste mês com ela, na língua do canal:

```
node motor.mjs garimpo checar "<a frase, sem o assunto>" --detalhe --janela mes
node motor.mjs garimpo checar "<a frase, sem o assunto>" --detalhe --janela ano
```

- **Rende:** os vídeos novos ainda fazem o normal do canal deles ou mais (razão perto de 1× ou acima).
- **Cansou:** só os antigos têm views, e os novos ficam abaixo do normal. O assunto pode continuar bom: troque a frase.
- **Sem resposta:** poucos vídeos novos com ela. Diga isso, em vez de concluir.
- **Título traduzido:** a prova é o próprio hit da semana. Se a frase está cansada em inglês e ninguém a usou na língua do canal, ela é nova para esse público; o estudo não mediu esse caso, então avise o dono e deixe com ele.

A frase da capa não aparece na busca. Para ela, junte numa folha as capas dos vídeos deste mês dos canais do nicho (`garimpo canal @x` dá os ids e a razão; `garimpo capas folha.jpg <id> <id> …`) e compare a frase das que dobraram com a das que não.

## Capa

1. **A capa provoca uma vontade: é o gatilho.** Comece pela capa que já deu certo (a do hit) e diga que vontade ela dá. O gatilho vem junto com a ideia do vídeo.
2. **O teste, numa pergunta: essa frase mexe com alguém que nunca viu o vídeo?** Se ela só faz sentido depois de assistir, é um fato seco ("Totalmente intacto"). É o que mais derruba: 14 de cada 100 dobraram, contra 28 na média.
3. **Escreva 2 ou 3 palavras.** 32 de cada 100 dobraram; sem nenhuma palavra, 21.
4. **A frase cansa dentro do canal.** Na 1ª vez, 2,2 vezes o normal; na 2ª, 1,4; da 3ª em diante, 0,9. Cansou: troque a frase e mantenha o gatilho ("não sabemos explicar" vira "por que nos poupa?").
5. **Frase que já passou por mais de um canal erra menos:** 43 de cada 100 dobraram, contra 25 da que apareceu uma vez. Ela só viajou porque funcionou antes; isso não garante o próximo.
6. **Cumpra no vídeo.** O perigo, a briga ou o recorde da capa têm de existir e aparecer.
7. **No desenho, o que ajudou:** a escrita na altura da cabeça do bicho (rendeu mais em 19 de 26 canais) e uma pessoa bem pequena, para dar tamanho (34 de cada 100, contra 27 sem ninguém).
8. **O que quase não mudou nada:** seta, círculo e o bicho encarando a câmera. Use quando apontam o que o texto diz, não para chamar mais.

### Os gatilhos (dezembro de 2026, canais em inglês de bicho e ciência)

| Gatilho | Exemplo | Dobraram, de 100 | Cuidado |
|---|---|---|---|
| Ameaça a você | "Não entre" | 38 | o perigo é de quem olha, e tem de aparecer no vídeo |
| Briga | "Matador de orcas" | 37 | a briga tem de existir |
| O maior, o mais estranho | "O mutante supremo" | 31 | só se o vídeo defende o título de campeão |
| Só o nome da coisa | "Bacia do Congo" | 30 | |
| Mistério | "Por que nos poupa?" | 28 | "não sabemos explicar" cansou; a vontade ainda serve |
| Um número que assusta | "12 minutos" | 25 | número solto, que não se sente no corpo, não segura |
| Pena | "A mãe dele morreu primeiro" | 23 | sem a tragédia como isca (`DIRETRIZES.md` §5) |
| Não é o que parece | "Os ossos discordam" | 21 | diga o que está errado: "Estávamos errados", sozinho, dobrou em 1 de 8 |
| Capa sem frase | só a imagem | 21 | |
| Fato seco | "Totalmente intacto" | 14 | não use |

A diferença entre os gatilhos é pequena: ele ajuda, não decide. O que se evita é o fato seco.

### Frases em dezembro de 2026 (vezes o normal do canal, últimos 60 dias)

| | Ainda rendiam | Já tinham cansado (antes → depois) |
|---|---|---|
| **Título** | "Por que não dá para explorar {lugar} de verdade" 2,0 · "{Bichos} são apavorantes… Eis o porquê" 2,0 · "Por que {bicho} é o mais {adjetivo} do planeta" 1,8 · "Por que {bichos} ficam mais {sinistros} quanto mais você…" 1,3 | "Quanto tempo você duraria em {lugar ou época}" 16,1 → 0,3 · "Por que {o forte} tem pavor de {o fraco}" 2,2 → 0,6 · "Nada em {bicho} é normal" 2,4 → 0,4 · "{Número} bichos que…" 1,2 → 0,7 |
| **Capa** | "Matador de {forte}" 3,0 · "Não entre" 2,2 · "Ele te ouve", "ele te caça" 1,6 · "Ainda é o rei?" 1,4 | "12 minutos", "3 minutos" 16,1 → 0,4 · "Corra" 2,2 → 0,9 · "Não sabemos explicar" 1,5 → 0,7 · "O único medo deles" 1,4 → 0,2 |

"{Número} coisas que…" cansou naqueles canais de bicho. Em outro nicho (carros, casa, dinheiro) não foi medido: olhe os vídeos do mês antes de dizer que passou.

## O que o código confere

- **A frase da capa:** o comando `capa` guarda as frases em `<canal>/capas.json` e avisa quando a mesma já está em capa de outro vídeo. Ele conta todas as versões feitas, não só a que foi ao ar.
- **O molde do título:** o `variedade` e o `conferir` avisam quando metade dos 10 últimos vídeos tem no título a mesma frase, com outro assunto (com 5 vídeos ou mais na memória). Só avisa.
- **Título livre:** `garimpo paises` e `garimpo checar`.

## O que não é medido

- Se o título deixa uma pergunta, qual é o gatilho e se o vídeo cumpre: quem lê é a sessão, e o dono decide.
- Frase parecida com outras palavras (só a igual é avisada).
- Quanto foi do título, da capa, do assunto, do canal ou da sorte: andam juntos. O mesmo título, em 4 canais e 24 dias, fez 47, 57, 0,8 e 0,2 vezes o normal.
- Quem separou as capas por gatilho foram pessoas, olhando uma a uma; outra poderia separar diferente. Algumas frases têm poucos vídeos (a de "quanto tempo você duraria" tem 8) ou se concentram num canal só (14 das 31 capas de "não entre").
- Por que a pessoa clicou: é leitura do estudo. Num teste com milhares de manchetes, um programa treinado acertou a vencedora em 54 de cada 100 (Gligorić e colegas, 2023). Por isso as versões da capa testam frases diferentes, e quem responde é o `resultados`.
