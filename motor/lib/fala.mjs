// O jeito de falar de um roteiro, medido por listas de palavras (14/12/2026): quantos números, quantas fontes citadas
// em voz alta, quantas ressalvas e quanto o narrador fala com quem assiste. Serve para pôr o nosso roteiro ao lado da
// legenda do modelo (motor/lib/estrutura.mjs). É uma contagem, não uma leitura: indica onde olhar, não prova nada.
//
// Por que existe: em 14/12/2026, 9 vídeos de um canal em francês foram comparados com os 9 modelos. O nosso tinha mais
// números (8,2 por minuto contra 5,8), mais ressalvas (4 por vídeo contra 1) e falava menos com quem assiste (1,8
// contra 4,9): parecia relatório. A média assistida de um vídeo de 15 min era 36%, com 67% ainda lá aos 30 s.

/** Minúsculas, aspas simples e os milhares colados ("1 190" e "1.190" viram "1190"). */
const limpo = (t) =>
  String(t ?? '')
    .normalize('NFKC')
    .replace(/\{[^}]*\}/g, '')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/&gt;|&lt;|&amp;/g, ' ')
    .replace(/\b(?:por cento|por ciento|per cento|pour cent)\b/giu, '%') // senão o "cento" vira número
    .replace(/[’‘`´]/g, "'")
    .replace(/(?<!\d)(\d{1,3})((?:[.,\s]\d{3})+)(?!\d)/g, (_, a, b) => a + b.replace(/\D/g, ''));

// Os números por extenso: `grande` são as palavras que, sozinhas, já passam de 10; `pequeno` só conta junto de uma
// delas ("deux mille" é um número, "deux étiquettes" não é); `liga` pode ficar no meio ("vingt et un"). Em alemão e em
// italiano o número é uma palavra só (`cola`): "neunundzwanzig", "duecentoventidue".
const NUMEROS = {
  pt: {pequeno: 'zero um uma dois duas três quatro cinco seis sete oito nove dez', grande: 'onze doze treze quatorze catorze quinze dezesseis dezasseis dezessete dezassete dezoito dezenove dezanove vinte trinta quarenta cinquenta sessenta setenta oitenta noventa cem cento duzentos duzentas trezentos trezentas quatrocentos quatrocentas quinhentos quinhentas seiscentos seiscentas setecentos setecentas oitocentos oitocentas novecentos novecentas mil milhão milhões bilhão bilhões', liga: 'e vírgula'},
  en: {pequeno: 'zero one two three four five six seven eight nine ten', grande: 'eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million billion trillion', liga: 'and point'},
  es: {pequeno: 'cero un uno una dos tres cuatro cinco seis siete ocho nueve diez', grande: 'once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintiún veintiuna veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve treinta cuarenta cincuenta sesenta setenta ochenta noventa cien ciento doscientos doscientas trescientos trescientas cuatrocientos cuatrocientas quinientos quinientas seiscientos seiscientas setecientos setecientas ochocientos ochocientas novecientos novecientas mil millón millones', liga: 'y coma'},
  fr: {pequeno: 'zéro un une deux trois quatre cinq six sept huit neuf dix', grande: 'onze douze treize quatorze quinze seize vingt vingts trente quarante cinquante soixante septante huitante nonante cent cents mille million millions milliard milliards', liga: 'et virgule'},
  de: {pequeno: 'null ein eins eine zwei drei vier fünf sechs sieben acht neun zehn', grande: 'elf zwölf zwanzig dreißig vierzig fünfzig sechzig siebzig achtzig neunzig hundert tausend million millionen milliarde milliarden', liga: 'komma', cola: /^(?:ein|eins|zwei|drei|vier|fünf|sech|sechs|sieb|sieben|acht|neun|zehn|elf|zwölf|und|zwanzig|dreißig|zig|hundert|tausend)+$/, colaGrande: /zig|ßig|hundert|tausend|.zehn$|elf|zwölf/},
  it: {pequeno: 'zero un uno una due tre quattro cinque sei sette otto nove dieci', grande: 'undici dodici tredici quattordici quindici sedici diciassette diciotto diciannove venti trenta quaranta cinquanta sessanta settanta ottanta novanta cento mille mila milione milioni miliardo miliardi', liga: 'e virgola', cola: /^(?:un|uno|due|tre|tré|quattro|cinque|sei|sette|otto|nove|dieci|undici|dodici|tredici|quattordici|quindici|sedici|diciassette|diciotto|diciannove|vent[iuo]?|trent[auo]?|quarant[auo]?|cinquant[auo]?|sessant[auo]?|settant[auo]?|ottant[auo]?|novant[auo]?|cento?|mille|mila)+$/, colaGrande: /undici|dodici|tredici|quattordici|quindici|sedici|dicia|vent|trent|rant|quant|ssant|ttant|novant|cent|mill?[ae]/},
};

// Falar com quem assiste. Italiano, espanhol e português escondem o sujeito no verbo ("se lo incontri"): a conta sai
// baixa e só informa (`esconde`). Em alemão, o "Sie" no começo da frase pode ser "ela" ou "eles": fica de fora.
const VOCE = {
  pt: {re: /\b(?:você|vocês|te|ti|contigo)\b/giu, esconde: true},
  en: {re: /\b(?:you|your|yours|yourself|you'(?:re|ll|ve|d))\b/giu},
  es: {re: /\b(?:tú|te|ti|tu|tus|contigo|usted|ustedes)\b/giu, esconde: true},
  fr: {re: /\b(?:vous|votre|vos|vôtres?|tu|toi|ton|tes)\b/giu},
  de: {re: /(?<![.?!:]\s)(?<!^)\b(?:Sie|Ihnen|Ihre?|Ihr(?:e[mnrs]))\b|\b(?:du|dich|dir|dein(?:e[mnrs]?)?)\b/gu},
  it: {re: /\b(?:tu|te|ti|tuo|tua|tuoi|tue|voi|vi|vostr[oaie])\b/giu, esconde: true},
};

// Ressalva: a frase que protege o vídeo e não conta nada ("ninguém mede isso", "é o meu cálculo", "a personagem não
// existe"). Uma é honestidade; quatro espalhadas são quatro convites para sair.
const RESSALVA = {
  pt: /ninguém (?:sabe|conta|mede)|não existe (?:um )?(?:número|dado|estatística)|nenhum (?:órgão|número|dado)|(?:meu|nosso) (?:próprio )?cálculo|não é (?:um )?conselho|(?:personagem|retrato) (?:inventad|compost)|é inventad[oa]|no momento em que (?:escrevo|gravo)/giu,
  en: /no(?:body|-one| one) (?:knows|counts|tracks)|there(?:'s| is) no (?:official )?(?:data|number|count)|my own (?:calculation|math)|not (?:financial|legal|medical) advice|not (?:her|his|their) real name|\bcomposite\b|isn't one (?:single|real)|as of this recording/giu,
  es: /nadie (?:sabe|cuenta|mide)|no existe (?:un )?(?:dato|número|cifra)|ningún (?:organismo|dato)|(?:mi|nuestro) (?:propio )?cálculo|no es (?:un )?consejo|personaje inventad|retrato compuesto/giu,
  fr: /personne ne (?:le |la |les |l')?(?:sait|compte|mesure)|aucun (?:organisme|chiffre)|aucune (?:statistique|étude|enquête)|mon (?:propre )?calcul|n'est pas (?:un )?conseil|n'existe pas|portrait composé|(?:est|sont) un exemple|imaginée?s?|on ne sait pas|au moment où/giu,
  de: /niemand (?:weiß|zählt|misst)|es gibt keine? (?:zahl|statistik|daten)|keine (?:behörde|statistik)|meine? (?:eigene )?(?:rechnung|berechnung)|keine (?:rechts)?beratung|(?:ist|sind) erfunden|ausgedacht/giu,
  it: /nessuno (?:lo |la |li )?(?:sa|conta|misura)|non esiste (?:un )?(?:dato|numero)|nessun (?:ente|dato)|(?:mio|nostro) (?:proprio )?calcolo|non è (?:un )?consiglio|(?:è|sono) inventat/giu,
};

// Fonte dita em voz alta ("segundo o INSEE"): informa, mas fica melhor na tela.
const FONTE = {
  pt: /\b(?:segundo (?:o|a|os|as)|de acordo com)\b/giu,
  en: /\baccording to\b|\b(?:researchers|a study|studies|a report) (?:at|from|by|found|show|projected|published)/giu,
  es: /\bsegún\b|\bde acuerdo con\b/giu,
  fr: /\b(?:selon|d'après)\b/giu,
  de: /\b(?:laut|nach angaben)\b/giu,
  it: /\b(?:secondo (?:il|lo|la|l'|i|gli|le|uno|una|un)|stando a)/giu,
};

export const LINGUAS = Object.keys(NUMEROS);
export const linguaDe = (idioma) => String(idioma ?? '').slice(0, 2).toLowerCase();

const conjuntos = new Map();
const conjunto = (lingua, qual) => {
  const k = `${lingua}:${qual}`;
  if (!conjuntos.has(k)) conjuntos.set(k, new Set(NUMEROS[lingua][qual].split(' ')));
  return conjuntos.get(k);
};

/** Quantos números a fala tem: os de 11 para cima e os com vírgula, em algarismo ou por extenso (o resto não pesa). */
export const contarNumeros = (texto, idioma) => {
  const lingua = linguaDe(idioma);
  const N = NUMEROS[lingua];
  const ws = limpo(texto).toLowerCase().replace(/(\p{L})-(?=\p{L})/gu, '$1 ').match(/\d+(?:[.,:]\d+)?|[\p{L}]+(?:'[\p{L}]+)*|[^\s\p{L}\d]/gu) ?? [];
  const classe = (w) => {
    if (/^\d/.test(w)) return /[.,]/.test(w) || Number(w.replace(/\D.*$/, '')) > 10 ? 2 : 1;
    if (!N) return 0;
    if (conjunto(lingua, 'grande').has(w)) return 2;
    if (conjunto(lingua, 'pequeno').has(w)) return 1;
    if (N.cola?.test(w)) return N.colaGrande.test(w) ? 2 : 1;
    return 0;
  };
  let n = 0;
  let grande = false;
  let dentro = false;
  for (let i = 0; i <= ws.length; i++) {
    const c = i < ws.length ? classe(ws[i]) : 0;
    if (c) {
      dentro = true;
      grande ||= c === 2;
    } else if (dentro && N && i + 1 < ws.length && conjunto(lingua, 'liga').has(ws[i]) && classe(ws[i + 1])) continue;
    else {
      if (grande) n++;
      dentro = grande = false;
    }
  }
  return n;
};

const contar = (texto, re) => (re ? (limpo(texto).match(re) ?? []).length : null);

/**
 * As medidas de uma fala: {palavras, ritmo (palavras/min), numeros, voce, fontes (por minuto), ressalvas (no vídeo)}.
 * Numa língua sem lista (ex.: coreano), voce, fontes e ressalvas saem null, e os números só em algarismo.
 */
export const medir = (texto, segundos, idioma) => {
  const lingua = linguaDe(idioma);
  const min = segundos / 60 || 1;
  const palavras = (limpo(texto).match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*/gu) ?? []).length;
  const porMin = (x) => (x === null ? null : Math.round((x / min) * 10) / 10);
  return {
    lingua,
    segundos: Math.round(segundos),
    palavras,
    ritmo: Math.round(palavras / min),
    numeros: porMin(contarNumeros(texto, lingua)),
    voce: porMin(contar(texto, VOCE[lingua]?.re)),
    voceEscondido: Boolean(VOCE[lingua]?.esconde),
    fontes: porMin(contar(texto, FONTE[lingua])),
    ressalvas: contar(texto, RESSALVA[lingua]),
  };
};

/** As ressalvas de um texto, para mostrar quais são. */
export const ressalvas = (texto, idioma) => limpo(texto).match(RESSALVA[linguaDe(idioma)] ?? /$^/) ?? [];
