# Modo automático (`canal.json` › `autonomia`)

Sem `autonomia` no `canal.json`, nada muda: o dono aprova a proposta e a narração (os ✋ da skill `produzir`).

```json
"autonomia": {"proposta": "auto", "narracao": "auto", "pecaNova": "auto", "tetoCaracteres": 20000}
```

- **`proposta: "auto"`:** a proposta fica gravada em `videos/<vídeo>/proposta.md` (e os dados da pauta em `pauta.json`), e a produção segue sem esperar. O dono lê quando quiser.
- **`narracao: "auto"`:** a voz paga sai sozinha quando `node motor.mjs <vídeo> conferir` passa sem pendência (abaixo).
- **`pecaNova: "auto"`:** quando a fala explica uma máquina, obra ou processo e o kit não tem a peça, o agente `peca-nova` cria uma peça genérica no kit, com os testes do motor passando. Sem isso, a peça nova espera o OK do dono.
- **`tetoCaracteres`:** o máximo de caracteres novos que a ElevenLabs gera numa narração deste canal. Acima disso, o `narrar` para antes de gastar e o dono decide; com o OK dele, `node motor.mjs <vídeo> narrar sem-teto`. Vale também fora do automático. Um vídeo de 15 min com voz de 14 caracteres/s tem uns 12.600 caracteres.

## O que libera a narração: `conferir`

`node motor.mjs <vídeo> conferir` (código em `bin/conferir.mjs`; nenhum agente aprova nada):

| Item | Confere |
|---|---|
| pauta | `pauta.json` com título (até 100 caracteres), link do modelo, título conferido inédito no idioma há no máximo 3 dias, e não sensível |
| teste | o campo `teste` do `pauta.json` é uma peça só, com o que mudou, ou `null` ([`RESULTADOS.md`](RESULTADOS.md)). Sem o campo, não trava: sai em "não medido" |
| proposta | `proposta.md` gravada |
| duração | caracteres ÷ `voz.ritmo` entre 60% e 150% da duração do modelo |
| modelo | menos de 3% de sequências de 6 palavras iguais à transcrição do modelo (`modelo.txt`) |
| estrutura | o mapa do modelo (`estrutura.json`) está bom, e o roteiro traz os pontos dele na ordem, com as promessas abertas cedo e pagas, e sem trecho longo parado (`docs/ESTRUTURA.md`). Vídeo liberado ou narrado antes da 0.2.13 passa sem este item |
| variedade | o roteiro contra a memória do canal (`variedade.json`; `motor/lib/variedade.mjs`): frase de 6 palavras já dita em 3 vídeos, expressão que está em metade dos vídeos, pedido ou fechamento com trecho de um dos 10 últimos, abertura ou fecho parecidos com um dos 10 últimos, mídia já usada em 2 vídeos. Só avisam, sem travar: expressão curta em metade dos 10 últimos, despedida com os mesmos gestos, abertura que começa do mesmo jeito, título na mesma frase de metade dos 10 últimos e muitas cenas com `"repetir": true`. Termo do nicho que precisa repetir (nome de órgão, de lei): `canal.json` › `"variedade": {"permitidas": ["…"]}` |
| fatos | a checagem de fatos sem pendência, na versão atual do roteiro |
| compilar | sem erro nem aviso, com a narração do ensaio |
| crédito | os caracteres novos cabem no teto e no saldo da conta |

`pauta.json`:

```json
{"titulo": "…", "modelo": "https://www.youtube.com/watch?v=…", "tituloModelo": "…", "duracaoModelo": 612,
 "inedito": "2026-12-08", "sensivel": false, "sequencia": false,
 "teste": {"peca": "assunto", "mudou": "primeiro vídeo sobre netos"}}
```

## Sempre com o dono

- A escolha da pauta, a capa e a publicação.
- Tema sensível (`docs/DIRETRIZES.md` §5): `"sensivel": true` no `pauta.json` faz o `conferir` parar.
- Pendência que a sessão não consegue resolver sozinha: teto, saldo, fato sem fonte que muda a história.
- Mudar o estilo, o CTA, a voz ou outra regra do canal.

## O que nenhum código confere

- Se o título é a tradução fiel do do modelo.
- Tradução do roteiro do modelo para outra língua (a comparação só pega a mesma língua).
- Se o bloco faz mesmo o que o ponto da estrutura diz (só lendo).
- A pronúncia de nomes e números (só ouvindo).
- Se a voz paga disse mesmo o texto: a ElevenLabs devolve os tempos do texto que recebeu, não de uma transcrição. Comparar palavra por palavra pediria transcrever o áudio (Speech to Text da ElevenLabs), que custa crédito; o motor não faz isso sem o dono pedir.
