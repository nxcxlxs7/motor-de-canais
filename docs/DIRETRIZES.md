# Diretrizes do YouTube para os canais do motor

> Trazido em 28/11/2026, a pedido do dono, de uma pesquisa feita para outro canal (páginas oficiais lidas em 24/09/2026, com a fonte em cada ponto) e das regras de título e de descrição de lá, reescrito para qualquer nicho de canal dark. As regras do YouTube mudam: antes de criar um canal num nicho sensível, e no máximo a cada 3 meses, confira de novo as páginas citadas (os números entre colchetes são o fim do endereço `support.google.com/youtube/answer/<número>`). Isto não é aconselhamento jurídico.

**O que derruba um canal dark quase nunca é o direito autoral.** É o YouTube achar que o canal é **reutilizado** (material de outros, sem trabalho próprio) ou **inautêntico** (fábrica de vídeos iguais). E a decisão vale para o canal inteiro: alguns vídeos fracos tiram o anúncio de todos.

## 1. Monetização: o que o YouTube não paga

- **Entrada no YPP** (o programa que libera os anúncios): 1.000 inscritos e 4.000 horas assistidas em 12 meses, ou 1.000 inscritos e 10 milhões de views de Shorts em 90 dias [72851]. A partir de 01/02/2027, quem entrar precisará de 8.000 horas em 365 dias ou 20 milhões de views de Shorts em 90 dias; quem já estiver dentro só precisa aceitar os termos novos no YouTube Studio até 31/01/2027 (anúncio de 10/08/2026, blog.youtube). A revisão olha o canal inteiro, com sistema automático e pessoas.
- **Conteúdo reutilizado:** material que já existe no YouTube ou na internet, publicado sem comentário original significativo, sem modificação substancial e sem valor educativo ou de entretenimento acrescentado. Não depende de copyright nem de permissão: material liberado ou de domínio público também cai aqui se só for reposto. Não passam: o vídeo que muitos canais já subiram e a voz que só lê um texto que não é seu (matéria, comunicado, roteiro de outro canal) [1311392].
- **Conteúdo inautêntico** (era "conteúdo repetitivo" até 15/07/2025): o feito em massa a partir de um molde, genérico ou repetitivo; o "insatisfatório ou desagradável" (repetir tema perturbador, como violência ou perda, sem uma história coesa; vídeo feito só para chocar; imagem ou narrativa realista enganosa, como fazer crer numa morte que não houve); e personas de IA em temas sensíveis [1311392].
- **O que passa:** roteiro próprio, pesquisa própria, uma história coesa e edição com trabalho que se vê (peças, mapas, dados). Usar IA, inclusive a voz, é permitido para contar uma história própria e bem pesquisada. Perguntado se narração de IA leva a "conteúdo reutilizado", um funcionário do YouTube respondeu "não necessariamente": o que conta é o vídeo ser original (FAQ da comunidade do YouTube, 2025).

## 2. Modelar um gringo sem virar cópia (o jeito do motor)

O motor modela hits gringos, e o título é o do modelo traduzido (regra do dono). Todo o resto tem de ser nosso:

- **Nunca traduzir nem ler o roteiro do modelo.** A transcrição dele serve para estudar a estrutura, os ganchos e o ritmo. O texto é escrito do zero, a partir da pesquisa do vídeo (fatos com fonte) e com os dados do país do canal (leis, preços, órgãos, marcas). Tradução pura é justamente a "voz lendo um texto que não é seu", e o YouTube já dubla o original.
- **A estrutura vem, a frase não (regra do dono, 14/12/2026).** O que o modelo faz para segurar a pessoa (o gancho, as promessas, as viradas, a ordem) vai para o `estrutura.json` descrito com as nossas palavras, e o roteiro segue esse mapa com casos, contas e cenas nossos (`docs/ESTRUTURA.md`). Se uma cena nossa só troca os nomes da cena do modelo, ela ainda é dele: troque a cena e mantenha a função.
- **Nunca usar imagem, trecho ou capa do modelo**, nem de outro canal ou de emissora. A capa segue o molde das capas do tema, montada com material nosso.
- **Cada vídeo com foco próprio.** Variar a abertura, a ordem dos blocos e as peças de um vídeo para o outro. Nada de introdução idêntica em todos, nem do mesmo esqueleto com outro assunto colado.
- **Frase fixa do narrador é o que mais pesa (10/12/2026).** Em 12/2026 um canal dark perdeu a monetização por "conteúdo genérico ou repetitivo" com 13 de 30 vídeos fechando com a mesma frase. O pedido de inscrição, o aviso ("isto não é conselho"), o convite para comentar e o fechamento são escritos de novo a cada vídeo, sem slogan na fala (o slogan da marca fica na tela final), e a mesma imagem não volta no mesmo vídeo nem em outro vídeo do canal. O `conferir` mede isso contra a memória do canal (`variedade.json`, gravada no render): `node motor.mjs <vídeo> variedade` mostra o que repete, e `node motor.mjs variedade`, o placar do canal inteiro. Desde 27/12/2026 ele também avisa o costume que passa com outras palavras (a mesma expressão curta, a despedida que faz sempre os mesmos gestos, a abertura que começa sempre do mesmo jeito): num canal com 20 vídeos sem nenhuma frase repetida, 16 despedidas agradeciam e 14 vídeos diziam a mesma expressão de 3 palavras.
- **O título também tem molde (28/12/2026).** Trocar só o assunto numa frase que o canal já usou em metade dos vídeos é o esqueleto repetido que o público vê primeiro. O `conferir` e o `variedade` avisam (`docs/TITULOS-E-CAPAS.md`).
- **Quantidade não salva canal.** Muitos vídeos parecidos, com voz de IA e roteiro genérico, é o retrato do que o YouTube chama de "content farming". Um vice-presidente de segurança do YouTube disse, em 07/2026, que isso não é bem-vindo no YPP (TechCrunch, 20/07/2026).

## 3. Voz de IA e o selo de "conteúdo alterado ou sintético"

- **O selo é obrigatório** (no envio, em "AI use") quando a IA faz uma pessoa real parecer dizer ou fazer algo, altera filmagem de um evento real ou cria uma cena realista que não aconteceu. Música feita por IA (inclusive a ElevenLabs Music) também exige [14328491].
- **Narrador genérico** da biblioteca da ElevenLabs não aparece nos exemplos da página. Pela letra dela, não exige o selo, mas isso é interpretação. Marcar "sim" não reduz alcance nem monetização, segundo o YouTube, mas o rótulo aparece para o público.
- **Quem decide o selo é o criador de cada canal, na criação** (regra do dono, 28/11/2026), olhando como o canal modelado faz: abrir 2 ou 3 vídeos do modelo e ver se a descrição traz "Como este conteúdo foi feito › Conteúdo alterado ou sintético" (na página, o texto em inglês é "Altered or synthetic content"). A escolha vai para o `CLAUDE.md` do canal. Com música de IA ou cena realista feita por IA, o selo é obrigatório de qualquer jeito.
- **Miniatura feita com IA não pede o selo** (lido na página em 29/12/2026): ela põe a miniatura entre as ajudas de produção que não precisam ser declaradas, ao lado do roteiro e do título [14328491]. A mesma página exige o selo da cena realista que não aconteceu, e não diz como fica a miniatura que mostra uma. Por isso a capa de IA mostra algo que o vídeo tem, sem inventar acontecimento; na dúvida, vai ao dono, nos "Riscos". A declaração do vídeo segue o que está dentro dele.
- **Nunca** dar a entender que o narrador é humano (nada de "Narrado por <nome de pessoa>"), imitar a voz de uma pessoa real ou "dar voz" a uma vítima ou a um morto (a política de assédio proíbe simular uma vítima narrando o que sofreu) [2802268].
- **ElevenLabs:** uso comercial só em plano pago (no grátis, o título precisa levar "elevenlabs.io"); gerar pelo Text to Speech, que é a API que o motor usa, e não pelo Studio, cujos termos falam em uso pessoal fora do plano Enterprise; recurso marcado "beta" não tem licença comercial. O dono de uma voz da biblioteca pode tirá-la do ar, com aviso de 30 dias a 2 anos, ou sem aviso; o áudio já gerado continua valendo. Para o narrador fixo de um canal, prefira voz com aviso longo.
- O YouTube pode pôr o selo sozinho (detecção própria, metadados C2PA). Quem deixa de declarar quando era obrigatório, de forma repetida, pode perder vídeos ou sair do YPP [14328491].

## 4. Imagem, vídeo, música e mapa

- **Toda mídia com origem e licença registradas** em `midia/creditos.json` (o `midia baixar` grava). O compilar avisa o arquivo sem crédito. Os créditos vão para a descrição; o `creditos.json` fica até publicar e depois sai com o resto (regra do dono de fechar o vídeo, 01/12/2026), e a descrição publicada passa a ser o registro. Mídia própria (gravada ou desenhada pelo dono): uma linha com `"fonte": "própria"`. Sem a origem não há como contestar uma reivindicação, e o vídeo oficial de onde veio a imagem pode sair do ar.
- **Bancos e acervos:** Pexels e Pixabay (licença própria, uso comercial liberado); Wikimedia, cada arquivo com a sua licença (CC BY pede crédito; **NC não serve para canal monetizado**).
- **Imagem de imprensa** (montadora, companhia aérea, press kit): os termos costumam proibir uso comercial. Só com o termo conferido e anotado no crédito.
- **Print de site (14/12/2026):** só pela peça `print` (`docs/PRINT.md`), de fonte confiável, como citação: uma frase marcada, a fonte escrita na tela, poucos segundos e a nossa explicação por cima. Nunca a matéria inteira, a foto da matéria ou uma sequência de prints: aí vira reprodução (e conteúdo reutilizado). Citação não é permissão: a regra muda de país para país, e o site pode reclamar.
- **Nunca** baixar vídeo de outro canal, de TV ou do YouTube. Crédito não legaliza a cópia, e voz por cima não é transformação [9783148].
- **Música:** a trilha do motor é sintetizada, sem direitos. Música de IA exige o selo; música de terceiros (`"musica": {"arquivo": …}`), só com licença para vídeo monetizado, anotada no `credito`.
- **Mapas** (para o motor de satélite): EOX Sentinel-2 cloudless **2016** é CC BY (pode, com crédito); as versões de 2018 em diante são CC BY-NC-SA, proibidas em canal monetizado. Esri World Imagery exige permissão escrita para vídeo comercial. GADM não é comercial. Dado do OpenStreetMap leva "© OpenStreetMap contributors".
- **Imagem realista gerada por IA** mostrando o que não aconteceu não é monetizável e exige o selo. Rosto humano gerado por IA: não usar.

## 5. Temas sensíveis

- **As diretrizes da comunidade valem para todo vídeo**, com ou sem anúncio. Violência feita para chocar (agressão, cadáver) é proibida. A exceção EDSA (educativo, documental, científico ou artístico) exige o contexto **dentro do vídeo**, na imagem ou na fala; título e descrição não bastam. Mesmo com a exceção, o vídeo pode ganhar restrição de idade: some para menores e para quem não fez login, e fica com pouco ou nenhum anúncio [2802008] [6345162] [2802167].
- **Faixas de anúncio** (diretrizes para anunciantes) [6162278] [9725604]:
  - sangue, ferimento e imagem chocante limitam ou zeram;
  - morte mostrada fica sem anúncio fora de contexto educativo ou documental, e morte com sofrimento extremo fica sem anúncio em qualquer contexto;
  - jovem em sofrimento fica sem anúncio;
  - lucrar com tragédia (desastre, atentado, violência em massa) não é monetizável;
  - reportagem não gráfica sobre tema controverso pode ter anúncio completo.
- **Palavrão:** na maioria das frases limita o anúncio; palavrão forte no título ou na miniatura zera; bipado ou silenciado conta como encoberto.
- **Na revisão humana**, o revisor olha o pacote (vídeo, título, miniatura, descrição, tags) e pergunta: informar ou chocar? A decisão dele é final [9269751].
- **Privacidade e assédio:** nada de zombar da morte ou do ferimento de pessoa identificável, humilhar menor ou mostrar endereço, telefone ou nome completo de vítima ou testemunha. Quem aparece pode pedir remoção, e o YouTube pode dar um prazo para cortar ou borrar [7671399] [2802268] [2801999].
- **Ninguém é criminoso antes da condenação:** suspeito, acusado, preso.
- **Conselho especializado** (lei, saúde, dinheiro): o narrador de IA não se apresenta como especialista humano. Ele relata e diz de onde veio (a lei, o órgão, a empresa).
- **No motor:** acidente, desastre e morte entram só como informação, sem imagem do sofrimento, sem deboche e sem a tragédia como isca. Pauta com um desses temas vai ao dono antes da proposta.

## 6. Título, miniatura e descrição

- **Entregar o que promete.** A política de spam proíbe título, miniatura ou descrição enganosos que levam a um vídeo que não entrega o prometido; desde 12/2024 o YouTube também remove "clickbait grave" [2801973]. Com o título do modelo traduzido, confira que o nosso vídeo entrega o que ele promete.
- **Miniatura:** sem imagem realista alterada por IA mostrando o que não aconteceu, sem sangue, ferimento ou rosto de menor sem borrar, sem palavrão. Emoji sobre tema grave diminui a chance da exceção EDSA.
- **Descrição:** os créditos de imagem e de voz (regra do dono: sem a lista de fontes). Uma linha sobre a origem do material ajuda contra o rótulo de reutilizado.

## 7. Reivindicações e strikes

- **Content ID:** só quem tem direito exclusivo pode reivindicar. Contestar só com prova (licença, origem): crédito ou ter uma cópia não são motivos válidos. Contestando em até 5 dias, a receita fica guardada desde o primeiro dia e vai para quem tiver razão [2797454] [7000961].
- **Strike de direitos autorais** remove o vídeo; com 3 em 90 dias, o canal e os canais ligados à mesma conta podem ser excluídos. Os strikes das diretrizes da comunidade contam à parte: o primeiro problema costuma ser só um aviso; depois, 1 semana sem publicar, 2 semanas, e o terceiro em 90 dias pode remover o canal [2814000] [2802032].
- **Contranotificação** (DMCA) significa aceitar ser processado nos EUA: só com advogado.
- **Recebeu strike, reivindicação, carta ou pedido de remoção:** pare e leve ao dono antes de qualquer resposta.

## 8. Checagem antes do render (skill `produzir`)

Os itens 1 a 5 se conferem antes do render, porque depois dele o roteiro, a pesquisa e a mídia saem (as sobras do vídeo são apagadas: só ficam o final e a thumb). Os itens 6 e 7 se conferem com a capa e o título.

1. O roteiro é nosso: escrito do zero, não traduzido do modelo, com fontes em `pesquisa.md` e dados do país do canal. Os fatos passaram pela checagem (`node motor.mjs <vídeo> fatos` sem pendência), antes da narração.
2. Foco próprio e sem frase fixa: abertura, fecho, pedido de inscrição e aviso escritos de novo; estrutura diferente das dos últimos vídeos; nenhuma mídia repetida no vídeo nem já usada em outro (`node motor.mjs <vídeo> variedade`, que o `conferir` também roda; o `compilar` avisa a mídia repetida no vídeo).
3. `compilar` sem aviso de crédito: toda mídia com origem e licença.
4. Nada de imagem ou trecho do modelo, de outro canal, de TV ou do YouTube.
5. Tema sensível: contexto dentro do vídeo, sem imagem chocante, sem deboche, sem nome completo ou dado de vítima ou de menor.
6. Título e miniatura entregam o que o vídeo mostra; sem palavrão e sem imagem de IA enganosa.
7. Selo de IA: o que o criador decidiu na criação do canal (`CLAUDE.md` do canal). Música de IA ou cena realista feita por IA no vídeo: selo obrigatório. Só a miniatura de IA: não pede (§3).
8. O que ficou em dúvida vai ao dono, numa seção "Riscos" do `publicacao.md`, antes de publicar.

## O que não está confirmado

- O YouTube não dá número para uma transformação ser "significativa": nem quanto de narração, nem quanto tempo de clipe.
- Se o narrador genérico de IA exige o selo: é leitura da página, não regra escrita.
- A data de 16/07/2026 da divisão nova do conteúdo inautêntico veio da imprensa.
- Não foram pesquisados: a lei brasileira (LGPD, voz e imagem), direito de imagem fora dos EUA, impostos sobre a receita do YouTube.
