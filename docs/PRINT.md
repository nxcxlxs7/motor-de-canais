# Print da fonte com marca-texto

Desde 14/12/2026 (0.2.14). Pedido do dono: "o narrador fala x assunto e isso tem em algum site (deve ser somente de fontes confiáveis como sites do governo e jornalismo sério) e mostra o print da informação passando por um marca-texto, fica bem legal e mostra que a gente tirou a informação de uma fonte".

É opcional. Cada vídeo decide se usa, quantas vezes e em que fala. O canal decide o jeito e a cor.

## Como fazer

1. Com os fatos conferidos (`fatos` sem pendência), escolha a fala que ganha com a prova na tela: o número que surpreende, a regra que quase ninguém conhece, o que o público duvidaria. O link e o trecho já estão na checagem (`fatos/checagem.json`).
2. Fotografe a página:

   ```
   node motor.mjs <vídeo> print <nome> <link> "<trecho>"
   ```

   O trecho é copiado **palavra por palavra** da página, na língua dela, com 12 a 320 caracteres (uma frase). PDF também serve: o motor acha a página e desenha só aquele pedaço.
3. Ponha a cena no `fx` do roteiro, com o marca-texto no ritmo da fala:

   ```json
   {"tipo": "print", "print": "taxa", "em": "taxa:esquece-0.2", "ate": "taxa:noite+1", "realce": {"em": "taxa:taxa", "ate": "taxa:turista+0.3"}}
   ```

4. `rapido` e `contato`: olhe a folha de quadros, como em qualquer peça.

| propriedade | o que faz |
|---|---|
| `print` | o nome dado no comando |
| `em`, `ate` | entra e sai. De 3,5 s a 14 s, com tempo de ler o trecho (o `compilar` avisa) |
| `realce` | `{"em", "ate"}`: quando o marca-texto começa e termina. Sem ele, começa 1,5 s depois da entrada, no ritmo de leitura |
| `jeito` | `folha` (a página numa folha sobre o clipe desfocado), `cheia` (a página toma a tela) ou `recorte` (papel rasgado sobre a cor do canal) |
| `cor` | a cor do marca-texto (padrão `#FFE14A`, amarelo) |

No `canal.json`, `"print": {"jeito": "recorte", "cor": "#8FE3FF"}` vale para todos os vídeos do canal, e `"print": false` diz que o canal não usa.

O nome do site fica na tela o tempo todo, com a data da matéria quando a página informa. O print entra sozinho: nenhuma outra peça ao mesmo tempo.

## Quais sites podem

`node motor.mjs print fonte <link>` responde se o site pode. Passam:

- **governo, justiça, forças armadas e universidade**, pelo final do endereço (`.gov`, `.gov.br`, `.gouv.fr`, `.gob.es`, `.jus.br`, `.edu`, `.ac.uk`…);
- **a lista do motor**, em `motor/lib/fontes-confiaveis.json`: órgãos oficiais com outro endereço, organismos internacionais, revistas e institutos de ciência, agências e jornais sérios;
- **a lista do canal**, em `canal.json` › `"fontesConfiaveis": ["site.com"]`. Só o dono acrescenta (por exemplo, a revista especializada do nicho).

Blog, wiki, rede social, loja e empresa falando de si não passam. O `compilar` confere de novo e trava o vídeo se o site do print não estiver na lista. Ele também avisa quando a página do print não é uma das fontes da `pesquisa.md`.

## O que garante que o print é verdadeiro

- A imagem é a foto da página real, tirada na hora pelo Chrome do render. O motor não escreve nem muda texto nela: só esconde o que flutua por cima (menu preso, aviso de cookies, sem aceitar nada) e recorta o título e o parágrafo.
- O trecho tem de estar na página, palavra por palavra. Se não estiver, o comando recusa.
- O motor tira uma segunda foto com o trecho pintado e compara as duas: a marca só é aceita se cair em cima das letras do trecho.

**Site que não deixa fotografar** (verificação, assinatura, erro 403): o motor não tenta driblar. Ache o mesmo fato em outra fonte, ou abra a página no seu navegador, salve em PDF (Ctrl+P) e use `--pdf <arquivo>`. Nesse caso, quem garante que o PDF é daquele link é quem salvou.

## Cuidados

- **Direitos:** texto e página são do site. O print é uma citação: trecho curto, com a fonte na tela, por poucos segundos, dentro de uma explicação nossa. Nunca a matéria inteira, nem foto ou gráfico dela (o recorte só pega título e parágrafo). Isso reduz o risco, não zera: regra de citação muda de país para país. Página de governo é a mais tranquila.
- **Quantidade:** até 1 print a cada 2 minutos (2 num vídeo curto); acima disso o `compilar` avisa. Print em toda fala cansa e vira o que o YouTube chama de conteúdo reutilizado.
- **Variar:** não abra todo vídeo com um print, nem use sempre a mesma quantidade.
- **Gente:** nada de página com nome completo ou dado de vítima, testemunha ou menor (`docs/DIRETRIZES.md` §5).
- **Língua:** print em outra língua funciona quando a fala traz o mesmo dado. Se houver fonte na língua do canal, prefira.

## O que fica gravado

Na pasta `midia/` do vídeo: uma ou duas imagens (`print-<nome>-corpo.png` e `-topo.png`, de 10 a 160 KB cada, medido em 4 prints) e os dados (`print-<nome>.json`: link, dia da foto, trecho e posição das linhas). O crédito vai para `midia/creditos.json`. Tudo isso sai no `apagar-sobras`, com o resto do vídeo.

O vídeo de mapa (`"tipo": "mapa"`) ainda não tem esta peça.
