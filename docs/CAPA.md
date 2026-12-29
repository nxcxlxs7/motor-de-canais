# Capa (miniatura do YouTube)

`node motor.mjs <vídeo> capa` (na pasta do canal) faz as capas de um vídeo, 1280×720, a partir de uma imagem e de um texto curto. Não precisa de roteiro: roda depois do render, antes de apagar as sobras do vídeo (skill `produzir`, passo 13). O código é `motor/py/capa.py`, com o Pillow do motor.

```
node motor.mjs <vídeo> capa                                    todas as versões do videos/<vídeo>/capa.json
node motor.mjs <vídeo> capa <imagem> "LINHA 1" ["LINHA 2"]     uma versão, sem JSON (no número livre seguinte)
     [--texto topo|esquerda|direita|baixo] [--escala 0.8] [--ancora baixo-direita] [--pb] [--tamanho 110] [--fonte Anton] [--n 4]
```

Fora de um canal: `node bin/motor.mjs <pasta do vídeo> capa …`.

## Com o que a capa é feita: pergunte primeiro

Regra do dono (29/12/2026): "você deve sempre perguntar se o criador tem opções para criar a thumb, se ele não tem, dê opções pagas e gratuitas". Pergunte na criação do canal, junto com a voz e a trilha. Num canal que ainda não tem a resposta anotada, pergunte antes da primeira capa. A resposta vai para o `CLAUDE.md` do canal (regra Capa, "Feita com"), e a proposta de cada vídeo diz com o que a capa vai ser feita, para o criador trocar se quiser.

- **Já tenho:** a pessoa diz qual é (ChatGPT, Canva, um designer, ela mesma). Use essa, sem sugerir outras.
- **Não tenho:** mostre as pagas e as gratuitas da tabela, com uma linha de cada, e deixe ela escolher. Nunca suponha a resposta, nem faça a capa de outro jeito "para adiantar".

| Opção | Grátis | Paga | Cuidado |
|---|---|---|---|
| **Foto real com o comando `capa`** (o motor) | sim, sem limite | não tem | a foto precisa de licença (Pexels, Pixabay, Wikimedia); não cria cena que não existe em foto |
| **ChatGPT** (chatgpt.com) | sim, com limite que a página não diz | Go R$ 39,99/mês; Plus R$ 99,90/mês | só cria imagem com a conta conectada |
| **Gemini** (gemini.google.com) | sim, com limite que muda | Google AI Plus R$ 24,99/mês; Pro R$ 96,99/mês | |
| **Adobe Express** (adobe.com/express) | sim, algumas criações por dia | Premium US$ 9,99/mês | |
| **Canva** (canva.com) | sim | Pro: ver o preço na página | alguns elementos só saem no pago |
| **Ideogram** (ideogram.ai) | não achado na página de preços | Plus US$ 20/mês; avulso a partir de US$ 10 | sem plano, a imagem criada fica pública |
| **Midjourney** (midjourney.com) | não | ver o preço na página | |
| **Photopea** (photopea.com) e **GIMP** (gimp.org) | sim | não precisa | editores: servem para montar foto, à mão |

Lido nas páginas oficiais em 29/12/2026, com os preços em reais mostrados para o Brasil; as do Canva e do Midjourney não abriram, e o que está ali veio de sites de comparação. Preço e limite mudam: abra a página antes de dizer um número. Assinar, criar conta e entrar nela é com a pessoa.

**Quando a imagem vem de IA:**
- Peça sem texto, em 16:9, com o lugar do texto vazio; a escrita entra aqui, pelo `capa.json`.
- O assunto que existe (um carro, um bicho, um lugar) vai com uma foto de referência com licença, e a imagem pronta é comparada com ela: a IA troca grade, farol, número de portas. A capa do modelo nunca vai como referência (`DIRETRIZES.md` §2).
- Marque no crédito que é IA e com qual ferramenta (`midia/creditos.json`).
- Selo: a miniatura feita com IA não pede o selo, desde que não engane (`DIRETRIZES.md` §3).

## A frase

A regra inteira, com os números, está em `docs/TITULOS-E-CAPAS.md`. Em resumo: 2 ou 3 palavras, com um gatilho (uma vontade: medo, curiosidade, torcida), que mexem com quem nunca viu o vídeo; o vídeo cumpre o que ela promete; e a mesma frase não volta em outro vídeo do canal. As versões do `capa.json` testam frases diferentes, não só cores.

## O que sai

- `saida/Capa<Vídeo>1.png`, `2`, `3`… (o nome do vídeo com a inicial maiúscula: `orcaumani` → `CapaOrcaumani1.png`). Rodar de novo refaz as mesmas versões; o `apagar-sobras` guarda as `Capa*` e o dono escolhe qual sobe.
- `saida/capas-folha.jpg`: a capa do modelo (se houver `referencia`) e as nossas, lado a lado. É a folha "referência × nossa" que vai para o dono. O `apagar-sobras` apaga a folha.
- No terminal, para cada versão: o lado do texto, o tamanho da fonte, quanto do texto cai sobre a imagem, e os avisos.

## capa.json

Fica em `videos/<vídeo>/capa.json`. As chaves de fora de `versoes` valem para todas as versões; cada versão muda o que quiser.

```json
{
  "referencia": "cnS4Ip6oEUU",
  "versoes": [
    {"imagem": "saida/ia/orcaumani-ia-1.png", "linhas": ["COSA È ANDATO", "STORTO?"], "ancora": "baixo"},
    {"imagem": "saida/ia/orcaumani-ia-1.png", "linhas": ["SOLO", "IN VASCA"], "escala": 0.85, "ancora": "baixo"},
    {"imagem": "saida/ia/orcaumani-ia-2.png", "linhas": ["HANNO ROTTO", "LA REGOLA"], "texto": "esquerda", "escala": 0.85, "ancora": "baixo-direita"},
    {"imagem": "saida/ia/orcaumani-ia-1.png", "linhas": ["SOLO *IN VASCA?*"], "escala": 0.9, "ancora": "baixo-direita",
     "circulo": {"imagem": "saida/ia/orcaumani-ia-2.png", "foco": [0.78, 0.62], "zoom": 2}}
  ]
}
```

Caminhos relativos valem a partir da pasta do vídeo (depois, da do canal).

| chave | padrão | o que faz |
|---|---|---|
| `referencia` | nenhuma | capa do modelo na folha: id ou link do vídeo do YouTube, ou um arquivo. Pode ser uma lista. Só vai para a folha, nunca para a nossa capa (`DIRETRIZES.md` §1). |
| `imagem` | obrigatória | a imagem de base (a do ChatGPT, uma foto da mídia). |
| `linhas` | obrigatória | 1 ou 2 linhas (3 com aviso). A linha 1 sai na 1ª cor, a 2 na 2ª. `*trecho*` pinta só aquele trecho com a outra cor: `"BUCHI *PERFETTI?*"`. O texto sai como foi escrito (maiúsculas são do autor). |
| `cores` | `["#FFFFFF", "#E61E24"]` | cor de cada linha; a 2ª também pinta o `*destaque*` e o anel do círculo. `#RRGGBB` ou um nome de `canal.json` › `tema.cores` (`"vermelho"` do tema pode ser outro vermelho; para o da capa, use o `#`). |
| `fonte` | Impact | nome da fonte ou caminho de um `.ttf`. Procura nas fontes da máquina e em `cache/fontes/`; a que não estiver lá vem do Google Fonts uma vez (`"Oswald:700"` para um peso). Sem Impact na máquina (Linux), usa `tema.fontes.titulo` do canal. |
| `texto` | `auto` | onde vai o texto: `topo` (centrado), `esquerda`, `direita` (no alto, alinhado ao lado), `baixo` (centrado). `auto` testa topo, esquerda e direita e fica com o que cobre menos o bicho (empate: topo). |
| `tamanho` | 120 | px da fonte. As linhas têm o mesmo tamanho, que encolhe até a mais larga caber em `larguraMax`. |
| `larguraMax` | 1000 (topo, baixo) / 640 (lados) | largura máxima do texto, em px. |
| `margem` | 48 | distância do texto à borda. |
| `entrelinha` | 0.08 | espaço entre as linhas, em fração do tamanho. |
| `sombra` | `true` | sombra preta borrada atrás das letras. |
| `contorno` | 0 | contorno preto nas letras, em px (para fundo claro). |
| `deslocarTexto` | `[0, 0]` | ajuste fino do texto, em px. |
| `escala` | 1 | 1 = a imagem cobre o quadro inteiro (o excesso é cortado); menos que 1 = imagem menor, com preto em volta. |
| `ancora` | `centro` | onde a imagem encosta: `topo`, `baixo`, `esquerda`, `direita`, `centro`, ou combinações (`baixo-direita`). Com `escala` 1, diz que parte fica (`baixo`: corta em cima, sobra preto para o texto). |
| `deslocar` | `[0, 0]` | ajuste fino da imagem, em px. |
| `borda` | 0.12 | as bordas da imagem que ficam dentro do quadro somem no preto (fração do lado; 0 = corte seco). |
| `pb` | `false` | imagem em preto e branco. |
| `circulo` | nenhum | foto recortada num círculo com anel: `imagem`, `lugar` (`baixo-esquerda`, `baixo-direita`, `topo-esquerda`, `topo-direita`), `diametro` (240), `anel` (8 px), `cor` (a 2ª cor), `foco` (`[x, y]` de 0 a 1: o centro do recorte na foto), `zoom` (1 = o maior quadrado da foto; 2 = metade), `pb`, `posicao` (`[x, y]` do centro, em px, no lugar de `lugar`). `"circulo": null` numa versão tira o círculo de cima. |
| `seta` | nenhuma | (seta e círculo quase não mudaram as views no estudo: só para apontar o que o texto diz) seta curva que engrossa até a ponta, com borda branca: `de` e `ate` (`[x, y]` em px da capa, 1280×720), `curva` (0.25; 0 = reta; indo para a direita, positiva faz a barriga embaixo e negativa em cima), `cor` (`#E61E24`), `grossura` (26 px), `borda` (5 px; 0 = sem). Uma lista faz várias. |
| `faixa` | nenhuma | texto curto numa caixa colorida, embaixo à esquerda: `"faixa": "A CASA TEM 6 QUARTOS"`, ou um objeto com `texto`, `cor` (`#E61E24`), `letra` (`#FFFFFF`), `tamanho` (50), `borda` (0), `fonte` (a da capa), `lugar` (`baixo-esquerda`, `topo`, `baixo`…) ou `posicao` (`[x, y]` do centro). |
| `selo` | nenhum | o mesmo, pequeno e com borda, no alto à direita (`tamanho` 42, `borda` 4): `"selo": "FRANCE"`. |
| `n` | a ordem na lista | número da versão no nome do arquivo. |

Chave desconhecida é erro (pega erro de digitação).

## Padrões do canal

`canal.json` › `capa` muda os padrões de todos os vídeos do canal, com as mesmas chaves (ex.: `{"fonte": "Anton", "cores": ["#FFFFFF", "#FFD400"], "tamanho": 110}`). Sem esse bloco, valem os da tabela.

## Avisos (a conferência é por código)

- **o texto cai sobre a imagem:** mais de 12% do texto (com uma folga em volta) está sobre o que não é fundo preto. Olhe se tapa o bicho; troque `texto`, `escala` ou `ancora`.
- **texto longo / mais de 5 palavras:** o alvo é 2 ou 3.
- **a frase já está numa capa de outro vídeo do canal:** o comando guarda as frases em `<canal>/capas.json` e compara (maiúscula, cor, quebra de linha e pontuação não contam). Na 2ª vez no mesmo canal ela costuma render menos; da 3ª em diante, abaixo do normal. Conta toda versão feita, não só a que foi ao ar, e só a frase igual. Fora de um canal, nada é gravado.
- **faixa ou selo em cima do texto**, ou no canto de baixo à direita (onde o YouTube escreve a duração).
- **imagem pequena:** ampliada mais de 1,6×, pode borrar.

O aviso não substitui olhar a folha: o dono escolhe pela `capas-folha.jpg`.

## Notas

- A imagem do ChatGPT vem sem texto (vale para qualquer canal que use IA na capa). O texto entra aqui, no espaço vazio.
- **Assunto de um país (24/12/2026):** a peça do lugar que trocou no título troca na capa também: a marca, a fachada, a placa, o dinheiro, o texto. Do modelo fica a ideia. O comando não sabe o que a imagem mostra, então nada avisa se ficou uma peça do país do modelo: olhe na folha.
- A escrita na altura da cabeça do assunto rendeu mais na maioria dos canais do estudo: `texto` `esquerda` ou `direita`, com `deslocarTexto` para descer.
- O canto de baixo à direita leva a duração do vídeo no YouTube: evite o círculo e texto importante ali.
