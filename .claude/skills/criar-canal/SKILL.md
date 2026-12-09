---
name: criar-canal
description: Use quando a pessoa quiser criar um canal novo ("quero um canal de culinária", "acha uma oportunidade", "quero modelar este canal em francês"). Acha a oportunidade com o garimpo (hit gringo cujo título traduzido ainda está livre, no país de pouca concorrência e RPM alto), monta a marca (nome, voz, cores, fontes, logo, banner) para ela escolher vendo e ouvindo, cria a pasta do canal e deixa a lista do que configurar no YouTube.
---

# Criar um canal

Tudo numa sessão, sem agentes conferindo. ✋ marca onde a pessoa decide: não passe de um ✋ sem a resposta dela. Comandos rodam da pasta do motor; o Python é o do `.venv` (`.venv\Scripts\python` no Windows, `.venv/bin/python` no Mac e Linux), sempre com `-I`.

## 0. Antes de tudo

- `node bin/instalar.mjs` (confere a máquina; diz o que falta). Sem `PEXELS_API_KEY` não há banco de vídeo; sem `ELEVENLABS_API_KEY` a voz é a grátis da Microsoft (boa para rascunho, não para publicar). As chaves ficam em `~/.motor/chaves.env`: a pessoa preenche; nunca peça nem mostre o valor.
- Diga em uma frase o que vai acontecer: oportunidade → marca → pasta → YouTube → primeiro vídeo.

## 1. Oportunidade e idioma ✋

Quem escolhe o idioma é o garimpo. Duas portas:

**A. Nicho ("quero um canal de carros") ou nenhum ("acha uma oportunidade").**
1. Pasta do garimpo de descoberta: `~/.motor/garimpo/<nicho>/`. Escreva lá um `config.json` a partir de `motor/garimpo/config.json`: mantenha limites e exclusões; troque `nichos` por um nicho só, com 8 a 15 buscas curtas em inglês (ex.: "car prices", "unsold cars"). Sem nicho, use a config do motor como está.
2. `python -I motor/py/garimpo.py rodar --pasta ~/.motor/garimpo/<nicho>` em segundo plano (~10 min); espere o aviso de fim.
3. Do relatório, fique com até 5 hits que o motor consegue fazer (narração + peças + banco grátis/acervo aberto; nada de vlog, rosto na câmera, review, reação, jogo, notícia do dia, compilação de vídeos de outros, nem formato cujo centro é morte, tragédia ou violência; ver `docs/DIRETRIZES.md`), de preferência 10× a mediana ou mais, 30 mil views ou mais, até 14 dias.
4. **Origem:** o hit pode ser cópia. `garimpo.py checar "<padrão do título em inglês>" --detalhe --janela mes`: a versão mais antiga é a origem. `garimpo.py canal <origem> --n 120`: 3 vídeos ou mais acima da mediana com o mesmo jeito de título = formato provado (um canal dá para vários vídeos); senão, tema quente. `garimpo.py mecanismos <origem> --n 200`: as palavras dos títulos que puxam views ali (um avião, um objeto, um povo); vão para `referencias/analise.md` e guiam as pautas.
5. **Idiomas: título livre, pouca concorrência e RPM alto** (regra do dono, 09/12/2026: "mirar onde tem pouca concorrência e onde tal título/modelo de vídeo não foi aplicado; óbvio que deve mirar nos países com maior RPM"). Traduza o título do hit como iria ao ar em cada idioma de `motor/garimpo/linguas.json` (a língua do original sai) e escreva `buscas.json`: `{"titulo": "<título original>", "de": {"titulo": "<título em alemão>", "buscas": ["busca curta", "outra"]}, "fr": {…}, …}`, com 3 buscas de 2 a 5 palavras por idioma, cada uma dizendo a promessa com outras palavras ("58 años y en la ruina", "58 años sin ahorros", "58 años sin dinero jubilación"): o código junta as palavras das buscas para achar o mesmo assunto escrito de outro jeito. Rode `garimpo.py idiomas buscas.json --original <id do canal de origem> --detalhe --saida ~/.motor/garimpo/<nicho>/idiomas-<id do hit>.json`.
   - **O ranking do fim** já ordena: título livre primeiro; entre os livres, a ordem do RPM, e a concorrência do tema empurra o país para trás (média: 1 posição; alta: 3). Cada resultado vem marcado: ≈ título parecido com o traduzido, + do tema, · fora do tema, x não conta (áudio de outra língua, dublagem, o canal original).
   - **Os ≈:** abra o link. O idioma está tomado se alguém já publicou o título traduzido (com quaisquer views). Tema igual com título bem diferente não tira.
   - **As marcas são pelas palavras do título**, e a língua do áudio de cada ≈ e + é conferida no YouTube. Corrija o que estiver errado (um + que é outro assunto, um · que é a mesma promessa com outras palavras) e diga se a correção muda a nota.
   - O primeiro do ranking que você confirmou livre é o candidato. Se for de concorrência alta, diga, e mostre o seguinte.
   - **Dublagem automática:** um vídeo em inglês com a dublagem do YouTube aparece nas buscas de outras línguas. Ele não é um canal daquela língua (não tira o idioma), mas avise: o público de lá já pode ver a ideia dublada.
   - **Formato tomado por fazenda:** se os outros títulos do mesmo formato já têm cópia no idioma (canais minúsculos com o título traduzido), o idioma não serve para o canal, mesmo com o hit livre.
6. **Fila mínima:** confira no idioma candidato mais 2 hits do mesmo formato ou nicho (`checar` com 2 a 3 buscas cada). O canal precisa nascer com pelo menos 3 pautas livres; senão, tente o idioma seguinte.
7. Grave `~/.motor/garimpo/<nicho>/oportunidade-AAAA-MM-DD.md`: idioma e país, canal de origem (link, inscritos, mediana, formato), as pautas livres (título traduzido, link do original, views, razão, idade), as buscas feitas em cada idioma e o que achou.

**B. A pessoa já pesquisou ("quero modelar este canal em francês").** Leia o canal (`canal --n 120`), ache os formatos e confira os títulos dos 3 melhores no idioma pedido (`checar`). Se algum já foi copiado, avise antes de seguir.

✋ Mostre: idioma, origem, formato e as 3 primeiras pautas, cada uma com o link do vídeo gringo por extenso (`https://www.youtube.com/watch?v=…`) na própria linha, e o link de qualquer cópia citada. A pessoa confirma.

## 2. Marca ✋

Trabalhe em `cache/marcas/<slug>/` (slug: minúsculas, sem acento, com hífen).

1. **Nome:** 3 a 5 opções no idioma do canal, curtas, que digam a promessa, sem copiar o nome da origem. Confira cada uma: `garimpo.py checar "<nome>" --janela tudo` (canal com o mesmo nome?) e o @: `https://www.youtube.com/@<handle>` devolver 404 indica livre. ✋ a pessoa escolhe.
2. **Voz:** `python -I motor/py/vozes.py listar elevenlabs --lingua <xx> --busca narrator` (ou `listar edge --lingua <xx-XX>` sem chave). Escolha 3 parecidas com o narrador da origem (gênero, idade, tom); escreva um `voz-<nome>.json` para cada e um `amostra.txt` com o primeiro parágrafo da primeira pauta; `vozes.py amostra cache/marcas/<slug>/vozes amostra.txt voz-*.json`. A saída dá o ritmo (caracteres por segundo): anote, ele estima a duração dos roteiros. ✋ a pessoa escolhe ouvindo.
3. **Cores e fontes:** 2 ou 3 opções, cada uma num `opcao-N/marca.json` (formato no topo de `bin/marca.mjs`):
   - cores do kit: `base` e `base2` (fundo das peças), `destaque` (a cor viva), `vermelho`, `verde`, `cinza`, `branco`, `creme`;
   - fontes do Google Fonts com os acentos do idioma: uma forte para títulos, uma legível para textos e legenda;
   - símbolo: `{"tipo": "iniciais", "texto": "EP"}` ou um SVG simples seu (`viewBox="0 0 100 100"`, só `currentColor`), num arquivo ao lado;
   - parta do clima das referências (o que o público do nicho já reconhece), sem copiar a marca de ninguém.
   `node bin/marca.mjs cache/marcas/<slug>/opcao-N/marca.json` grava logo, banner e prancha e, antes, mostra o contraste das cores nos pares que o kit usa (texto sobre fundo e vermelho × verde para daltônicos). Opção com ⚠ não vai para a pessoa: troque a cor e rode de novo (`... marca.json contraste` só confere, sem renderizar). Olhe cada prancha (Read) antes de mostrar. ✋ a pessoa escolhe vendo.
4. **Descrição do canal** no idioma, no molde das referências (o que o canal explica, para quem, a frequência), e **palavras-chave** = as das referências traduzidas.
5. **CTA do canal** (sugestão do motor; quem decide é o criador). Ponha no `marca.json` da opção escolhida:
   `"cta": {"etiqueta": ["inicio", "meio", "fim"], "pedido": ["meio"], "telaFinal": 12, "canto": "superior-direito"}`
   e rode `node bin/marca.mjs cache/marcas/<slug>/opcao-N/marca.json etiqueta telafinal cta`. Mostre `etiqueta.jpg`, `telafinal.png` e `cta.mp4` (a animação): a etiqueta de inscrição e like entra 3 vezes (início, meio e fim), o narrador pede a inscrição no meio, e a tela final de 12 s mostra outros vídeos do canal enquanto o narrador fecha com o CTA. ✋ O criador escolhe: assim, com menos etiquetas ou pedidos (ex.: `"pedido": ["inicio", "meio"]`), outro canto, outra duração de tela final (10 a 15 s) ou nenhum CTA (tire o `"cta"`). O formato está em `docs/ROTEIRO.md` (seção "CTA do canal").
6. **Estilo** (sugestão do motor; quem decide é o criador). Veja se a origem põe gráficos por cima do vídeo (título-conceito, linha do tempo, número grande, tarja) e quantos por minuto. Se põe, sugira o estilo mais parecido (`docs/ROTEIRO.md`, seção "Estilo"):
   - `grade`: explicativo moderno, azul, grade quadriculada;
   - `editorial`: história e cultura, serifa e ouro;
   - `arquivo`: mistério e documentos, máquina de escrever e sépia.

   Ponha no `marca.json` da opção escolhida: `"estilo": {"nome": "grade", "paleta": "canal", "cobertura": "media"}`. A paleta `canal` usa o destaque da marca. Quem vê e decide é o criador, no ensaio do primeiro vídeo (skill `produzir`, passo 6). Se a origem não usa gráficos, deixe sem.

## 3. Pasta do canal

```
node bin/novo-canal.mjs <pasta> --nome "<nome>" --idioma <xx-XX> --pais "<país>" --nicho "<nicho>" --origem <link da origem> --marca cache/marcas/<slug>/opcao-N/marca.json
```

- Pasta: `C:\projetos\<slug>` no Windows, `~/projetos/<slug>` no Mac e Linux. O comando recusa Drive, OneDrive, Dropbox, iCloud, Área de Trabalho e Documentos.
- O `cta` e o `estilo` do `marca.json` vão para o `canal.json` do canal; sem eles, o canal nasce sem CTA e sem estilo.
- Depois, na pasta do canal: `canal.json` › `voz` (a escolhida) e `horario` (pergunte; o fim de tarde do país do canal costuma ser o ponto de partida); `node motor.mjs marca`; a análise da oportunidade em `referencias/analise.md`; as pautas livres em `pautas/fila.md`; nome, descrição e palavras-chave em `referencias/canal-youtube.md`; e as buscas do nicho em `pautas/garimpo/config.json`.

## 4. O canal no YouTube ✋

Lista para a pessoa (ou para fazer pelo navegador dela, se ela pedir, campo por campo, sem aceitar termos nem escolher arquivos por ela):
- nome, @, foto (`marca/logo.png`), banner (`marca/banner.png`), descrição e palavras-chave (`referencias/canal-youtube.md`);
- país do canal; padrões de envio: categoria e idioma do vídeo e do título iguais aos das referências;
- selo de IA ("conteúdo alterado ou sintético"): ✋ decisão da pessoa, olhando como o canal modelado faz. Antes de perguntar, abra 2 ou 3 vídeos do modelo e veja se a descrição traz "Altered or synthetic content" (ou baixe a página e procure o texto); mostre o que achou. Narrador genérico de IA, pela leitura da página do YouTube, não exige; música de IA ou cena realista feita por IA exigem (`docs/DIRETRIZES.md` §3). A escolha vai para o `CLAUDE.md` do canal;
- dublagem automática: decisão dela (desligar evita que o YouTube dube os vídeos para outras línguas);
- com tela final no CTA: no primeiro vídeo, os elementos de tela final (vídeo, vídeo, inscrição) vão por cima das molduras e do selo; nos seguintes, importar do primeiro.

## 5. Primeiro vídeo

Diga para abrir o Claude Code na pasta do canal: lá, as skills `pautas` e `produzir` seguem daqui. O primeiro vídeo prova a máquina inteira (voz, mídia, render): curto e bem conferido vale mais que longo.
