# {{nome}}

Canal em {{idioma}}. País: {{pais}}. Nicho: {{nicho}}. Modelo de origem: {{referencias}}. Criado em {{data}} pelo motor de canais.

**Você está na pasta de um canal, não no motor.** O motor que narra, monta e renderiza fica em `{{motor}}` (`canal.json` › `motor.caminho`). Daqui, tudo passa pelo atalho `node motor.mjs …`. Não edite o motor desta pasta: se algo serviria para qualquer canal, anote em "Aprendizados" e avise o dono.

## Como trabalhar aqui

- **Próxima pauta:** skill `pautas` (o garimpo deste canal; só entra título inédito no idioma do canal).
- **Fazer um vídeo:** skill `produzir` (da pauta ao vídeo pronto, com os pontos em que o dono aprova).
- **Levar um formato gringo para cá:** skill `niche-bending`.
- **Comandos:**

```
node motor.mjs <vídeo>                    narrar, trilha e compilar (o vídeo fica em videos/<vídeo>/)
node motor.mjs <vídeo> contato 10 60 120  folha de quadros para revisar
node motor.mjs <vídeo> render             videos/<vídeo>/saida/final.mp4 (+ "celular" para a versão de celular)
node motor.mjs <vídeo> studio             prévia ao vivo no navegador
node motor.mjs <vídeo> capa               saida/Capa<Vídeo>1.png, 2, 3… e a folha com o modelo, do videos/<vídeo>/capa.json
node motor.mjs <vídeo> capa <imagem> "LINHA 1" ["LINHA 2"]   uma capa só, sem JSON (opções em docs/CAPA.md do motor)
node motor.mjs midia folha <vídeo> <nome> "<busca>" [--fonte pexels|pixabay|wikimedia] [--tipo video|foto]
node motor.mjs midia baixar <vídeo> <nome> <números> [--como <arquivo>]
node motor.mjs garimpo rodar | checar "<busca>" --detalhe | idiomas <buscas.json> | canal @handle | capas <folha.jpg> <ids>
node motor.mjs garimpo legenda <id> | comentarios <id> | mecanismos @canal [@outro…]   texto do hit, o que o público pergunta, palavras que puxam views
node motor.mjs vozes listar edge|elevenlabs [--lingua xx] | amostra <pasta> <texto.txt> <voz.json>…
node motor.mjs marca                      logo, banner e prancha em marca/
node motor.mjs limpar [--apagar]          o que ocupa disco (só mostra; --apagar apaga o seguro, com o OK do dono)
node motor.mjs <vídeo> fechar [publicado] [--apagar]   do vídeo só ficam o final e a thumb
```

O formato do `roteiro.json` está em `{{motor}}/docs/ROTEIRO.md`, e as peças do kit em `{{motor}}/motor/remotion/kit/LEIA-ME.md`.

## Regras do canal

O dono decide as regras; cada regra nova entra aqui, com a data. As de partida:
- **Título:** o do vídeo modelado, só traduzido. O título é o que mais pesa. Exceção (07/12/2026): a pauta de sequência (a lacuna que o hit deixou; skill `pautas`) tem título nosso, numa fórmula de título já provada no nicho.
- **Idioma livre só com título inédito:** se alguém já publicou o título traduzido (com quaisquer views), a pauta está tomada. Tema igual com título bem diferente não tira.
- **Propor antes de narrar:** título, gancho e estrutura vão para o dono antes de gastar voz.
- **Link do modelado:** toda pauta ou proposta vai no chat com o link do vídeo gringo de origem, por extenso.
- **Capa:** sai das capas dos concorrentes do tema (baixar as de mais views, mostrar a folha referência × nossa). Se os concorrentes usam uma capa só, subir uma só, a mais parecida com a deles.
- **Tags:** as das referências; se elas não usam, deixar vazio.
- **Descrição:** sem a lista de fontes (ela fica em `pesquisa.md`); os créditos de imagem e de voz ficam.
- **Diretrizes do YouTube:** `{{motor}}/docs/DIRETRIZES.md`. Roteiro sempre nosso (nunca traduzido do modelo), toda mídia com crédito, nada de outro canal ou TV, tragédia nunca como isca. A checagem do §8 roda antes de cada entrega.
- **CTA:** o que está em `canal.json` › `cta` (etiqueta de inscrição e like, pedido do narrador e tela final), escolhido pelo dono na criação. Mudar só com ele.
- **Estilo:** o que está em `canal.json` › `estilo` (os gráficos por cima do vídeo: fonte, cor, movimento e quantas peças por minuto), escolhido pelo dono. Sem ele, o canal usa as peças de sempre, e a skill `produzir` propõe um estilo no ensaio do primeiro vídeo. Mudar só com ele.
- **Horário de postagem:** {{horario}}.
- **Fechar o vídeo (01/12/2026):** do vídeo só ficam o render final e a thumb. Logo depois do render, com a capa e a publicação prontas, `fechar --apagar` tira a mídia, a narração, o roteiro, a pesquisa, as transcrições e o cache; depois que o dono publica, `fechar publicado --apagar` tira o título, a descrição e os créditos.
- **Postar:** só o dono publica. O motor entrega o vídeo pronto em `videos/<vídeo>/saida/`.

## Identidade

`marca/` (logo.png, banner.png, prancha.jpg) e `canal.json` › `tema` (cores, fontes, idioma dos números), `estilo` (se houver) e `voz`.

## Aprendizados

O que o dono corrigiu e o que deu certo, com data. Uma linha por item.
