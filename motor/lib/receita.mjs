// A receita de retenção e CTA do canal (28/12/2026, pedido do dono: "aplicar isso nos outros canais", cada um pelo que
// a concorrência do nicho dele faz, e "tem que deixar isso no motor para canais futuros também"). O método está em
// docs/RETENCAO.md; a receita de cada canal, em <canal>/referencias/receita.md. Aqui fica o que dá para medir:
//   os pedidos   em que minuto cada concorrente pede inscrição, like e comentário, e o que diz em volta, por listas de
//                palavras em oito línguas. É uma busca de palavras, não uma leitura: cada achado se lê antes de contar
//   o lembrete   a receita de canal novo nasce só dos concorrentes, como hipótese; quando o canal tem vídeos com
//                idade para ter curva no Studio, o "estado" e o "resultados" lembram de refazê-la com os números dele
// Nada daqui trava a narração. O texto vem dos arquivos do garimpo (legenda, modelo, comentarios), sem rede.
import fs from 'node:fs';
import path from 'node:path';
import {linguaDe} from './fala.mjs';

export const ARQUIVO = 'referencias/receita.md';

export const LIMITES = {
  dias: 7, // idade em que a curva do Studio já diz alguma coisa
  videos: 5, // vídeos com essa idade para refazer a receita com os números do canal
  revisar: 10, // vídeos depois da receita para ver se ela funcionou
  juntos: 20, // segundos: dois achados do mesmo pedido mais perto que isso são um só
  antes: 22, // palavras mostradas antes e depois do pedido
  depois: 18,
  ponta: 45, // palavras da abertura e do fecho
};

export const NOMES = {inscricao: 'inscrição', like: 'like', comentario: 'comentário'};

const PEDIDOS = {
  pt: {
    inscricao: /(?<!\p{L})inscrev\p{L}*|(?<!\p{L})se inscrever/giu,
    like: /(?<!\p{L})likes?(?!\p{L})|(?<!\p{L})joinha|(?<!\p{L})curt(?:a|e|ir) (?:o|este|esse) v[ií]deo/giu,
    comentario: /(?<!\p{L})coment(?:e|a|ar|ários?)(?!\p{L})|(?<!\p{L})(?:me )?(?:conta|conte|diz|diga|escreve|escreva)(?:[- ]me)? (?:aqui|a[ií]|embaixo|abaixo)/giu,
  },
  en: {
    inscricao: /\bsubscrib(?:e|ing)\b|\b(?:join|follow) the channel\b/giu,
    like: /\b(?:hit|smash|leave|give|tap|press|drop|click)\b[^.?!]{0,30}\b(?:like|thumbs? up)\b|\blike (?:button|this video|the video|and subscribe)\b|\bthumbs up\b/giu,
    comentario: /\bcomments?\b|\blet me know (?:below|down|in)\b|\btell (?:me|us) (?:below|down|in)\b/giu,
  },
  es: {
    inscricao: /(?<!\p{L})suscr[ií]b\p{L}*/giu,
    like: /(?<!\p{L})likes?(?!\p{L})|(?<!\p{L})(?:un|el|dale|darle|deja) (?:un |al )?me gusta(?!\p{L})|(?<!\p{L})pulgar(?!\p{L})/giu,
    comentario: /(?<!\p{L})comentarios?(?!\p{L})|(?<!\p{L})com[eé]nt(?:a|ame|en|enme)(?!\p{L})|(?<!\p{L})(?:cu[eé]ntame|escr[ií]beme|dime|d[ií]game)(?!\p{L})[^.?!]{0,20}(?:abajo|aquí)/giu,
  },
  fr: {
    inscricao: /(?<!\p{L})abonne(?:z|r|-toi)(?:[- ]vous)?(?!\p{L})|(?<!\p{L})l'abonnement(?!\p{L})/giu,
    like: /(?<!\p{L})likes?(?:z|r)?(?!\p{L})|(?<!coup de )(?<!\p{L})pouces?(?!\p{L})|(?<!\p{L})(?:un|le|bouton|mettez|laissez) (?:un )?j'aime(?!\p{L})/giu,
    comentario: /(?<!\p{L})commentaires?(?!\p{L})|(?<!\p{L})(?:dites|écrivez|racontez|donnez|répondez|confiez)[- ](?:le[- ]|la[- ]|les[- ])?(?:moi|nous)(?!\p{L})/giu,
  },
  de: {
    inscricao: /(?<!\p{L})abonnier\p{L}*|(?<!\p{L})Abo(?!\p{L})/gu,
    like: /(?<!\p{L})(?:likes?|liken|liked?)(?!\p{L})|(?<!\p{L})daumen(?: nach oben| hoch)?(?!\p{L})|(?<!\p{L})gefällt mir(?!\p{L})/giu,
    comentario: /(?<!\p{L})kommentar\p{L}*|(?<!\p{L})(?:schreib|schreibt|schreiben sie|sagt?|sagen sie|verratet?) (?:es )?(?:mir|uns)(?!\p{L})/giu,
  },
  it: {
    inscricao: /(?<!\p{L})iscriv(?:iti|etevi|ersi|erti)(?!\p{L})|(?<!\p{L})iscrizione(?!\p{L})/giu,
    like: /(?<!\p{L})likes?(?!\p{L})|(?<!\p{L})(?:un|il|metti|mettete|lascia|lasciate) (?:un )?mi piace(?!\p{L})|(?<!\p{L})pollice(?!\p{L})/giu,
    comentario: /(?<!\p{L})comment(?:i|o|a|ate|are)(?!\p{L})|(?<!\p{L})scriv(?:imi|imelo|ilo|etemi|etelo|etemelo)(?!\p{L})/giu,
  },
  ko: {inscricao: /구독/gu, like: /좋아요/gu, comentario: /댓글/gu},
  ja: {inscricao: /チャンネル登録/gu, like: /高評価|いいね/gu, comentario: /コメント/gu},
};
export const LINGUAS = Object.keys(PEDIDOS);

const limpo = (t) => String(t ?? '').normalize('NFKC').replace(/[’‘`´]/g, "'").replace(/&gt;|&lt;|&amp;/g, ' ').replace(/\[[^\]\d][^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
export const mmss = (s) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
const segundos = (t) => String(t).split(':').reduce((a, b) => a * 60 + Number(b), 0);

/** O arquivo do "garimpo legenda" ou do "garimpo modelo": {titulo, canal, views, duracao, link, id, lingua, partes}. */
export const lerFala = (txt) => {
  const linhas = txt.replace(/\r\n/g, '\n').split('\n');
  const dados = (linhas[1] ?? '').split(' · ');
  const link = /https?:\/\/\S+/.exec(txt)?.[0] ?? null;
  const partes = [...txt.matchAll(/^\[(\d+(?::\d\d)+)\] (.*)$/gm)].map((m) => ({em: segundos(m[1]), texto: limpo(m[2])}));
  return {
    titulo: (linhas[0] ?? '').replace(/^#+\s*/, '').trim(), canal: dados[0]?.trim() || null, views: dados.find((d) => /views/.test(d))?.trim() ?? null,
    duracao: segundos(dados.find((d) => /^\s*\d+(?::\d\d)+\s*$/.test(d))?.trim() ?? '0') || (partes.at(-1)?.em ?? 0) + 30,
    link, id: /(?:v=|youtu\.be\/)([\w-]{11})/.exec(link ?? '')?.[1] ?? null, lingua: linguaDe(/\(([a-z]{2})[\w-]*\)/i.exec(linhas[2] ?? '')?.[1]), partes,
  };
};

/**
 * Os pedidos de uma fala: [{tipo, em (s), fracao, antes, achado, depois}], na ordem, ou null numa língua sem lista.
 * `partes` é [{em, texto}]; o instante dentro de cada parte sai da proporção de palavras (erra por alguns segundos).
 */
export const acharPedidos = (partes, idioma, duracao) => {
  const L = PEDIDOS[linguaDe(idioma)];
  if (!L) return null;
  // uma linha só, sabendo de que instante é cada caractere: o pedido pode começar numa parte e acabar na outra
  let tudo = '';
  const marcos = [];
  partes.forEach((p, i) => {
    marcos.push({de: tudo.length, tam: p.texto.length + 1, em: p.em, ate: partes[i + 1]?.em ?? Math.max(duracao, p.em)});
    tudo += `${p.texto} `;
  });
  const instante = (pos) => {
    const m = marcos.findLast((x) => x.de <= pos) ?? marcos[0];
    return m.em + (m.ate - m.em) * Math.min(1, (pos - m.de) / m.tam);
  };
  const achados = [];
  for (const [tipo, re] of Object.entries(L)) {
    let ultimo = -Infinity;
    for (const m of tudo.matchAll(re)) {
      const em = instante(m.index);
      if (em - ultimo > LIMITES.juntos) {
        achados.push({
          tipo, em, fracao: duracao ? em / duracao : null, achado: m[0],
          antes: tudo.slice(0, m.index).trim().split(' ').slice(-LIMITES.antes).join(' '),
          depois: tudo.slice(m.index + m[0].length).trim().split(' ').slice(0, LIMITES.depois).join(' '),
        });
      }
      ultimo = em;
    }
  }
  return achados.sort((a, b) => a.em - b.em);
};

/** O comentário que o próprio canal fixou, do arquivo do "garimpo comentarios": o texto, false (não fixou) ou null (não lido). */
export const fixadoDoCanal = (txt) => {
  if (txt === null || txt === undefined) return null;
  const l = txt.split(/\r?\n/).find((x) => /\[fixado\] \[canal\]/.test(x));
  return l ? l.replace(/^.*?\[canal\] (?:\[\?\] )?/, '').trim() : false;
};

const pontas = (partes) => {
  const ws = partes.map((p) => p.texto).join(' ').split(' ').filter(Boolean);
  return {abre: ws.slice(0, LIMITES.ponta).join(' '), fecha: ws.slice(-LIMITES.ponta).join(' ')};
};

/** O estudo de um concorrente: a abertura, os pedidos com o minuto, o fecho e a pergunta fixada. */
export const estudar = (fala, comentarios = null) => ({...fala, ...pontas(fala.partes), pedidos: acharPedidos(fala.partes, fala.lingua, fala.duracao), fixado: fixadoDoCanal(comentarios)});

const onde = (p) => `${mmss(p.em)}${p.fracao === null ? '' : ` (${Math.round(p.fracao * 100)}%)`}`;

/** Os estudos em Markdown: um bloco por vídeo e, no fim, a tabela com o minuto de cada pedido. */
export const relatorio = (estudos) => {
  const s = [];
  for (const e of estudos) {
    s.push(`## ${e.titulo}`, '', [e.canal, e.views, mmss(e.duracao), e.link].filter(Boolean).join(' · '), '', `- **Abre:** ${e.abre}…`);
    if (!e.pedidos) s.push(`- **Pedidos:** não medido (sem lista de palavras para "${e.lingua || '?'}"; leia a fala)`);
    else if (!e.pedidos.length) s.push('- **Pedidos:** nenhum achado');
    else for (const p of e.pedidos) s.push(`- **${NOMES[p.tipo]} em ${onde(p)}:** …${p.antes} **${p.achado}** ${p.depois}…`);
    s.push(`- **Fecha:** …${e.fecha}`, `- **Comentário fixado pelo canal:** ${e.fixado === null ? 'não lido (garimpo comentarios)' : e.fixado || 'não'}`, '');
  }
  const cel = (e, tipo) => (!e.pedidos ? '?' : e.pedidos.filter((p) => p.tipo === tipo).map(onde).join(', ') || 'não');
  s.push('## Em que minuto cada um pede', '', '| Vídeo | Inscrição | Like | Comentário | Fixa comentário |', '|---|---|---|---|---|');
  for (const e of estudos) s.push(`| ${e.canal ?? '?'}: ${e.titulo.replaceAll('|', '/').slice(0, 60)} | ${cel(e, 'inscricao')} | ${cel(e, 'like')} | ${cel(e, 'comentario')} | ${e.fixado === null ? '?' : e.fixado ? 'sim' : 'não'} |`);
  s.push('', 'Achado por busca de palavras: leia cada um antes de contar (a palavra pode estar na história, e o pedido dito de outro jeito não aparece). O minuto erra por alguns segundos.');
  return `${s.join('\n')}\n`;
};

// --- A receita do canal ----------------------------------------------------------------------------------------------

export const ESTADOS = ['em branco', 'hipótese', 'com os números do canal'];

/** A receita do canal: {estado, feita}, ou null sem o arquivo. Estado escrito de outro jeito vira 'desconhecido'. */
export const lerReceita = (canalDir) => {
  const arq = path.join(canalDir, ...ARQUIVO.split('/'));
  if (!fs.existsSync(arq)) return null;
  const txt = fs.readFileSync(arq, 'utf-8');
  const dito = (/^\*\*Estado:\*\*\s*(.+)$/m.exec(txt)?.[1] ?? '').toLowerCase();
  return {estado: ESTADOS.find((e) => dito.startsWith(e)) ?? 'desconhecido', feita: /^\*\*Feita em:\*\*\s*(\d{4}-\d\d-\d\d)/m.exec(txt)?.[1] ?? null};
};

/** O que falta fazer com a receita, numa frase, ou null. `videos` são os do resultados.json. */
export const lembrete = (receita, videos, agora = new Date()) => {
  const idade = (v) => (new Date(agora) - new Date(v.publicado)) / 864e5;
  const maduros = videos.filter((v) => v.leituras?.length && v.publicado && idade(v) >= LIMITES.dias);
  const semCurva = maduros.filter((v) => !v.studio?.curva).length;
  if (!receita || receita.estado === 'em branco') return `este canal ainda não tem a receita de retenção e CTA (${ARQUIVO}): faça antes do próximo roteiro (docs/RETENCAO.md do motor)`;
  if (receita.estado === 'desconhecido') return `não entendi o "**Estado:**" de ${ARQUIVO}: use ${ESTADOS.map((e) => `"${e}"`).join(', ')}`;
  if (receita.estado === 'hipótese') {
    return maduros.length >= LIMITES.videos ? `a receita é uma hipótese, feita só dos concorrentes, e já há ${maduros.length} vídeos com ${LIMITES.dias} dias ou mais no ar: leia a curva no Studio${semCurva ? ` (faltam ${semCurva})` : ''} e refaça com os números do canal (docs/RETENCAO.md do motor)` : null;
  }
  const depois = receita.feita ? maduros.filter((v) => v.publicado.slice(0, 10) > receita.feita) : [];
  return depois.length >= LIMITES.revisar ? `${depois.length} vídeos saíram depois da receita (${receita.feita}): compare com os de antes e veja se ela funcionou (docs/RETENCAO.md do motor)` : null;
};

/** "0:30=69 1:00=59 metade=40" vira {30: 69, 60: 59, metade: 40}. Erro de escrita lança com a explicação. */
export const lerCurva = (txt) => {
  const r = {};
  for (const x of String(txt).split(/[\s;]+/).filter(Boolean)) {
    const m = /^(\d+:\d\d|metade)=(\d+(?:[.,]\d+)?)%?$/.exec(x);
    const v = m && Number(m[2].replace(',', '.'));
    if (!m || v < 0 || v > 200) throw new Error(`--curva é "0:30=69 1:00=59 1:30=54 2:00=52 metade=40" (quantos por cento ainda assistem), e veio "${x}"`);
    r[m[1] === 'metade' ? 'metade' : segundos(m[1])] = v;
  }
  if (!Object.keys(r).length) throw new Error('--curva veio vazia: "0:30=69 1:00=59 1:30=54 2:00=52 metade=40"');
  return r;
};

/** Por mil views, pelas views que o Studio mostrava na hora (ou, sem elas, a última leitura pública). */
export const porMil = (v, campo) => {
  const views = v.studio?.views ?? v.leituras?.at(-1)?.views;
  return typeof v.studio?.[campo] === 'number' && views ? (1000 * v.studio[campo]) / views : null;
};
