// O molde da abertura e da despedida (27/12/2026). A conferência de variedade (variedade.mjs) compara palavras, e um
// texto escrito de novo com o mesmo esqueleto passava: medindo 20 vídeos de um canal em francês feitos já com a regra,
// nenhuma frase se repetia, mas 16 despedidas agradeciam, as 20 chamavam para outras histórias e quase todas mandavam
// escolher. Aqui, cada despedida vira a lista dos gestos que faz, e cada abertura, a dos recursos que usa, por listas
// de palavras em seis línguas. É uma contagem, não uma leitura: indica onde olhar.
import {linguaDe} from './fala.mjs';

const limpo = (t) => String(t ?? '').normalize('NFKC').replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').trim();

// Os gestos da despedida. Chamar para os vídeos da tela e pedir a inscrição não entram: a tela final e o CTA que o dono
// escolheu (canal.json › cta) pedem os dois em todo vídeo, e o texto deles já é comparado frase a frase.
export const GESTOS = {
  agradecer: {
    pt: /\bobrigad[oa]\b|\bvaleu\b|\bagradeç/iu, en: /\bthank(?:s|ing)?\b/iu, es: /\bgracias\b/iu,
    fr: /\bmerci\b/iu, de: /\bdank(?:e|en)?\b|\bvielen dank\b/iu, it: /\bgrazie\b/iu,
  },
  'mandar escolher um vídeo': {
    pt: /\bescolh[ae]\b|\bqual (?:dos|das) (?:dois|duas)\b|\bfique à vontade\b/iu,
    en: /\bpick (?:one|the one|whichever)\b|\bchoose\b|\btake your pick\b/iu,
    es: /\belig[ea]\b|\belija\b|\bescog[ea]\b/iu,
    fr: /\bchoisi(?:ssez|r|s)\b|\bservez-vous\b|\b(?:prenez|poussez|tournez|ouvrez)[- ](?:celle|celui|la|le|les|l'une?)\b/iu,
    de: /\bwählen sie\b|\bsuchen sie sich\b|\bwähl\b/iu,
    it: /\bscegli(?:ete|ne)?\b|\baprine\b|\bprendine\b/iu,
  },
  'pedir um comentário': {
    pt: /\bcoment[áaeo]|\b(?:me )?(?:conta|diz|escreve) (?:aqui|a[ií]|embaixo)\b/iu,
    en: /\bcomments?\b|\btell (?:me|us)\b/iu,
    es: /\bcoment|\b(?:cu[eé]nta|di|escríbe)(?:me|nos|lo)\b/iu,
    fr: /\bcommentaire|\b(?:dites|écrivez|racontez|répondez)\b/iu,
    de: /\bkommentar|\b(?:schreiben|erzählen|verraten) sie\b/iu,
    it: /\bcomment[io]|\b(?:scrivi|dimmi|dicci|racconta)(?:lo|melo|celo|mi|ci|telo)?\b/iu,
  },
  'marcar o próximo encontro': {
    pt: /\baté (?:logo|amanhã|breve|já|mais|a próxima|o próximo)\b/iu,
    en: /\bsee you\b|\buntil (?:next|tomorrow)\b/iu,
    es: /\bhasta (?:pronto|mañana|luego|la próxima)\b|\bnos vemos\b/iu,
    fr: /(?<!\p{L})à (?:très )?(?:bientôt|demain|vite|plus tard|la prochaine)(?!\p{L})/iu,
    de: /\bbis (?:bald|morgen|dann|zum nächsten)\b/iu,
    it: /\b(?:a presto|a domani|alla prossima|ci vediamo)\b/iu,
  },
};

// Os recursos da abertura: o que ela usa para começar.
const DIAS_E_HORAS = {
  pt: /\b(?:segunda|terça|quarta|quinta|sexta|sábado|domingo|janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|manhã|tarde|noite|madrugada|horas)\b/iu,
  en: /\b(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|january|february|march|april|june|july|august|september|october|november|december|morning|evening|night|o'clock)\b/iu,
  es: /\b(?:lunes|martes|miércoles|jueves|viernes|sábado|domingo|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|mañana|tarde|noche|madrugada)\b/iu,
  fr: /\b(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre|matin|soir|nuit|heures)\b/iu,
  de: /(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|\bjanuar|\bfebruar|\bmärz\b|\bapril\b|\bmai\b|\bjuni\b|\bjuli\b|\baugust\b|\bseptember|\boktober|\bnovember|\bdezember|morgens?\b|\babends?\b|\bnachts?\b|\buhr\b)/iu,
  it: /\b(?:lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica|gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre|mattin[ao]|sera|notte|estate|inverno|vigilia)\b/iu,
};
const VOCE = {
  pt: /\b(?:você|vocês|imagine|olhe|veja)\b/iu, en: /\b(?:you|your|imagine|look)\b/iu, es: /\b(?:tú|usted|ustedes|tu|tus|imagina|imagine|mira|mire)\b/iu,
  fr: /\b(?:vous|votre|vos|regardez|imaginez)\b/iu, de: /\b(?:Sie|Ihnen|Ihr|Ihre[mnrs]?|du|dein)\b/u, it: /\b(?:tu|ti|tuo|tua|immagina|guarda|prendi|pensa)\b/iu,
};

const ws = (t, de, ate) => limpo(t).split(' ').slice(de, ate).join(' ');

/** Os gestos que a despedida (últimas palavras) faz, ou null numa língua sem lista. */
export const gestosDoFecho = (texto, idioma, palavras = 80) => {
  const l = linguaDe(idioma);
  if (!DIAS_E_HORAS[l]) return null;
  const t = ws(texto, -palavras);
  return Object.keys(GESTOS).filter((g) => GESTOS[g][l].test(t));
};

/** Como a abertura começa: um jeito só, para contar quantos vídeos começam do mesmo jeito. */
export const jeitoDaAbertura = (texto, idioma, palavras = 45) => {
  const l = linguaDe(idioma);
  if (!DIAS_E_HORAS[l]) return null;
  const t = ws(texto, 0, palavras);
  const inicio = ws(texto, 0, 15);
  if (/^[«"“„]/.test(t)) return 'com uma fala entre aspas';
  if (/\?/.test(inicio)) return 'com uma pergunta';
  if (VOCE[l].test(inicio)) return 'falando com quem assiste';
  if (DIAS_E_HORAS[l].test(t)) return 'numa cena com dia ou hora';
  return SEM_JEITO;
};

export const SEM_JEITO = 'de outro jeito';

/**
 * Quantos vídeos fazem cada gesto na despedida e começam de cada jeito: {videos, gestos: Map, comPontuacao, jeitos: Map},
 * ou null numa língua sem lista. O jeito só conta nos registros do roteiro: a legenda do YouTube vem sem "?" nem aspas.
 */
export const contarMoldes = (videos, idioma) => {
  if (!DIAS_E_HORAS[linguaDe(idioma)]) return null;
  const r = {videos: videos.length, gestos: new Map(), comPontuacao: 0, jeitos: new Map()};
  for (const v of videos) {
    for (const g of gestosDoFecho(v.texto, idioma)) r.gestos.set(g, (r.gestos.get(g) ?? 0) + 1);
    if (v.fonte !== 'roteiro') continue;
    r.comPontuacao++;
    const j = jeitoDaAbertura(v.texto, idioma);
    r.jeitos.set(j, (r.jeitos.get(j) ?? 0) + 1);
  }
  return r;
};
