# Motor de canais

Motor para fazer vídeos de YouTube de qualquer nicho, renderizados na própria máquina. Cada vídeo é um arquivo `roteiro.json` (narração + cenas); o motor narra, faz a trilha, confere o roteiro e renderiza. Não há código por vídeo, nem agentes aprovando o trabalho de outros agentes: o que um agente faz (a checagem de fatos, uma peça nova do kit), um código confere, e o que o código não mede sai escrito.

> **Estado (10/12/2026, versão 0.2.6).** O motor geral faz um vídeo inteiro a partir do JSON. Também já estão aqui o garimpo (canais gringos novos com estouros, hits gringos e o país onde o título traduzido ainda está livre, com pouca concorrência e RPM alto; pode rodar sozinho toda semana), a mídia com crédito (Pexels, Pixabay, Wikimedia), as amostras de voz, a marca (logo, banner, prancha, com o contraste das cores conferido), as capas, o CTA e o estilo do canal, a checagem de fatos, o modo automático, o comando que cria a pasta do canal e o que atualiza os canais que já existem. Ainda faltam o motor de mapa de satélite e o render em outra máquina.

## Baixar

Precisa do [Git](https://git-scm.com/) e do [Claude Code](https://claude.com/claude-code). Numa pasta fora do Google Drive, OneDrive, iCloud e Dropbox (ex.: `C:\projetos` no Windows, `~/projetos` no Mac e Linux):

```
git clone https://github.com/nxcxlxs7/motor-de-canais.git
cd motor-de-canais
node bin/instalar.mjs
```

Para pegar as novidades depois:

1. `git pull` na pasta do motor. Cada versão nova vem com uma entrada no [`CHANGELOG.md`](CHANGELOG.md), dizendo o que muda para quem tem canal.
2. Em cada canal, `node motor.mjs atualizar`: o ensaio, que só mostra o que faria. Depois, `node motor.mjs atualizar --aplicar`. Ele traz as skills e os agentes novos, troca os que o canal não mudou e não mexe no que é seu (o `CLAUDE.md` do canal, as pautas, o que você editou): disso, só mostra a diferença.

Não atualize no meio de um vídeo: termine o render antes. Canal criado antes da versão 0.2.0: na primeira vez, rode da pasta do motor, `node bin/atualizar.mjs <pasta do canal>` (o atalho antigo não conhece o `atualizar`).

## Criar um canal

Abra o Claude Code nesta pasta e diga "quero criar um canal de …" (ou "acha uma oportunidade", ou "quero modelar este canal em francês"). A skill `criar-canal` conduz:

1. **Oportunidade e idioma:** o garimpo acha canais gringos novos (até ~1 mês) com estouros de 50 mil+ views, avalia cada um inteiro (quantos estouros em quantos vídeos) e, no canal escolhido, ordena os países (um agente traduz o título para cada um, decide cada título parecido e diz de que país ele fala; o código busca e confere as decisões dele): primeiro os países em que ninguém fez a versão deles; entre os livres, o RPM (30 países em 17 línguas, em `motor/garimpo/linguas.json`) dividido pela concorrência, os canais do mesmo nicho na língua do país.
2. **Marca:** nomes conferidos no YouTube, amostras de voz para ouvir e 2 ou 3 pranchas de cores e fontes para escolher vendo (`node bin/marca.mjs`).
3. **Pasta do canal:** `node bin/novo-canal.mjs <pasta> --nome … --idioma … --marca …`, com o CLAUDE.md do canal, o atalho `motor.mjs` e as skills `pautas`, `produzir` e `niche-bending`.
4. **YouTube:** a lista do que configurar (foto, banner, descrição, palavras-chave, padrões de envio).
5. **Vídeos:** de dentro da pasta do canal.

## O que precisa

- **Node 20+**, **Python 3.10+** e **ffmpeg** (Windows, Mac ou Linux).
- Chaves (opcionais), em `~/.motor/chaves.env`, fora de qualquer repositório:
  - `ELEVENLABS_API_KEY`: voz da ElevenLabs. Sem ela, a voz grátis da Microsoft (Edge) funciona.
  - `PEXELS_API_KEY` e `PIXABAY_API_KEY`: vídeos e fotos grátis.

## Instalar

```
node bin/instalar.mjs
```

Confere a máquina, instala as dependências (Node e Python, num `.venv` só do motor) e cria o arquivo de chaves. Pode rodar de novo: só faz o que falta. Quando falta um programa, ele diz o comando para instalar.

## Um canal e seus vídeos

```
<canal>/
  canal.json                  nome, idioma, voz, volume da trilha, tema (cores e idioma dos números)
  videos/<vídeo>/
    roteiro.json              narração e cenas: a única coisa escrita por vídeo (docs/ROTEIRO.md)
    midia/                    clipes e fotos deste vídeo
    gerado/                   narração, timeline, trilha, compilado, partes do render (pode apagar)
    saida/                    final.mp4, celular.mp4, previa.mp4, folhas de quadros
```

A pasta do canal nunca deve ficar dentro do Google Drive, OneDrive, iCloud ou Dropbox: o cliente de sincronização reescreve arquivos enquanto o motor escreve. Mande para a nuvem só o que estiver pronto, da pasta `saida/`.

## Fazer um vídeo

```
node bin/motor.mjs <pasta do vídeo>                 narrar, trilha, compilar
node bin/motor.mjs <pasta do vídeo> contato 10 60   folha de quadros para revisar
node bin/motor.mjs <pasta do vídeo> render          saida/final.mp4
node bin/motor.mjs <pasta do vídeo> capa            capas do YouTube em saida/ (capa.json; docs/CAPA.md)
```

Da pasta do canal, o atalho é `node motor.mjs <vídeo> …`, e há mais: `fontes` e `fatos` (checagem de fatos), `conferir` (as regras antes da voz), `variedade` (o que se repete entre os vídeos do canal: o YouTube tira a monetização por "conteúdo genérico ou repetitivo"; `variedade auditar @canal` faz o placar de qualquer canal), `resultados` (o que cada vídeo testou e quanto fez contra os outros na mesma idade; [`docs/RESULTADOS.md`](docs/RESULTADOS.md)), `receita` (quando pedir inscrição, like e comentário, pelo que o nicho faz; [`docs/RETENCAO.md`](docs/RETENCAO.md)), `estado` (onde está cada vídeo), `consumo` (tokens gastos), `agendar` (garimpo da semana) e `atualizar`. A lista está no `CLAUDE.md` de cada canal.

## Checagem de fatos e modo automático

Antes da voz paga, o motor baixa uma cópia de cada fonte da pesquisa (`fontes`), um agente acha cada afirmação do roteiro nessas cópias e o código confere o trabalho dele (`fatos`): o trecho citado tem de estar na cópia, os números têm de bater, todo número do roteiro tem de ter sido checado. Com `autonomia` no `canal.json`, a proposta e a narração seguem sem esperar o dono quando `conferir` passa, dentro de um teto de crédito de voz ([`docs/AUTONOMIA.md`](docs/AUTONOMIA.md)). A escolha da pauta, a capa e a publicação ficam sempre com o dono.

## Testes

```
npm test                  rápido: compilar, estilo, contraste, molde, fatos, registro das peças
npm run test:quadros      quadros renderizados comparados com os esperados (Chrome, ~1 min)
node testes/ver-peca.mjs <fx.json>   uma peça do kit sobre o vídeo de teste, com a folha de quadros
```

O formato do roteiro está em [`docs/ROTEIRO.md`](docs/ROTEIRO.md); as peças, em [`motor/remotion/kit/LEIA-ME.md`](motor/remotion/kit/LEIA-ME.md).

## Colaborar

Mudanças no motor chegam por pull request, de quem é colaborador do repositório ou de uma cópia dele (fork):

1. `git pull` antes de começar.
2. Um ramo para a mudança: `git switch -c <nome-curto>`.
3. `npm test` passando. Mudou algo em `molde/` ou algo que quem tem canal precisa saber? Suba a versão no `package.json` e escreva no `CHANGELOG.md`.
4. `node bin/varrer.mjs` antes do push. Ele lê cada objeto que vai subir atrás de chave e de nome que não pode ir, porque o repositório é público. As chaves vêm de `~/.motor/chaves.env`; os nomes, dos canais ao lado do motor e de `~/.motor/nomes.txt` (um por linha), que fica só na sua máquina.
5. `git push -u origin <ramo>` e o pull request. O GitHub roda os testes e a varredura (`.github/workflows/testes.yml`). Não precisa de aprovação: com o teste passando, quem é colaborador junta, ou marca `gh pr merge --auto --squash` e o pedido entra sozinho quando o teste passar. Pedido de uma cópia (fork) entra quando um colaborador junta.

Com o Claude Code, basta pedir: "faz essa mudança no motor e abre um pull request". Depois que entra, todo mundo recebe com `git pull` e `node motor.mjs atualizar --aplicar` nos canais.

## Render leve

Renderizar na própria máquina é rápido, mas pesa na memória. O motor:
- copia para o render só a mídia daquele vídeo (por hardlink, sem ocupar disco);
- escolhe quantas abas do Chrome usar pela RAM livre na hora (`RENDER_CONCORRENCIA` fixa);
- renderiza em partes, cada uma num Chrome novo, e com pouca RAM divide cada parte em 4 pedaços (`SUB` fixa); se cair, rode de novo, porque as partes prontas são aproveitadas;
- limita o cache de quadros de vídeo a 20% da RAM livre (`RENDER_CACHE_VIDEO_MB` fixa);
- faz a trilha por trechos (~1,2 GB num vídeo de 11 min).

## Licenças

- **O motor:** MIT ([`LICENSE`](LICENSE)). A skill `niche-bending` (em `molde/`) mantém a licença MIT dela.
- **Efeitos sonoros e trilha:** sintetizados pelo próprio motor (`motor/py/trilha.py`), sem direito autoral de terceiros.
- **Remotion** (o renderizador): grátis para pessoa física e para empresa de até 3 pessoas. Acima disso, precisa de licença paga, e quem automatiza vídeo entra no plano "Automators". Leia remotion.dev/license antes de usar numa empresa.
- **Imagens e dados:** cada vídeo guarda o crédito da sua mídia em `midia/creditos.json`. Banco grátis, acervo oficial e foto de imprensa têm regras diferentes de uso comercial: confira as de cada fonte.
- **Voz da Microsoft (Edge):** serve para rascunho; para publicar, use uma voz com licença comercial.
