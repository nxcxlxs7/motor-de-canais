# Motor de canais

Motor para fazer vídeos de YouTube de qualquer nicho, renderizados na própria máquina. Cada vídeo é um arquivo `roteiro.json` (narração + cenas); o motor narra, faz a trilha, confere o roteiro e renderiza. Não há código por vídeo, nem agentes conferindo cada passo: a conferência é feita por código.

> **Estado (07/12/2026).** O motor geral faz um vídeo inteiro a partir do JSON. Também já estão aqui o garimpo (hits gringos e idioma livre pela ordem do RPM), a mídia com crédito (Pexels, Pixabay, Wikimedia), as amostras de voz, a marca (logo, banner, prancha), as capas, o CTA do canal e o comando que cria a pasta do canal. Ainda faltam o motor de mapa de satélite e o render em outra máquina.

## Baixar

Precisa do [Git](https://git-scm.com/) e do [Claude Code](https://claude.com/claude-code). Numa pasta fora do Google Drive, OneDrive, iCloud e Dropbox (ex.: `C:\projetos` no Windows, `~/projetos` no Mac e Linux):

```
git clone https://github.com/nxcxlxs7/motor-de-canais.git
cd motor-de-canais
node bin/instalar.mjs
```

Para pegar as novidades depois: `git pull` na pasta do motor.

## Criar um canal

Abra o Claude Code nesta pasta e diga "quero criar um canal de …" (ou "acha uma oportunidade", ou "quero modelar este canal em francês"). A skill `criar-canal` conduz:

1. **Oportunidade e idioma:** o garimpo acha um hit gringo da semana, a origem dele e o primeiro idioma (na ordem do RPM, `motor/garimpo/linguas.json`) em que o título traduzido ainda não existe.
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

O formato do roteiro está em [`docs/ROTEIRO.md`](docs/ROTEIRO.md); as peças, em [`motor/remotion/kit/LEIA-ME.md`](motor/remotion/kit/LEIA-ME.md).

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
