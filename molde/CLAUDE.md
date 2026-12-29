# {{nome}}

Canal em {{idioma}}. País: {{pais}}. Nicho: {{nicho}}. Modelo de origem: {{referencias}}. Criado em {{data}} pelo motor de canais.

**Você está na pasta de um canal, não no motor.** O motor que narra, monta e renderiza fica em `{{motor}}` (`canal.json` › `motor.caminho`; se essa pasta não existir neste computador, é a `motor-de-canais` ao lado da pasta do canal). Daqui, tudo passa pelo atalho `node motor.mjs …`. Não edite o motor desta pasta: se algo serviria para qualquer canal, anote em "Aprendizados" e avise o dono.

## Como trabalhar aqui

- **Próxima pauta:** skill `pautas` (o garimpo deste canal; só entra título inédito no idioma do canal).
- **Fazer um vídeo:** skill `produzir` (da pauta ao vídeo pronto, com os pontos em que o dono aprova).
- **Levar um formato gringo para cá:** skill `niche-bending`.
- **Estado dos vídeos:** `node motor.mjs estado` (lido das pastas). Este arquivo guarda regras, decisões do dono e aprendizados, não o estado de cada vídeo.
- **Comandos:**

```
node motor.mjs <vídeo>                    narrar, trilha e compilar (o vídeo fica em videos/<vídeo>/)
node motor.mjs <vídeo> contato 10 60 120  folha de quadros para revisar
node motor.mjs <vídeo> desenhos           cada desenho das animações sozinho e ampliado (saida/desenhos-*.jpg), antes do render
node motor.mjs <vídeo> render             videos/<vídeo>/saida/final.mp4 (+ "celular" para a versão de celular)
node motor.mjs <vídeo> studio             prévia ao vivo no navegador
node motor.mjs <vídeo> capa               saida/Capa<Vídeo>1.png, 2, 3… e a folha com o modelo, do videos/<vídeo>/capa.json
node motor.mjs <vídeo> capa <imagem> "LINHA 1" ["LINHA 2"]   uma capa só, sem JSON (opções em docs/CAPA.md do motor)
node motor.mjs midia folha <vídeo> <nome> "<busca>" [--fonte pexels|pixabay|wikimedia] [--tipo video|foto]
node motor.mjs midia baixar <vídeo> <nome> <números> [--como <arquivo>]
node motor.mjs garimpo rodar | novos | vigia | paises <id> --linguas xx | checar "<busca>" --detalhe | idiomas <buscas.json> | canal @handle | capas <folha.jpg> <ids>
node motor.mjs garimpo legenda <id> | comentarios <id> | mecanismos @canal [@outro…]   texto do hit, o que o público pergunta, palavras que puxam views
node motor.mjs vozes listar edge|elevenlabs [--lingua xx] | amostra <pasta> <texto.txt> <voz.json>…
node motor.mjs marca                      logo, banner e prancha em marca/ (antes, o contraste das cores; "marca contraste" só confere)
node motor.mjs cara [sugerir | versoes | ouvir <pasta>]   a cara deste canal perto das dos outros canais da máquina; as versões e as músicas
node motor.mjs estado                     em que etapa está cada vídeo e o que espera o dono (lido do disco)
node motor.mjs atualizar [--aplicar]      o que o molde novo do motor muda neste canal (depois de "git pull" no motor)
node motor.mjs consumo [--dias 7]         tokens do Claude Code gastos nesta pasta, por dia e por modelo
node motor.mjs agendar [--instalar]       garimpo da semana sozinho, toda segunda às 07:30 (--dia, --hora; --remover tira)
node motor.mjs limpar [--apagar]          o que ocupa disco (só mostra; --apagar apaga o seguro, com o OK do dono)
node motor.mjs <vídeo> modelo             o vídeo modelado: a fala (modelo.txt) e os trechos que o público mais repetiu
node motor.mjs <vídeo> estrutura          o mapa do modelo (estrutura.json) ao lado do nosso roteiro: o que falta, o que saiu do lugar
node motor.mjs <vídeo> print <nome> <link> "<trecho>"   print da fonte com marca-texto (governo, ciência ou jornalismo sério)
node motor.mjs <vídeo> fontes [--url <URL>]   cópias das fontes da pesquisa.md em fatos/fontes/ (para a checagem de fatos)
node motor.mjs <vídeo> fatos              confere a checagem de fatos (fatos/checagem.json, do agente checador-de-fatos)
node motor.mjs <vídeo> conferir           as regras que dá para medir, antes da voz (libera o modo automático)
node motor.mjs <vídeo> variedade          o roteiro contra a memória do canal: frase fixa, pedido, abertura, fecho, mídia já usada
node motor.mjs variedade [semear]         o placar do canal, o que se repete entre os vídeos (semear: o que está no ar entra na memória)
node motor.mjs resultados [--sem-rede]    as views de cada vídeo contra os outros na mesma idade, e o que cada um testou (docs/RESULTADOS.md do motor)
node motor.mjs resultados anotar <vídeo> <assunto|roteiro|duracao|titulo|capa> "<o que mudou>"   o teste de um vídeo já publicado
node motor.mjs resultados studio <vídeo> [--cliques 5,8] [--minutos 6:20]   o que só o YouTube Studio mostra (também --curva, --views, --inscritos, --likes, --comentarios)
node motor.mjs receita                    a receita de retenção e CTA: em que pé está e os números do Studio lado a lado
node motor.mjs receita ler <arquivo ou pasta>…   em que minuto cada concorrente pede inscrição, like e comentário, e com que frase
node motor.mjs <vídeo> apagar-sobras [publicado] [--apagar]   do vídeo só ficam o final e a thumb
```

O formato do `roteiro.json` está em `{{motor}}/docs/ROTEIRO.md`, e as peças do kit em `{{motor}}/motor/remotion/kit/LEIA-ME.md`.

## Regras do canal

O dono decide as regras; cada regra nova entra aqui, com a data. As de partida:
- **Título:** o do vídeo modelado, traduzido. O título é o que mais pesa. Assunto de um país (a marca, a loja, o órgão, a lei ou o lugar só existem lá) troca a peça pela do país do canal, com a página que prova o caso (21/12/2026). Três exceções têm título nosso, numa fórmula de título já provada no nicho (skill `pautas`): a pauta de sequência (a lacuna que o hit deixou; 07/12/2026), a de transplante (o assunto de um hit de outro nicho no tema do canal; 19/12/2026) e a de troca de assunto (o título já foi feito no país: a frase fica e entra outro assunto com prova; 28/12/2026). Título nosso deixa uma pergunta, traz um detalhe de verdade e usa uma frase que ainda rende este mês, e a frase varia de um vídeo para o outro (`{{motor}}/docs/TITULOS-E-CAPAS.md`).
- **País livre só com título inédito:** se alguém já publicou a versão do país do canal, ou uma na língua dele que não fala de país nenhum, e ela pegou, a pauta está tomada (21/12/2026: com 10 mil views ou mais; com menos e mais de 7 dias, não pegou e não tira; com menos e até 7 dias, o dono decide). Conta o país, não só a língua (17/12/2026): cópia sobre outro país é 🟡, e o dono decide. Tema igual com título bem diferente não tira. Quem confere é o agente `paises`, e `node motor.mjs garimpo paises <id>` confere o trabalho dele por código (10/12/2026).
- **Estrutura do modelo (14/12/2026):** cada vídeo traz a estrutura do vídeo que ele modela (o gancho, as promessas, as viradas, as chamadas do meio, na ordem), com texto, fatos e casos nossos. O mapa fica em `estrutura.json`, cada bloco do roteiro diz que ponto traz, e o `conferir` cobra (`{{motor}}/docs/ESTRUTURA.md`). Nunca a frase do modelo.
- **Propor antes de narrar:** título, gancho e estrutura vão para o dono antes de gastar voz, salvo o que ele deixou automático em `canal.json` › `autonomia` (`{{motor}}/docs/AUTONOMIA.md`): aí a proposta fica em `proposta.md` e a voz sai quando `node motor.mjs <vídeo> conferir` passa sem pendência.
- **Link do modelado:** toda pauta ou proposta vai no chat com o link do vídeo gringo de origem, por extenso.
- **Capa:** **Feita com: a perguntar** (29/12/2026: antes da primeira capa, pergunte se o criador já tem com o que fazer a thumb; se não tem, mostre as opções pagas e as gratuitas de `{{motor}}/docs/CAPA.md`, e escreva a resposta aqui). Sai das capas dos concorrentes do tema (baixar as de mais views, mostrar a folha referência × nossa). Se os concorrentes usam uma capa só, subir uma só, a mais parecida com a deles. Num assunto de um país, a capa troca a peça do lugar (a marca, a loja, a placa, o dinheiro) junto com o título; da capa do modelo fica a ideia (24/12/2026). A frase tem 2 ou 3 palavras e um gatilho: mexe com quem nunca viu o vídeo, e o vídeo cumpre. Não repete a de outro vídeo do canal (`capas.json` guarda, e o comando `capa` avisa; 28/12/2026).
- **Tags:** as das referências; se elas não usam, deixar vazio.
- **Descrição:** sem a lista de fontes (ela fica em `pesquisa.md`); os créditos de imagem e de voz ficam.
- **Fatos conferidos antes da voz (08/12/2026):** o agente `checador-de-fatos` acha cada afirmação do roteiro nas cópias das fontes, e `node motor.mjs <vídeo> fatos` confere o trabalho dele por código. Narração só com o `fatos` sem pendência.
- **Diretrizes do YouTube:** `{{motor}}/docs/DIRETRIZES.md`. Roteiro sempre nosso (nunca traduzido do modelo), toda mídia com crédito, nada de outro canal ou TV, tragédia nunca como isca. A checagem do §8 roda antes de cada entrega.
- **CTA:** o que está em `canal.json` › `cta` (etiqueta de inscrição e like, pedido do narrador e tela final), escolhido pelo dono na criação. Mudar só com ele. O texto do pedido e do fechamento é novo a cada vídeo (regra da variedade, abaixo).
- **Retenção e CTA (28/12/2026):** quando pedir a inscrição, o like e o comentário, presos a quê, como abrir e como fechar está em `referencias/receita.md`, feita do que os concorrentes deste nicho fazem e dos números deste canal no Studio (`{{motor}}/docs/RETENCAO.md`). Nunca com os números de outro canal. Todo roteiro novo segue a receita, com texto novo a cada vídeo. Ela diz o que está provado e o que é hipótese; a do começo é hipótese, e o `estado` lembra de refazê-la quando houver curva para ler. Mudar a receita ou o `cta` só com o dono, e vídeo já narrado fica como está.
- **Animação no lugar do genérico (10/12/2026):** cena sem imagem do assunto, ou cuja fala explica o que a filmagem não mostra (rota, comportamento, tamanho), vira animação (`cena`, `diagrama` ou `mapa`, com desenhos do canal), não mar, céu ou cidade genéricos. Com `canal.json` › `animacao.cadaMinutos`, o compilar avisa o trecho longo sem animação. Cada bicho é desenhado a partir de uma foto de referência dele, mão e corpo humano só na escala certa, os desenhos de uma cena com o mesmo acabamento, e todos passam pela folha do `desenhos` antes do render (21/12/2026; skill `produzir`, passos 7 e 10).
- **Um teste por vídeo (22/12/2026):** cada pauta diz o que muda em relação aos vídeos anteriores, uma peça só (assunto, estrutura do roteiro, duração, título ou capa), ou que não testa nada; vai no `pauta.json`, campo `teste`. Antes de escolher pauta, `node motor.mjs resultados`. O que rendeu em 2 vídeos é proposto ao dono e, com o OK dele, vai para os "Aprendizados".
- **Variedade (10/12/2026):** o YouTube tira a monetização do canal inteiro por "conteúdo genérico ou repetitivo". O pedido de inscrição, o aviso, o convite para comentar e o fechamento são escritos de novo a cada vídeo (nada de slogan na fala), a abertura e a estrutura mudam de um vídeo para o outro, e a mesma imagem não volta no vídeo nem em outro vídeo do canal. A memória do canal (`variedade.json`, gravada no render) é do canal e o `apagar-sobras` não mexe nela; o `conferir` e `node motor.mjs <vídeo> variedade` comparam o roteiro com ela. Os avisos mostram o costume que passa com outras palavras (expressão curta, molde da abertura e da despedida): leia antes de narrar. Termo do nicho que precisa repetir (nome de órgão, de lei): `canal.json` › `variedade.permitidas`.
- **Estilo:** o que está em `canal.json` › `estilo` (os gráficos por cima do vídeo: fonte, cor, movimento e quantas peças por minuto), escolhido pelo dono. Sem ele, o canal usa as peças de sempre, e a skill `produzir` propõe um estilo no ensaio do primeiro vídeo. Mudar só com ele.
- **Print da fonte (14/12/2026, pedido do dono):** quando a fala traz um dado que está num site confiável (governo, ciência, jornalismo sério), o vídeo pode mostrar a página com um marca-texto passando no trecho (`{{motor}}/docs/PRINT.md`). Cada vídeo decide se usa e quantas vezes, sem repetir o padrão do anterior. Site fora da lista só com o OK do dono (`canal.json` › `fontesConfiaveis`). O jeito e a cor do canal ficam em `canal.json` › `print`.
- **Cara do canal (14/12/2026):** o que está em `canal.json` › `musica`, `edicao` e `marca.molde` (música, legenda, caixas, transição, cor dos clipes, etiqueta, tela final, selo e banner), para o canal não sair igual aos outros do dono (`{{motor}}/docs/CARA.md`). Mudar só com ele, a partir de um vídeo novo e depois de ele ver o antes e o depois.
- **Navegador (15/12/2026, pedido do dono):** toda aba que a sessão abre no navegador para ler algo (uma transcrição, os dados de um vídeo, uma fonte) é fechada assim que termina de ler. A de vídeo do YouTube principalmente: aberta, a reprodução automática segue tocando outros vídeos sozinha, por horas. O que o `modelo` e o `garimpo` leem pelo yt-dlp não precisa de navegador.
- **Nome do arquivo entregue (15/12/2026, pedido do dono):** o vídeo que vai para o dono (PC de casa, upload no YouTube) leva o título na língua do canal no nome, nunca palavra em português (`-final`, `-completo`) nem só `final.mp4`. `node motor.mjs <vídeo> entregar` faz `saida/entrega/<título>.mp4` (o título vem do `pauta.json`), um link para o `saida/final.mp4` que não ocupa disco a mais: é esse arquivo que se manda. No disco o render continua `final.mp4`, porque o motor procura esse nome.
- **Horário de postagem:** {{horario}}.
- **Apagar as sobras (01/12/2026):** do vídeo só ficam o render final e a thumb. Logo depois do render, com a capa e a publicação prontas, `apagar-sobras --apagar` tira a mídia, a narração, o roteiro, a pesquisa, as transcrições e o cache; depois que o dono publica, `apagar-sobras publicado --apagar` tira o título, a descrição e os créditos.
- **Postar:** só o dono publica. O motor entrega o vídeo pronto em `videos/<vídeo>/saida/`.

## Identidade

`marca/` (logo.png, banner.png, prancha.jpg) e `canal.json` › `tema` (cores, fontes, idioma dos números), `musica`, `edicao` e `estilo` (se houver) e `voz`.

## Aprendizados

O que o dono corrigiu e o que deu certo, com data. Uma linha por item.
