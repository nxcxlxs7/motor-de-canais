// O volume do vídeo final (16/12/2026, pedido do dono: a trilha é um som suave de fundo, que quase não aparece, e no
// mesmo padrão em todos os canais).
//
// Sem "musicaAbaixoDaVoz" (canal.json ou roteiro), nada muda: a trilha toca a volMusica (0,045) e o final passa por um
// loudnorm de uma passada. Esse loudnorm é dinâmico: sobe os trechos baixos, e com eles a trilha das pausas da fala.
// Com o mesmo 0,045, a trilha saiu a 15 dB da voz num canal e a 24 dB em outro, porque a voz e a música de cada canal
// têm volumes diferentes.
//
// Com "musicaAbaixoDaVoz": N, o trilha.py mede a voz do vídeo e grava a trilha a N dB abaixo dela, e o render leva o
// filme inteiro a −14 LUFS com um ganho só e um limitador nos picos: a distância entre a voz e a trilha não muda, nem nas
// pausas.
import {spawnSync} from 'node:child_process';
import {MUSICAS, nomeDaMusica} from './cara.mjs';

export const ALVO_LUFS = -14;

/** A música pronta ({"arquivo": …}) e as calmas (as que têm "pecas" na tabela) tocam pelo menos a tantos dB da voz (o PRONTA_ABAIXO do motor/py/musica.py). */
export const PRONTA_ABAIXO = 30;

/** dB entre a voz e a trilha, ou null (o volume de antes). O roteiro troca num vídeo só. */
export const abaixoDaVoz = (canal = {}, rot = {}) => {
  const pedido = rot.musicaAbaixoDaVoz ?? canal.musicaAbaixoDaVoz ?? null;
  const musica = rot.trilha?.musica || canal.musica;
  return musica?.arquivo || MUSICAS[nomeDaMusica(musica)]?.pecas ? Math.max(PRONTA_ABAIXO, Number(pedido ?? 0)) : pedido;
};

/** Volume integrado (LUFS, BS.1770) de um arquivo de áudio ou vídeo, pelo ffmpeg; com `filtro`, depois dele. */
export const medirLufs = (arq, filtro = '') => {
  const af = filtro ? `${filtro},ebur128` : 'ebur128';
  const p = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', arq, '-vn', '-af', af, '-f', 'null', '-'], {encoding: 'utf-8', maxBuffer: 1 << 30});
  const achados = [...(p.stderr ?? '').matchAll(/I:\s*(-?\d+(?:\.\d+)?) LUFS/g)];
  if (!achados.length) throw new Error(`não consegui medir o volume de ${arq}`);
  return Number(achados.at(-1)[1]);
};

const LIMITADOR = 'alimiter=limit=0.84:level=0:latency=1'; // picos em −1,5 dB; latency acerta o atraso do limitador
const ganho = (medido) => (medido > -60 ? ALVO_LUFS - medido : 0); // som mudo não ganha 70 dB

/**
 * O filtro de áudio do final: o loudnorm de sempre, ou (linear) ganho e limitador em duas voltas. A voz sintética sai
 * baixa (−20 a −24 LUFS) e com picos altos: na primeira volta o limitador segura os picos e o filme fica ~2 dB abaixo de
 * −14; a segunda volta mede de novo e completa.
 */
export const filtroFinal = (wav, linear) => {
  if (!linear) return `loudnorm=I=${ALVO_LUFS}:TP=-1.5:LRA=11`;
  const um = `volume=${ganho(medirLufs(wav)).toFixed(2)}dB,${LIMITADOR}`;
  return `${um},volume=${ganho(medirLufs(wav, um)).toFixed(2)}dB,${LIMITADOR}`;
};
