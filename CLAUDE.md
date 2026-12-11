# Motor de canais: contexto para o Claude

Motor que cria canais de YouTube de qualquer nicho e faz os vídeos, renderizados na máquina da pessoa.

> **Sessão em andamento:** se existir `PROXIMA-SESSAO.md` nesta pasta, leia antes de tudo. Ele diz onde a última conversa parou, o que espera resposta do dono e o que vem depois.

> **Se a pessoa quer criar um canal** ("quero um canal de…", "acha uma oportunidade", "quero modelar este canal"), use a skill `criar-canal`. Ela conduz: oportunidade e idioma (garimpo) → marca → pasta do canal → YouTube → primeiro vídeo. Os vídeos são feitos depois, de dentro da pasta do canal (skills `pautas` e `produzir`).

**Estado (10/12/2026):** fase 2, versão 0.2.8. Funcionam o motor geral (vídeo a partir de `roteiro.json`), o garimpo (também agendado), a mídia com crédito, as vozes, a marca (com contraste), as capas, o `novo-canal` e o `atualizar` dos canais, a checagem de fatos, a conferência de variedade, o modo automático (`docs/AUTONOMIA.md`), o estado e o consumo de cada canal, e os testes (`npm.cmd test`). Ainda não estão aqui: o motor de mapa de satélite e o render em outra máquina. O plano completo (fases, pasta do canal, GitHub, memória no render) está em `docs/PLANO.md`, só na máquina do dono.

**No GitHub (público desde 07/12/2026):** https://github.com/nxcxlxs7/motor-de-canais. Quem baixou atualiza com `git pull`.

## Regras da casa

- **Um vídeo é um `roteiro.json`** (e a capa, um `capa.json`). Nunca escreva código próprio de um vídeo, nem script de capa. Se a narração pede algo que o kit não tem (a regra do "mostrar o objeto": máquina, obra ou processo explicado na fala), crie uma peça nova e genérica no kit e documente em `motor/remotion/kit/LEIA-ME.md`. Ela passa a servir para os próximos vídeos.
- **Diretrizes do YouTube:** `docs/DIRETRIZES.md` (o que derruba ou desmonetiza um canal dark: conteúdo reutilizado e inautêntico, selo de IA, direitos, temas sensíveis). Toda skill que escolhe pauta, escreve roteiro ou entrega vídeo segue esse arquivo.
- **A conferência é por código, não por agente.** Rode `compilar` e conserte todos os avisos; revise pela folha de quadros (`contato`) antes do render. Nada de agentes revisando o trabalho de outros agentes; o que um agente faz, um código confere (`fatos`, `conferir`, `npm test`), e o que o código não mede sai escrito como "não medido".
- **Subagentes, uma passada cada (08/12/2026):** o da pesquisa (fatos com fonte), o `checador-de-fatos` (acha cada afirmação do roteiro nas cópias das fontes; o `fatos` confere) o `peca-nova` (peça nova do kit; `checar`, `npm test` e `ver-peca` conferem) e, desde 10/12/2026, o `paises` (o título de um hit em cada idioma: traduz, escreve as buscas e decide cada título parecido; o `garimpo paises` busca e confere). As definições ficam em `molde/.claude/agents/`; o `paises` também em `.claude/agents/`, para a `criar-canal` (um teste garante que as duas cópias são iguais). O resto acontece na sessão.
- **Testes:** `npm.cmd test` (rápido: compilar dos 3 casos de `testes/`, estilo, contraste, molde, fatos, registro das peças) antes de mexer no kit ou no compilar, e de novo depois; `npm.cmd run test:quadros` (Chrome, ~1 min, precisa de RAM livre) compara quadros renderizados. Mudança que muda o resultado de propósito: `ATUALIZAR=1` regrava o esperado, e o diff dele entra no commit.
- **Versão e molde:** o `package.json` tem a versão; o `CHANGELOG.md` diz o que muda para quem tem canal. Mudou algo em `molde/`? Suba a versão e escreva no CHANGELOG; os canais pegam com `node motor.mjs atualizar` (só troca arquivo que o canal não mexeu; o `CLAUDE.md` do canal nunca é sobrescrito, só lista o que falta).
- **Promoção de aprendizado (08/12/2026):** o que um canal aprende fica nos "Aprendizados" do `CLAUDE.md` dele. Vira regra do molde, peça do kit ou código do motor quando serve para qualquer canal e (a) já apareceu em dois canais, ou (b) o dono pediu. Promover = escrever no motor de forma genérica (sem nome de canal), subir a versão e o CHANGELOG, e rodar `atualizar` nos canais.
- **Chaves:** ficam em `~/.motor/chaves.env`. Nunca peça, imprima ou grave uma chave em outro lugar.
- **O repositório é público:** nos arquivos do motor não entra chave, nome de canal do dono, e-mail nem nota pessoal (o `PROXIMA-SESSAO.md` e o `docs/PLANO.md` ficam fora pelo `.gitignore`). Comentário de origem diz "de um canal em francês", nunca o nome. Commit e push só quando o dono pedir, e antes de cada push: `node bin/varrer.mjs`, que lê todos os objetos que vão subir (binários também) atrás das chaves de `~/.motor/chaves.env`, dos nomes de `~/.motor/nomes.txt` e dos canais ao lado do motor, e de padrões de chave e de e-mail. Só o `git grep` no disco não basta: em 07/12/2026, três `.pyc` compilados antes da troca dos nomes subiram com o nome de um canal dentro, e foi preciso refazer o histórico.
- **Mais de uma pessoa no motor (09/12/2026):** o repositório tem colaborador. Antes de mexer, `git pull`. Cada mudança vai num ramo próprio e chega ao `main` por pull request (`gh pr create`); o `main` é protegido, e o GitHub roda o `npm test` e a varredura em cada pedido (`.github/workflows/testes.yml`). Pedido de quem não é o dono do repositório só entra com a aprovação dele. Se outra pessoa subiu a versão no meio, pegue a próxima ao juntar e deixe as duas entradas no CHANGELOG.
- **Crédito de voz:** a narração tem cache por bloco. Antes de narrar com a ElevenLabs, confira o texto; para testar cenas, use a voz grátis (`"motor": "edge"`). `narrar.py --estimar` diz quantos caracteres a voz geraria e o saldo da conta; com `autonomia.tetoCaracteres` no `canal.json`, a narração para antes de passar do teto.
- **Não quebre o vídeo de ninguém:** mudança no kit vale para todos os canais. Peça nova é melhor que mudar o comportamento padrão de uma peça que já existe; se mudar, mantenha o padrão antigo e ponha a novidade atrás de uma propriedade.

## Onde está cada coisa

- `bin/motor.mjs`: as etapas de um vídeo (narrar, trilha, compilar, contato, render, studio) e a `capa`, que não pede roteiro.
- `motor/py/capa.py`: capas do YouTube (1280×720) de um vídeo: imagem de base, texto em 1 ou 2 linhas com cores, círculo opcional, várias versões e a folha com a capa do modelo. Formato do `capa.json` em `docs/CAPA.md`. Nasceu em 07/12/2026 dos scripts Python avulsos que faziam as capas de um canal.
- `bin/instalar.mjs`: prepara a máquina.
- `bin/marca.mjs`: logo, banner e prancha a partir de uma marca (`marca.json` ou `canal.json`).
- `bin/limpar.mjs`: o que ocupa disco por causa do motor (Temp, partes, pastas temporárias); só apaga com `--apagar`.
- `bin/apagar-sobras.mjs` (até 09/12/2026 era `fechar`, que segue funcionando): apaga as sobras de um vídeo pronto. Regra do dono (01/12/2026): do vídeo só ficam o render final e a thumb; o título e a descrição saem depois de publicar.
- `bin/novo-canal.mjs`: cria a pasta de um canal a partir de `molde/` (CLAUDE.md do canal, atalho `motor.mjs`, skills `pautas`, `produzir` e `niche-bending`, agentes `checador-de-fatos`, `peca-nova` e `paises`) e o git local dele. A lista do molde mora em `motor/lib/molde.mjs`, a mesma do `bin/atualizar.mjs` (o molde novo num canal que já existe).
- Variedade (10/12/2026; o YouTube tira a monetização por "conteúdo genérico ou repetitivo"): `motor/lib/variedade.mjs` (a regra e a memória do canal, `<canal>/variedade.json`, gravada no render e no `apagar-sobras`, que não a apaga) e `bin/variedade.mjs` (o placar do canal, `semear` pelas legendas do que está no ar, a conferência de um vídeo e `auditar @canal`, para qualquer canal). O `conferir` roda a conferência; o `compilar` avisa a mesma mídia em duas cenas; a folha do `midia` marca o que já saiu em outro vídeo.
- `bin/varrer.mjs`: a varredura de chaves e nomes antes de cada push (o repositório é público). `.github/workflows/testes.yml`: o `npm test` e a varredura no GitHub, em cada pull request.
- `bin/estado.mjs` (etapa de cada vídeo e o que espera o dono, lido do disco), `bin/consumo.mjs` (tokens do Claude Code por pasta e dia), `bin/agendar.mjs` (garimpo da semana no Agendador do Windows; só instala com `--instalar`).
- Checagem de fatos: `motor/py/fontes.py` (cópias das páginas e PDFs da `pesquisa.md` em `fatos/fontes/`), `bin/fatos.mjs` + `motor/lib/fatos.mjs` (confere o `fatos/checagem.json` do agente). `bin/conferir.mjs`: as regras que dá para medir antes da voz, o que libera o modo automático (`canal.json` › `autonomia`, `docs/AUTONOMIA.md`; o teto de crédito fica no `narrar.py`).
- `motor/lib/contraste.mjs`: contraste WCAG das cores da marca e vermelho × verde para daltônicos (o `marca.mjs` mostra antes de renderizar).
- `testes/`: o canal de teste (`fixture/`), os esperados (`esperado/`), os testes (`*.test.mjs`, `quadros.lento.mjs`) e o `ver-peca.mjs` (uma peça sobre o piloto de teste, com folha de quadros).
- `motor/py/garimpo.py`: hits da semana, `novos` (desde 10/12/2026: canais gringos de até ~45 dias com estouros de 50 mil+, com o veredito do canal inteiro; é o que a `criar-canal` e a `niche-bending` usam para achar o canal a modelar), canal, checar, idiomas (desde 09/12/2026, ordena os países: título livre, concorrência do tema e RPM de `motor/garimpo/linguas.json`; a língua do áudio do que conta é conferida), `paises` (desde 10/12/2026: a mesma conferência por hit, feita com o agente `paises` em `<pasta>/paises/<id>/`; o código busca e confere as decisões dele), capas; desde 07/12/2026 também `legenda` (texto do hit), `comentarios` (o que o público pergunta) e `mecanismos` (palavras dos títulos que puxam views), para as pautas de sequência da skill `pautas`. Desde 10/12/2026 (0.2.8), toda consulta passa por `yt()`, que atualiza o yt-dlp uma vez por dia antes da primeira (o YouTube muda e a versão velha para; `~/.motor/yt-dlp.json` guarda o dia; `MOTOR_SEM_ATUALIZAR=1` desliga).
- `motor/py/midia.py`: folha de candidatos (Pexels, Pixabay, Wikimedia) e download com crédito.
- `motor/py/vozes.py`: listar vozes por idioma e gerar amostras.
- `motor/lib/`: `caminhos.mjs` (canal, vídeo, Python, ffmpeg), `compilar.mjs` (tempos e avisos), `render.mjs` (partes, áudio, folha de quadros), `leve.mjs` (memória).
- `motor/py/`: `narrar.py` (ElevenLabs ou Edge, com cache; `"aparar": true` corta o silêncio das pontas de cada bloco), `trilha.py` (música sintetizada).
- `motor/remotion/`: `Video.tsx` (a composição genérica), `kit/` (as peças), `tipos.ts`.
- Estilos de sobreposição (07/12/2026, o jeito "VidRush"; `"estilo"` no roteiro ou no `canal.json`): a tabela em `motor/remotion/kit/estilos.json`, as peças em `kit/pecas_estilo.tsx`, o movimento em `kit/estilos.ts` e a conferência da cobertura em `motor/lib/estilo.mjs`. Vídeo sem estilo não muda.
- `motor/assets/sons/`: efeitos sonoros fixos.
- `docs/ROTEIRO.md`: o formato do roteiro.
- `docs/CAPA.md`: o comando `capa` e o formato do `capa.json`.
- `docs/AUTONOMIA.md`: o modo automático e a conferência que libera a narração.

## Armadilhas já pagas

- **O Temp do Windows enche:** o Remotion não consegue apagar a pasta de cada parte no fim (os clipes ficam presos) e deixava de 15 a 180 MB por parte (147 pastas, 2,2 GB em 01/12/2026). Desde então render, contato e marca rodam numa pasta temporária só deles, apagada no fim (`isolarTemp` em `motor/lib/leve.mjs`). Script novo que chame o Remotion usa o mesmo.

- **No Windows, use `npm.cmd`.** O `npm.ps1` pode estar bloqueado pela política do PowerShell.
- **O `<OffthreadVideo>` precisa estar dentro de uma `<Sequence from=…>`.** Sem ela, o clipe toca desde o quadro 0 do filme e fica preto depois da duração dele (o `Video.tsx` já faz assim).
- **Fusão entre clipes:** o primeiro clipe (que começa em 0) não faz fade de entrada; os outros fazem fade de 2× a fusão nas pontas.
- **Não use hardlink para copiar `gerado/`:** o compilar escreve nele. Em 08/12/2026, três canais de teste com `gerado/` ligado dividiram o mesmo `compilado.json` (as três folhas saíram iguais e o piloto foi sobrescrito).
- **Conversa de mais de 500 MB:** as do Claude Code passam disso e não cabem numa string do Node. Leia linha por linha (`readline`), como o `bin/consumo.mjs`.
- **Pontuação francesa:** o "?" e o ":" vêm separados por espaço no texto. A narração descarta o que não tem letra nem número, então a legenda do kit mostrava "prudent" sem o "?". Desde 01/12/2026 o kit tem `pontuarSeparada` (`motor/remotion/kit/Legenda.tsx`, vinda de um piloto em francês): ligue com `"legenda": {"pontuar": true}` no roteiro ou no `canal.json` de um canal em francês.
