# Motor de canais: contexto para o Claude

Motor que cria canais de YouTube de qualquer nicho e faz os vídeos, renderizados na máquina da pessoa.

> **Sessão em andamento:** se existir `PROXIMA-SESSAO.md` nesta pasta, leia antes de tudo. Ele diz onde a última conversa parou, o que espera resposta do dono e o que vem depois.

> **Se a pessoa quer criar um canal** ("quero um canal de…", "acha uma oportunidade", "quero modelar este canal"), use a skill `criar-canal`. Ela conduz: oportunidade e idioma (garimpo) → marca → pasta do canal → YouTube → primeiro vídeo. Os vídeos são feitos depois, de dentro da pasta do canal (skills `pautas` e `produzir`).

**Estado (07/12/2026):** fase 2. Funcionam o motor geral (vídeo a partir de `roteiro.json`), o garimpo, a mídia com crédito, as vozes, a marca, as capas e o `novo-canal`. Ainda não estão aqui: o motor de mapa de satélite e o render em outra máquina. O plano completo (fases, pasta do canal, GitHub, memória no render) está em `docs/PLANO.md`, só na máquina do dono.

**No GitHub (público desde 07/12/2026):** https://github.com/nxcxlxs7/motor-de-canais. Quem baixou atualiza com `git pull`.

## Regras da casa

- **Um vídeo é um `roteiro.json`** (e a capa, um `capa.json`). Nunca escreva código próprio de um vídeo, nem script de capa. Se a narração pede algo que o kit não tem (a regra do "mostrar o objeto": máquina, obra ou processo explicado na fala), crie uma peça nova e genérica no kit e documente em `motor/remotion/kit/LEIA-ME.md`. Ela passa a servir para os próximos vídeos.
- **Diretrizes do YouTube:** `docs/DIRETRIZES.md` (o que derruba ou desmonetiza um canal dark: conteúdo reutilizado e inautêntico, selo de IA, direitos, temas sensíveis). Toda skill que escolhe pauta, escreve roteiro ou entrega vídeo segue esse arquivo.
- **A conferência é por código, não por agente.** Rode `compilar` e conserte todos os avisos; revise pela folha de quadros (`contato`) antes do render. Nada de agentes revisando o trabalho de outros agentes.
- **Um subagente só, e só para pesquisa** (fatos com fonte). O resto acontece na sessão.
- **Chaves:** ficam em `~/.motor/chaves.env`. Nunca peça, imprima ou grave uma chave em outro lugar.
- **O repositório é público:** nos arquivos do motor não entra chave, nome de canal do dono, e-mail nem nota pessoal (o `PROXIMA-SESSAO.md` e o `docs/PLANO.md` ficam fora pelo `.gitignore`). Comentário de origem diz "de um canal em francês", nunca o nome. Commit e push só quando o dono pedir, e antes de cada push: varrer atrás de chaves e de nomes todos os objetos que vão subir, binários também (`git rev-list --objects` + `git cat-file`), não só o `git grep` no disco. Em 07/12/2026, três `.pyc` compilados antes da troca dos nomes subiram com o nome de um canal dentro, e foi preciso refazer o histórico.
- **Crédito de voz:** a narração tem cache por bloco. Antes de narrar com a ElevenLabs, confira o texto; para testar cenas, use a voz grátis (`"motor": "edge"`).
- **Não quebre o vídeo de ninguém:** mudança no kit vale para todos os canais. Peça nova é melhor que mudar o comportamento padrão de uma peça que já existe; se mudar, mantenha o padrão antigo e ponha a novidade atrás de uma propriedade.

## Onde está cada coisa

- `bin/motor.mjs`: as etapas de um vídeo (narrar, trilha, compilar, contato, render, studio) e a `capa`, que não pede roteiro.
- `motor/py/capa.py`: capas do YouTube (1280×720) de um vídeo: imagem de base, texto em 1 ou 2 linhas com cores, círculo opcional, várias versões e a folha com a capa do modelo. Formato do `capa.json` em `docs/CAPA.md`. Nasceu em 07/12/2026 dos scripts Python avulsos que faziam as capas de um canal.
- `bin/instalar.mjs`: prepara a máquina.
- `bin/marca.mjs`: logo, banner e prancha a partir de uma marca (`marca.json` ou `canal.json`).
- `bin/limpar.mjs`: o que ocupa disco por causa do motor (Temp, partes, pastas temporárias); só apaga com `--apagar`.
- `bin/fechar.mjs`: fecha um vídeo pronto. Regra do dono (01/12/2026): do vídeo só ficam o render final e a thumb; o título e a descrição saem depois de publicar.
- `bin/novo-canal.mjs`: cria a pasta de um canal a partir de `molde/` (CLAUDE.md do canal, atalho `motor.mjs`, skills `pautas`, `produzir` e `niche-bending`).
- `motor/py/garimpo.py`: hits da semana, canal, checar, idiomas (na ordem do RPM de `motor/garimpo/linguas.json`), capas; desde 07/12/2026 também `legenda` (texto do hit), `comentarios` (o que o público pergunta) e `mecanismos` (palavras dos títulos que puxam views), para as pautas de sequência da skill `pautas`.
- `motor/py/midia.py`: folha de candidatos (Pexels, Pixabay, Wikimedia) e download com crédito.
- `motor/py/vozes.py`: listar vozes por idioma e gerar amostras.
- `motor/lib/`: `caminhos.mjs` (canal, vídeo, Python, ffmpeg), `compilar.mjs` (tempos e avisos), `render.mjs` (partes, áudio, folha de quadros), `leve.mjs` (memória).
- `motor/py/`: `narrar.py` (ElevenLabs ou Edge, com cache; `"aparar": true` corta o silêncio das pontas de cada bloco), `trilha.py` (música sintetizada).
- `motor/remotion/`: `Video.tsx` (a composição genérica), `kit/` (as peças), `tipos.ts`.
- Estilos de sobreposição (07/12/2026, o jeito "VidRush"; `"estilo"` no roteiro ou no `canal.json`): a tabela em `motor/remotion/kit/estilos.json`, as peças em `kit/pecas_estilo.tsx`, o movimento em `kit/estilos.ts` e a conferência da cobertura em `motor/lib/estilo.mjs`. Vídeo sem estilo não muda.
- `motor/assets/sons/`: efeitos sonoros fixos.
- `docs/ROTEIRO.md`: o formato do roteiro.
- `docs/CAPA.md`: o comando `capa` e o formato do `capa.json`.

## Armadilhas já pagas

- **O Temp do Windows enche:** o Remotion não consegue apagar a pasta de cada parte no fim (os clipes ficam presos) e deixava de 15 a 180 MB por parte (147 pastas, 2,2 GB em 01/12/2026). Desde então render, contato e marca rodam numa pasta temporária só deles, apagada no fim (`isolarTemp` em `motor/lib/leve.mjs`). Script novo que chame o Remotion usa o mesmo.

- **No Windows, use `npm.cmd`.** O `npm.ps1` pode estar bloqueado pela política do PowerShell.
- **O `<OffthreadVideo>` precisa estar dentro de uma `<Sequence from=…>`.** Sem ela, o clipe toca desde o quadro 0 do filme e fica preto depois da duração dele (o `Video.tsx` já faz assim).
- **Fusão entre clipes:** o primeiro clipe (que começa em 0) não faz fade de entrada; os outros fazem fade de 2× a fusão nas pontas.
- **Pontuação francesa:** o "?" e o ":" vêm separados por espaço no texto. A narração descarta o que não tem letra nem número, então a legenda do kit mostrava "prudent" sem o "?". Desde 01/12/2026 o kit tem `pontuarSeparada` (`motor/remotion/kit/Legenda.tsx`, vinda de um piloto em francês): ligue com `"legenda": {"pontuar": true}` no roteiro ou no `canal.json` de um canal em francês.
