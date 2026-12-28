// O quadro preto no meio do vídeo pronto (0.2.34). Um clipe que acaba antes da cena, ou que o Chrome não abriu a tempo,
// deixa a tela preta por uma fração de segundo com a legenda por cima: a folha de quadros mostra 12 instantes e não pega.
// Aqui o ffmpeg olha todos os quadros da prévia (segundos de trabalho). Só avisa: um mergulho no escuro pode ser de propósito.
import {spawnSync} from 'node:child_process';

/** Trecho mais curto que isto não é visto. */
const MINIMO = 0.1;
const mmss = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

/** Os trechos pretos de um vídeo: [{de, ate}], em segundos. Olha só os 72% de cima: embaixo ficam a legenda e a etiqueta. */
export const acharPretos = (arq) => {
  const vf = `crop=iw:trunc(ih*0.36)*2:0:0,blackdetect=d=${MINIMO}:pix_th=0.04:pic_th=0.985`;
  const p = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', arq, '-an', '-vf', vf, '-f', 'null', '-'], {encoding: 'utf-8', maxBuffer: 1 << 28});
  if (p.status !== 0) throw new Error(`não consegui procurar quadro preto em ${arq}`);
  return [...p.stderr.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => ({de: Number(m[1]), ate: Number(m[2])}));
};

/**
 * Os que interessam, em texto. Fora: o escurecer do começo e do fim, a troca de assunto que passa pela cor do canal
 * (edição "mergulho") e o palco escuro de uma animação que está entrando ou saindo. `compilado` é o do vídeo (no de mapa não há fundo: sai só o instante).
 */
export const avisosDePreto = (pretos, compilado, total = compilado.total) => {
  const {entra = 0, sai = [0]} = compilado.escurecer ?? {};
  const fundo = compilado.fundo ?? [];
  const mergulhos = compilado.edicao?.transicao === 'mergulho' ? fundo.filter((p) => p.troca).map((p) => p.de) : [];
  const folga = (compilado.fusao ?? 0.3) + 0.2;
  const palcos = (compilado.fx ?? []).filter((f) => ['cena', 'diagrama', 'mapa'].includes(f.tipo)).flatMap((f) => [[f.em - 0.3, f.em + 1.2], [f.ate - 1, f.ate + 0.3]]);
  return pretos
    .filter(({de, ate}) => ate > entra + 0.2 && de < total - sai[0] - 0.2 && !mergulhos.some((m) => de > m - folga && ate < m + folga) && !palcos.some(([a, b]) => de >= a && ate <= b))
    .map(({de, ate}) => {
      const cena = fundo.findLastIndex((p) => p.de <= de + 0.05);
      return `${mmss(de)} a ${mmss(ate)} (${(ate - de).toFixed(1).replace('.', ',')} s)${cena >= 0 ? `, no clipe fundo[${cena}] ${fundo[cena].src.replace('midia/', '')}` : ''}`;
    });
};
