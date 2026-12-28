// Compilador do motor geral: roteiro.json + gerado/timeline.json → gerado/compilado.json (o que o Remotion desenha).
//
// Tempos no roteiro (campos em, ate, de, t e troca):
//   número              segundos desde o começo do vídeo
//   "cheque"            marcador {cheque} do texto
//   "km0b:jour-là"      palavra dita no bloco km0b ("km0b:six#1" = a 2ª vez que "six" aparece no bloco)
//   "km0"               começo do bloco km0, se não houver marcador com esse nome ("km0.inicio" e "km0.fim" sempre valem)
//   "inicio" / "fim"    começo e fim do vídeo
//   qualquer um + ou − segundos: "cheque+0.2", "gancho:rouler-0.5", "fim+0.5"
// A conferência é feita aqui, por código, e sai em avisos (nada de agente conferindo).
import fs from 'node:fs';
import path from 'node:path';
import {duracao, lerRoteiro} from './caminhos.mjs';
import {edicaoDoVideo, marcarTrocas, moldeDaMarca} from './cara.mjs';
import {conferirEstilo, estiloDoVideo, PECAS_ESTILO} from './estilo.mjs';
import {conferirPrints, propsDoPrint} from './print.mjs';
import {midiaRepetidaNoVideo} from './variedade.mjs';

/** Peças que o kit desenha (motor/remotion/Video.tsx, PECAS). */
export const PECAS = ['etiqueta', 'numero', 'barras', 'lista', 'carimbo', 'titulo', 'carta', 'registro', 'calendario', 'final', 'hodometro', 'duascolunas', 'medidor', 'bordkarte', 'sitzplan', 'zitat', 'inscricao', 'telafinal', 'mapa', 'diagrama', 'cena', 'print', 'mes', ...PECAS_ESTILO];
/** Instantes da etiqueta de inscrição depois do `em` (os mesmos de ETIQUETA_T em motor/remotion/kit/cta.tsx). */
const ETIQUETA_T = {clique: 1.4, like: 2.4};
const DUR_ETIQUETA = 6;
const CHAVES_DE_TEMPO = new Set(['em', 'ate', 'de', 't', 'troca']);
/** Peças que contam como trecho animado para o canal.json › animacao (10/12/2026). */
export const ANIMADAS = ['cena', 'diagrama', 'mapa'];
/** Os arquivos que uma peça usa (o "src" das camadas do diagrama, dos atores da cena e do mapa), em qualquer nível. */
export const arquivosDaPeca = (v) =>
  Array.isArray(v) ? v.flatMap(arquivosDaPeca)
  : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => (k === 'src' && typeof x === 'string' ? [x] : arquivosDaPeca(x)))
  : [];
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** O mesmo normalizar do kit (motor/remotion/kit/tempo.ts): sem acento, sem pontuação, minúsculas. */
const normalizar = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

export const compilar = (video) => {
  const rot = lerRoteiro(video);
  const arqTl = path.join(video.gerado, 'timeline.json');
  if (!fs.existsSync(arqTl)) throw new Error('falta gerado/timeline.json: rode a etapa narrar antes');
  const tl = JSON.parse(fs.readFileSync(arqTl, 'utf-8'));
  const total = tl.total;
  const marcas = tl.marcas ?? {};
  const beats = tl.beats.map((b, i) => ({...b, fim: i + 1 < tl.beats.length ? tl.beats[i + 1].inicio : total}));
  const avisos = [];

  const bloco = (id) => beats.find((b) => b.id === id);
  const base = (b) => {
    if (b === 'inicio') return 0;
    if (b === 'fim') return total;
    if (b in marcas) return marcas[b];
    const dois = b.indexOf(':');
    if (dois > 0) {
      const bl = bloco(b.slice(0, dois));
      if (!bl) throw new Error(`bloco "${b.slice(0, dois)}" não existe`);
      const [pal, n = '0'] = b.slice(dois + 1).split('#');
      const achadas = bl.palavras.filter((p) => normalizar(p.texto) === normalizar(pal));
      if (!achadas[Number(n)]) throw new Error(`palavra "${pal}"${n !== '0' ? ` (${Number(n) + 1}ª vez)` : ''} não está no bloco "${bl.id}"`);
      return achadas[Number(n)].inicio;
    }
    for (const suf of ['.inicio', '.fim']) {
      if (b.endsWith(suf) && bloco(b.slice(0, -suf.length))) return bloco(b.slice(0, -suf.length))[suf.slice(1)];
    }
    if (bloco(b)) return bloco(b).inicio;
    throw new Error(`não sei que tempo é "${b}" (nem marcador, nem bloco, nem bloco:palavra)`);
  };
  /** Tempo em segundos. Erro vira aviso e devolve NaN (o vídeo não renderiza com tempo errado). */
  const tempo = (v, onde) => {
    if (typeof v === 'number') return v;
    if (typeof v !== 'string') {
      avisos.push(`${onde}: tempo vazio`);
      return NaN;
    }
    const m = v.trim().match(/^(.*?)\s*([+-]\s*\d+(?:\.\d+)?)?$/);
    try {
      return base(m[1]) + (m[2] ? Number(m[2].replace(/\s/g, '')) : 0);
    } catch (e) {
      avisos.push(`${onde}: ${e.message}`);
      return NaN;
    }
  };
  /** Troca os tempos de um objeto (em qualquer nível) por segundos. */
  const resolverTempos = (v, onde) => {
    if (Array.isArray(v)) return v.map((x, i) => resolverTempos(x, `${onde}[${i}]`));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, CHAVES_DE_TEMPO.has(k) ? tempo(x, `${onde}.${k}`) : resolverTempos(x, `${onde}.${k}`)]));
    return v;
  };

  // fundo: cada clipe vai até o começo do próximo, se não disser "ate"
  const arqDur = path.join(video.gerado, 'midia.json');
  const durs = fs.existsSync(arqDur) ? JSON.parse(fs.readFileSync(arqDur, 'utf-8')) : {};
  // a duração fica guardada; o clipe trocado por outro com o mesmo nome (mais novo que a medida) é medido de novo
  const medidoEm = fs.existsSync(arqDur) ? fs.statSync(arqDur).mtimeMs : 0;
  const trocado = (arq) => {
    const s = fs.statSync(arq);
    return s.size > 0 && Math.max(s.mtimeMs, s.birthtimeMs) > medidoEm;
  };
  const lista = rot.fundo ?? [];
  const fundo = lista.map((p, i) => {
    const onde = `fundo[${i}] ${p.midia}`;
    const arq = path.join(video.midia, p.midia ?? '');
    if (!p.midia || !fs.existsSync(arq)) avisos.push(`${onde}: arquivo não existe em midia/`);
    else if (/\.(mp4|webm|mov)$/i.test(p.midia) && (durs[p.midia] === undefined || trocado(arq))) durs[p.midia] = Math.round(duracao(arq) * 100) / 100;
    const de = tempo(p.em, `${onde}.em`);
    const ate = p.ate !== undefined ? tempo(p.ate, `${onde}.ate`) : lista[i + 1] ? tempo(lista[i + 1].em, `fundo[${i + 1}].em`) : total + 0.5;
    if (ate <= de) avisos.push(`${onde}: termina (${ate.toFixed(2)} s) antes de começar (${de.toFixed(2)} s)`);
    return {src: `midia/${p.midia}`, de, ate, desde: p.desde, durClipe: p.dur ?? durs[p.midia], zoom: p.zoom, veu: p.veu};
  });
  fs.writeFileSync(arqDur, JSON.stringify(durs, null, 1));
  // toda mídia com origem e licença em midia/creditos.json (docs/DIRETRIZES.md §4); mídia própria: "fonte": "própria"
  const arqCred = path.join(video.midia, 'creditos.json');
  const creditos = fs.existsSync(arqCred) ? JSON.parse(fs.readFileSync(arqCred, 'utf-8')) : {};
  // os desenhos e as fotos das peças também (0.2.34): um "src" errado só aparecia no meio do render, que parava ali
  const dasPecas = (rot.fx ?? []).flatMap((f, i) => (f.tipo === 'print' ? [] : [...new Set(arquivosDaPeca(f))].map((src) => ({src, onde: `fx[${i}] ${f.tipo}`}))));
  for (const {src, onde} of dasPecas) {
    if (!src.startsWith('midia/')) avisos.push(`${onde}: "src": "${src}" precisa começar com midia/ (${fs.existsSync(path.join(video.midia, src)) ? `use "midia/${src}"` : 'a pasta do vídeo'})`);
    else if (!fs.existsSync(path.join(video.midia, src.slice(6)))) avisos.push(`${onde}: ${src} não existe em midia/`);
  }
  const nomesDasPecas = dasPecas.filter(({src}) => src.startsWith('midia/')).map(({src}) => src.slice(6));
  const semCredito = [...new Set([...lista.map((p) => p.midia), ...nomesDasPecas].filter((m) => m && fs.existsSync(path.join(video.midia, m)) && !creditos[m]))];
  if (semCredito.length) avisos.push(`${semCredito.length} arquivo(s) de midia/ sem crédito em midia/creditos.json (origem e licença; docs/DIRETRIZES.md §4): ${semCredito.join(', ')}`);
  // a mesma imagem ou clipe voltando no vídeo é o que o YouTube chama de repetitivo (10/12/2026); a volta de propósito
  // (retomar uma imagem no fim, por exemplo) leva "repetir": true no fundo
  for (const r of midiaRepetidaNoVideo(lista, creditos)) avisos.push(`fundo[${r.de_novo}] ${r.midia}: a mesma mídia de fundo[${r.primeira}] (${r.outroNome ? `${r.outroNome}, da mesma página de origem: é o mesmo arquivo com outro nome` : 'repetida no vídeo'}); troque, ou "repetir": true se a volta é de propósito`);

  // marca do canal no vídeo (nome e símbolo), para as peças de CTA
  const marcaCanal = video.canal.marca ?? {};
  const marcaVideo = {nome: marcaCanal.nome ?? video.canal.nome ?? ''};
  if (marcaCanal.simbolo?.tipo === 'svg' && video.canalDir) {
    const arq = path.resolve(video.canalDir, marcaCanal.simbolo.arquivo ?? '');
    if (fs.existsSync(arq)) marcaVideo.simbolo = {tipo: 'svg', svg: fs.readFileSync(arq, 'utf-8')};
    else avisos.push(`cta: sumiu o símbolo da marca (${marcaCanal.simbolo.arquivo}); a etiqueta sai com as iniciais`);
  } else if (marcaCanal.simbolo?.tipo === 'iniciais') marcaVideo.simbolo = marcaCanal.simbolo;
  const molde = moldeDaMarca(marcaCanal, avisos);
  if (molde) marcaVideo.molde = molde;

  // peças
  const fx = (rot.fx ?? []).map((f, i) => {
    const onde = `fx[${i}] ${f.tipo}`;
    if (!PECAS.includes(f.tipo)) avisos.push(`${onde}: peça desconhecida (as do kit: ${PECAS.join(', ')})`);
    const r = resolverTempos(f, onde);
    if ((f.tipo === 'inscricao' || f.tipo === 'telafinal') && !r.marca) r.marca = marcaVideo;
    if (f.tipo === 'print') Object.assign(r, propsDoPrint(video, f, onde, avisos));
    const ini = r.em ?? r.de;
    if (typeof ini === 'number' && typeof r.ate === 'number' && r.ate <= ini) avisos.push(`${onde}: termina antes de começar`);
    if (typeof ini === 'number' && (ini < 0 || ini > total)) avisos.push(`${onde}: começa fora do vídeo (${ini.toFixed(2)} s de ${total.toFixed(2)} s)`);
    return r;
  });

  conferirPrints(fx, total, avisos);

  // efeitos sonoros: {"som": "ping", "em": tempo ou [tempos], "vol", "dur"} → motor/assets/sons/<som>.wav
  const sonsDir = path.join(import.meta.dirname, '..', 'assets', 'sons');
  const sons = (rot.sons ?? []).flatMap((s, i) => {
    if (!fs.existsSync(path.join(sonsDir, `${s.som}.wav`))) avisos.push(`sons[${i}]: não existe o som "${s.som}" em motor/assets/sons`);
    return (Array.isArray(s.em) ? s.em : [s.em]).map((e, j) => ({t: tempo(e, `sons[${i}].em[${j}]`), arq: `sons/${s.som}.wav`, vol: s.vol ?? 0.2, ...(s.dur ? {dur: s.dur} : {})}));
  });

  const trilha = fs.existsSync(path.join(video.gerado, 'trilha.wav')) ? {arquivo: 'trilha.wav', vol: rot.volMusica ?? video.canal.volMusica ?? 0.045} : null;
  if (!trilha) avisos.push('sem trilha: rode a etapa trilha (o vídeo sai só com a voz e os efeitos)');

  // CTA do canal (canal.json › cta): etiqueta de inscrição e like, pedido do narrador e tela final. O roteiro troca
  // com "cta": {...} ou desliga com "cta": false. Canal sem cta: nada muda.
  const cta = rot.cta === false ? null : video.canal.cta || (rot.cta && typeof rot.cta === 'object') ? {...(video.canal.cta ?? {}), ...(typeof rot.cta === 'object' ? rot.cta : {})} : null;
  const fxCta = [];
  const sonsCta = [];
  const ocultaCta = [];
  let resumoCta = null;
  if (cta) {
    const flags = Object.fromEntries((rot.beats ?? []).map((b) => [b.id, b]));
    const textos = cta.textos ? {textos: cta.textos} : {};
    const comSom = cta.sons !== false;
    // tela final: começa no bloco de fechamento ("telaFinal": true) e vai até o fim (a etapa narrar estica o vídeo)
    let emTF = null;
    const segTF = Number(cta.telaFinal ?? 0);
    if (cta.encaixe && cta.encaixe !== 'youtube') avisos.push(`cta.encaixe: "${cta.encaixe}" não existe (só "youtube")`);
    if (segTF > 0) {
      const bf = beats.find((b) => flags[b.id]?.telaFinal);
      if (!bf) avisos.push(`cta: o canal pede tela final de ${segTF} s, mas nenhum bloco tem "telaFinal": true (o fechamento do narrador sobre a tela final)`);
      else {
        emTF = Math.max(0, bf.inicio - 0.3);
        const dur = total - emTF;
        if (dur < Math.min(segTF, 10) - 0.5) avisos.push(`cta: a tela final ficou com ${dur.toFixed(1)} s (o canal pede ${segTF}); rode a etapa narrar de novo`);
        if (dur > 20) avisos.push(`cta: a tela final ficou com ${dur.toFixed(1)} s; o YouTube só põe os elementos de tela final nos últimos 20 s (encurte o fechamento)`);
        // vídeo em sequência (07/12/2026): "cta": {"proximo": {"pergunta": "…", "capa": "<arquivo em midia/>"}} no roteiro
        let proximo = null;
        if (cta.proximo && typeof cta.proximo === 'object') {
          const {pergunta, capa} = cta.proximo;
          if (pergunta && pergunta.length > 90) avisos.push(`cta.proximo: a pergunta tem ${pergunta.length} caracteres; acima de 90 ela passa de 2 linhas e encosta nas molduras`);
          if (capa && !fs.existsSync(path.join(video.midia, capa))) avisos.push(`cta.proximo: a capa ${capa} não existe em midia/`);
          if (!pergunta && !capa) avisos.push('cta.proximo: sem "pergunta" nem "capa", não aparece nada');
          proximo = {...(pergunta ? {pergunta} : {}), ...(capa && fs.existsSync(path.join(video.midia, capa)) ? {capa: `midia/${capa}`} : {})};
        }
        fxCta.push({tipo: 'telafinal', em: emTF, ate: total + 0.1, marca: marcaVideo, ...(cta.slogan ?? marcaCanal.slogan ? {slogan: cta.slogan ?? marcaCanal.slogan} : {}), ...textos, ...(proximo ? {proximo} : {}), ...(cta.encaixe ? {encaixe: cta.encaixe} : {})});
        ocultaCta.push([emTF, total + 1]);
        if (comSom) sonsCta.push({t: emTF, arq: 'sons/whoosh.wav', vol: 0.12});
      }
    }
    // etiquetas: no bloco com "cta": "<posição>" (o pedido do narrador), em "cta.quando" do roteiro ou numa posição automática
    const fimConteudo = emTF ?? total;
    const conteudo = beats.filter((b) => b.inicio < fimConteudo - 1);
    const quando = cta.quando ?? {};
    const pedidas = (cta.etiqueta ?? []).filter((p) => {
      const ok = ['inicio', 'meio', 'fim'].includes(p);
      if (!ok) avisos.push(`cta.etiqueta: posição desconhecida "${p}" (use inicio, meio ou fim)`);
      return ok;
    });
    const postas = []; // {p, em, ate}
    const livre = (em) => postas.every((x) => Math.abs(x.em - em) >= DUR_ETIQUETA + 2);
    const por = (p, em, ate) => {
      ate = Math.min(ate, fimConteudo - 0.2);
      if (!(ate - em >= 3.5)) avisos.push(`cta: a etiqueta do ${p} não cabe (${Number.isFinite(em) ? `${em.toFixed(1)} s` : 'tempo inválido'}); escolha outro instante em "cta.quando.${p}"`);
      else postas.push({p, em, ate});
    };
    // 1º as fixas: "cta.quando" do roteiro e o bloco do pedido do narrador ("cta": "<posição>")
    const automaticas = [];
    for (const p of pedidas) {
      const bp = conteudo.find((b) => flags[b.id]?.cta === p);
      if (quando[p] !== undefined) {
        const em = tempo(quando[p], `cta.quando.${p}`);
        por(p, em, em + DUR_ETIQUETA);
      } else if (bp) por(p, bp.inicio + 0.2, bp.inicio + 0.2 + Math.min(10, Math.max(DUR_ETIQUETA, bp.duracao + 0.8)));
      else automaticas.push(p);
    }
    // depois as automáticas, longe das outras: início depois do gancho (≥ 25 s), meio no meio, fim no último bloco
    const ordem = {
      inicio: () => [...conteudo.filter((b) => b.inicio >= 25), ...conteudo.filter((b) => b.inicio < 25).reverse()].filter((b) => b.inicio < fimConteudo * 0.4),
      meio: () => [...conteudo].sort((a, b) => Math.abs(a.inicio - fimConteudo / 2) - Math.abs(b.inicio - fimConteudo / 2)),
      fim: () => [...conteudo].reverse().filter((b) => b.inicio > fimConteudo * 0.6),
    };
    for (const p of automaticas) {
      const b = ordem[p]().find((x) => x.inicio > 3 && livre(x.inicio + 0.3));
      if (b) por(p, b.inicio + 0.3, b.inicio + 0.3 + DUR_ETIQUETA);
      else avisos.push(`cta: a etiqueta do ${p} não coube longe das outras (vídeo curto); ponha um instante em "cta.quando.${p}"`);
    }
    for (const x of postas) {
      if (postas.some((y) => y !== x && y.em < x.em && x.em - y.em < DUR_ETIQUETA + 2)) avisos.push(`cta: a etiqueta do ${x.p} (${x.em.toFixed(1)} s) fica colada em outra; afaste com "cta.quando.${x.p}"`);
      fxCta.push({tipo: 'inscricao', em: x.em, ate: x.ate, marca: marcaVideo, ...(cta.canto ? {canto: cta.canto} : {}), ...textos});
      if (comSom) sonsCta.push({t: x.em, arq: 'sons/whoosh.wav', vol: 0.1}, {t: x.em + ETIQUETA_T.clique, arq: 'sons/clack.wav', vol: 0.16}, {t: x.em + ETIQUETA_T.like, arq: 'sons/pop.wav', vol: 0.14});
    }
    postas.sort((a, b) => a.em - b.em);
    for (const p of cta.pedido ?? []) {
      if (!beats.some((b) => flags[b.id]?.cta === p)) avisos.push(`cta: o canal pede o pedido do narrador no ${p}, mas nenhum bloco tem "cta": "${p}"`);
    }
    // onde o narrador pede, para comparar com a receita do canal (docs/RETENCAO.md)
    const falados = beats.filter((b) => flags[b.id]?.cta).map((b) => `${flags[b.id].cta} em ${mmss(b.inicio)} (${Math.round((100 * b.inicio) / total)}% do vídeo, ${b.duracao.toFixed(1).replace('.', ',')} s)`);
    resumoCta = `${postas.length} etiqueta(s): ${postas.map((x) => `${x.p} ${x.em.toFixed(0)} s`).join(', ') || '—'}${emTF !== null ? `; tela final de ${(total - emTF).toFixed(1)} s` : ''}${falados.length ? `; o narrador pede: ${falados.join(', ')}` : ''}`;
  }

  // estilo de sobreposição (07/12/2026; motor/lib/estilo.mjs): janelas do véu e da grade, legenda que some e cobertura
  const estilo = estiloDoVideo(video.canal, rot, avisos);
  const tf = fxCta.find((f) => f.tipo === 'telafinal');
  const pedido = rot.estilo !== false && !!(video.canal.estilo || rot.estilo);
  const {janelas, oculta: ocultaEstilo, resumo: resumoEstilo} = conferirEstilo({estilo, fx, fimConteudo: tf ? tf.em : total, avisos, pedido});
  if (estilo) estilo.janelas = janelas;

  // animação (10/12/2026, pedido do dono: "quando estiver escasso de imagens/vídeo, substitui pelas suas animações"):
  // canal.json › "animacao": {"cadaMinutos": 2} pede um trecho animado (cena, diagrama ou mapa) a cada tantos minutos
  // do conteúdo; o roteiro troca com "animacao": {...} ou desliga com "animacao": false. Canal sem a chave: nada muda.
  const pedidoAnim = rot.animacao === false ? null : {...(video.canal.animacao ?? {}), ...(rot.animacao && typeof rot.animacao === 'object' ? rot.animacao : {})};
  let resumoAnimacao = null;
  if (pedidoAnim && Number(pedidoAnim.cadaMinutos) > 0) {
    const fimC = tf ? tf.em : total;
    const limite = Number(pedidoAnim.cadaMinutos) * 60;
    const trechos = fx.filter((f) => ANIMADAS.includes(f.tipo) && Number.isFinite(f.em)).map((f) => [f.em, Number.isFinite(f.ate) ? f.ate : f.em + 3]).sort((a, b) => a[0] - b[0]);
    const buracos = [];
    let ultimo = 0;
    let coberto = 0;
    for (const [a, b] of trechos) {
      if (a - ultimo > limite) buracos.push([ultimo, a]);
      coberto += Math.max(0, Math.min(b, fimC) - Math.max(a, ultimo));
      ultimo = Math.max(ultimo, b);
    }
    if (fimC - ultimo > limite) buracos.push([ultimo, fimC]);
    for (const [a, b] of buracos) avisos.push(`animação: de ${mmss(a)} a ${mmss(b)} (${((b - a) / 60).toFixed(1).replace('.', ',')} min) sem trecho animado; o canal pede um a cada ${pedidoAnim.cadaMinutos} min (canal.json › animacao): troque uma cena genérica ou sem imagem do assunto desse trecho por cena, diagrama ou mapa`);
    resumoAnimacao = `${trechos.length} trecho(s) animado(s), ${Math.round((100 * coberto) / Math.max(fimC, 1))}% do conteúdo; ${buracos.length ? `${buracos.length} trecho(s) de mais de ${pedidoAnim.cadaMinutos} min sem animação` : `nenhum trecho de mais de ${pedidoAnim.cadaMinutos} min sem animação`}`;
  }

  // a edição do canal (0.2.14; motor/lib/cara.mjs): legenda, caixas, transição, cor, câmera, etiqueta e tela final
  const edicao = edicaoDoVideo(video.canal, rot, avisos);
  if (edicao) marcarTrocas(fundo, beats);

  const compilado = {
    versao: 1,
    total,
    beats,
    fundo,
    fusao: rot.fusao ?? 0.3,
    fx: [...fx, ...fxCta],
    sons: [...sons, ...sonsCta],
    legenda: rot.legenda === false ? false : {...(rot.legenda?.pontuar ?? video.canal.legenda?.pontuar ? {pontuar: true} : {}), oculta: [...(rot.legenda?.oculta ?? []).map(([a, b], i) => [tempo(a, `legenda.oculta[${i}]`), tempo(b, `legenda.oculta[${i}]`)]), ...ocultaCta, ...ocultaEstilo]},
    // com tela final, ela fica na tela até o fim (só um fade curto no último segundo)
    escurecer: rot.escurecer ?? (ocultaCta.length ? {entra: 0.6, sai: [0.7, 0.05]} : {entra: 0.6, sai: [2.4, 0.2]}),
    trilha,
    tema: {...(video.canal.tema ?? {}), ...(rot.tema ?? {}), cores: {...(video.canal.tema?.cores ?? {}), ...(rot.tema?.cores ?? {})}},
    ...(estilo ? {estilo} : {}),
    ...(edicao ? {edicao} : {}),
  };
  const erros = avisos.filter((a) => a.includes('não sei') || a.includes('não existe') || a.includes('precisa começar com midia/') || a.includes('não está') || a.includes('vazio'));
  fs.writeFileSync(path.join(video.gerado, 'compilado.json'), JSON.stringify(compilado));
  return {compilado, avisos, erros, resumoCta, resumoEstilo, resumoAnimacao};
};
