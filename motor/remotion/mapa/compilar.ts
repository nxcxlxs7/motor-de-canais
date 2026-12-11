import {camSat, distKm, H, lonlat, merc, projetor, type ChaveSat} from './camera';
import {area, caixaEtiqueta, caixaFx, caixaLegenda, foraDaTela, GAP_ETIQUETA, intersecao, tamEtiqueta, type Retangulo} from './medidas';
import type {Compilado, FxC, Geo, ItemC, Lado, Lingua, MovCam, Pt2, RefLugar, RefTempo, SomC, TimelineMotor, TipoFx, Txt} from './tipos';

// Compila o roteiro do motor (narração + cenas em JSON) em tempos absolutos, câmera, efeitos e sons,
// escolhe o lado das etiquetas e aponta problemas (etiqueta cortada, sobreposta, embaixo da legenda...).

/* eslint-disable @typescript-eslint/no-explicit-any */
type Spec = any;

export type Entrada = {doc: string; roteiro: Spec; timeline: TimelineMotor; geo: Geo; lingua?: Lingua};
export type Resultado = {compilado: Compilado; avisos: string[]; amostras: number[][]};

const CAMADA: Record<TipoFx, number> = {
  veu: 0, foco: 0, forma: 1, circulo: 2, regua: 2, rota: 2, seta: 2, anel: 3, ponto: 3, icone: 4,
  etiqueta: 5, nota: 5, numero: 5, animacao: 5.5, legenda: 6, canto: 6, carimbo: 6.5, capitulo: 7, cartao: 8, revela: 0.5,
  desliza: 1.2,
};

export const SONS: Record<string, string> = {
  pop: 'sons/pop.wav',
  tick: 'sons/tick.wav',
  whoosh: 'sons/whoosh.wav',
  erro: 'sons/erro.wav',
  vento: 'sons/vento.wav',
  ping: 'sons/ping.wav',
  carimbo: 'sons/carimbo.wav',
  boom: 'sons/boom.wav',
  ondas: 'sons/ondas.wav',
  mar: 'sons/mar.wav',
  bolhas: 'sons/bolhas.wav',
  apito: 'sons/apito.wav',
  quebra: 'sons/quebra.wav',
  chuva: 'sons/chuva.wav',
};

const SOM_PADRAO: Partial<Record<TipoFx, [string, number]>> = {
  etiqueta: ['pop', 0.1],
  ponto: ['pop', 0.09],
  anel: ['pop', 0.09],
  icone: ['pop', 0.1],
  numero: ['ping', 0.15],
  canto: ['carimbo', 0.2],
  revela: ['whoosh', 0.1],
  capitulo: ['boom', 0.13],
  cartao: ['boom', 0.12],
};

// área "boa" para enquadrar: deixa espaço para a legenda embaixo
const SAFE_W = 1500;
const SAFE_H = 720;
const CY_TELA = 470;
const LADOS: Exclude<Lado, 'auto'>[] = ['dir', 'esq', 'cima', 'baixo'];
const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

export const compilar = ({doc, roteiro, timeline, geo, lingua = 'pt'}: Entrada): Resultado => {
  const avisos: string[] = [];
  const total = timeline.total;
  const beats = timeline.beats.map((b, i) => ({...b, fim: i + 1 < timeline.beats.length ? timeline.beats[i + 1].inicio : total}));
  const marcas = timeline.marcas ?? {};
  const indice = new Map(beats.map((b, i) => [b.id, i]));
  const usadas = new Set<string>();
  const blocos: Spec[] = roteiro.beats;
  if (blocos.length !== beats.length || blocos.some((b, i) => b.id !== beats[i].id)) {
    throw new Error('O timeline não bate com o roteiro (blocos diferentes): rode a narração de novo.');
  }

  const txt = (v: Txt | undefined): string | undefined => {
    if (v === undefined || v === null) return undefined;
    if (typeof v === 'string') return v;
    return v[lingua] ?? v.pt ?? Object.values(v)[0];
  };

  // ------------------------------------------------------------------ tempos
  const tempo = (ref: RefTempo | undefined, bi: number, base: number | undefined, onde: string, padrao = 'inicio'): number => {
    const r = ref ?? padrao;
    if (typeof r === 'number') return beats[bi].inicio + r;
    const s = r.replace(/\s+/g, '');
    if (/^[+-]\d/.test(s)) {
      if (base === undefined) throw new Error(`${onde}: "${r}" relativo só vale em "ate"`);
      return base + parseFloat(s);
    }
    const m = /^([A-Za-z0-9_\-.]+?)([+-]\d+(?:\.\d+)?)?$/.exec(s);
    if (!m) throw new Error(`${onde}: tempo inválido "${r}"`);
    const nome = m[1];
    const off = m[2] ? parseFloat(m[2]) : 0;
    let t0: number | undefined;
    if (nome === 'inicio') t0 = beats[bi].inicio;
    else if (nome === 'fim') t0 = beats[bi].fim;
    else if (marcas[nome] !== undefined) {
      t0 = marcas[nome];
      usadas.add(nome);
    } else if (nome.endsWith('.fim') && indice.has(nome.slice(0, -4))) t0 = beats[indice.get(nome.slice(0, -4))!].fim;
    else if (nome.endsWith('.inicio') && indice.has(nome.slice(0, -7))) t0 = beats[indice.get(nome.slice(0, -7))!].inicio;
    else if (indice.has(nome)) t0 = beats[indice.get(nome)!].inicio;
    if (t0 === undefined) throw new Error(`${onde}: não achei o marcador/bloco "${nome}"`);
    return t0 + off;
  };

  // ------------------------------------------------------------------ lugares
  const ponto = (ref: RefLugar, onde: string): Pt2 => {
    if (Array.isArray(ref)) return ref;
    const l = geo.lugares[ref];
    if (!l) throw new Error(`${onde}: lugar desconhecido "${ref}" (falta em "lugares" ou rode o motor_geo)`);
    return [l.lon, l.lat];
  };
  const nomeLugar = (ref: RefLugar) => (typeof ref === 'string' ? geo.lugares[ref]?.nome : undefined);

  // ------------------------------------------------------------------ câmera
  type Pos = {lon: number; lat: number; z: number};
  const enquadrar = (ids: string[], margem: number, zForcado: number | undefined, onde: string): Pos => {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    const somar = (lon: number, lat: number) => {
      const [x, y] = merc(lon, lat);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    };
    for (const id of ids) {
      const f = geo.formas[id];
      const l = geo.lugares[id];
      if (f) {
        somar(f.bbox[0], f.bbox[1]);
        somar(f.bbox[2], f.bbox[3]);
      } else if (l) somar(l.lon, l.lat);
      else throw new Error(`${onde}: "${id}" não é forma nem lugar`);
    }
    const soPontos = ids.every((id) => !geo.formas[id]);
    const zDe = (folga: number) => {
      const dx = Math.max(x1 - x0 + 2 * folga, 1e-9);
      const dy = Math.max(y1 - y0 + 2 * folga, 1e-9);
      return Math.min(Math.log2((SAFE_W * margem) / (dx * 256)), Math.log2((SAFE_H * margem) / (dy * 256)));
    };
    let z = zDe(0);
    // lugares soltos ganham uma folga de ~90 px para a etiqueta caber
    if (soPontos) z = zDe(90 / (256 * 2 ** z));
    z = zForcado ?? Math.min(z, 12);
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2 + (H / 2 - CY_TELA) / (256 * 2 ** z);
    const [lon, lat] = lonlat(cx, cy);
    return {lon, lat, z: Math.round(z * 100) / 100};
  };

  const alvoDe = (m: MovCam, atual: Pos | null, onde: string): Pos => {
    let alvo: Pos;
    if (m.enquadrar) alvo = enquadrar(Array.isArray(m.enquadrar) ? m.enquadrar : [m.enquadrar], m.margem ?? 1, m.z, onde);
    else {
      const p = m.lugar !== undefined ? ponto(m.lugar, onde) : atual ? ([atual.lon, atual.lat] as Pt2) : null;
      if (!p) throw new Error(`${onde}: a primeira câmera precisa de "lugar" ou "enquadrar"`);
      const z = m.z ?? (m.dz !== undefined && atual ? atual.z + m.dz : atual?.z);
      if (z === undefined) throw new Error(`${onde}: a primeira câmera precisa de "z"`);
      alvo = {lon: p[0], lat: p[1], z};
    }
    if (m.desloc) {
      const s = 256 * 2 ** alvo.z;
      const [x, y] = merc(alvo.lon, alvo.lat);
      const [lon, lat] = lonlat(x - m.desloc[0] / s, y - m.desloc[1] / s);
      alvo = {...alvo, lon, lat};
    }
    return alvo;
  };

  const durAuto = (a: Pos, b: Pos) => {
    const [ax, ay] = merc(a.lon, a.lat);
    const [bx, by] = merc(b.lon, b.lat);
    const pan = Math.hypot(bx - ax, by - ay) * 256 * 2 ** Math.min(a.z, b.z);
    const dz = Math.abs(b.z - a.z);
    return Math.min(4, Math.max(1.2, 1.0 + 0.3 * dz + 0.5 * Math.log2(1 + pan / 900)));
  };

  const chaves: ChaveSat[] = [];
  const derivaPadrao: number = roteiro.deriva ?? 0.01;
  let pos: Pos | null = null;
  let livre = 0;
  let deriva = derivaPadrao;
  blocos.forEach((sb, bi) => {
    for (const m of (sb.cam ?? []) as MovCam[]) {
      const onde = `bloco "${sb.id}", câmera`;
      const alvo = alvoDe(m, pos, onde);
      if (!pos) {
        pos = alvo;
        chaves.push({t: 0, ...alvo});
        deriva = m.deriva ?? derivaPadrao;
        continue;
      }
      const dur = m.dur ?? durAuto(pos, alvo);
      let t0 = m.chega !== undefined ? tempo(m.chega, bi, undefined, onde) - dur : tempo(m.em, bi, undefined, onde);
      if (t0 < livre + 0.05) {
        if (livre - t0 > 0.4) avisos.push(`${onde}: começaria ${(livre - t0).toFixed(1)} s antes do movimento anterior acabar (adiei)`);
        t0 = livre + 0.05;
      }
      if (t0 - livre > 16) avisos.push(`câmera parada ${(t0 - livre).toFixed(0)} s antes de ${fmt(t0)} (bloco "${sb.id}")`);
      chaves.push({t: t0, lon: pos.lon, lat: pos.lat, z: pos.z + Math.min(0.6, deriva * (t0 - livre)), e: 'linear'});
      chaves.push({t: t0 + dur, lon: alvo.lon, lat: alvo.lat, z: alvo.z, e: m.e ?? 'suave'});
      pos = alvo;
      livre = t0 + dur;
      deriva = m.deriva ?? derivaPadrao;
    }
  });
  if (!pos) throw new Error('O roteiro não tem nenhuma câmera ("cam").');
  const pf = pos as Pos;
  chaves.push({t: Math.max(total, livre + 0.1), lon: pf.lon, lat: pf.lat, z: pf.z + Math.min(0.6, deriva * Math.max(0, total - livre)), e: 'linear'});
  const camT = (t: number) => camSat(t, chaves);

  // ------------------------------------------------------------------ efeitos
  const fxs: FxC[] = [];
  const sons: SomC[] = [];
  const auto = new Set<FxC>();
  const som = (t: number, nome: string, vol: number, dur?: number) => sons.push({t, arq: SONS[nome] ?? nome, vol, dur});
  const somFx = (tipo: TipoFx, t: number, spec: Spec) => {
    if (spec === false) return;
    if (typeof spec === 'string') return som(t, spec, SOM_PADRAO[tipo]?.[1] ?? 0.12);
    if (spec && typeof spec === 'object') return som(t, spec.arq, spec.vol ?? 0.12, spec.dur);
    const p = SOM_PADRAO[tipo];
    if (p) som(t, p[0], p[1]);
  };
  const add = (f: Omit<FxC, 'camada'>) => {
    const fx = {...f, camada: CAMADA[f.tipo]} as FxC;
    fxs.push(fx);
    return fx;
  };

  blocos.forEach((sb, bi) => {
    for (const f of (sb.fx ?? []) as Spec[]) {
      const onde = `bloco "${sb.id}", ${f.tipo}`;
      const de = tempo(f.em, bi, undefined, onde);
      let ate = tempo(f.ate, bi, de, onde, 'fim');
      if (ate <= de + 0.3) {
        avisos.push(`${onde}: termina antes de começar (${fmt(de)} → ${fmt(ate)}); usei 2 s`);
        ate = de + 2;
      }
      const comum = {de, ate};
      switch (f.tipo) {
        case 'etiqueta':
        case 'etiquetas': {
          const itens: Spec[] = f.tipo === 'etiqueta' ? [f] : f.lugares.map((x: Spec) => (typeof x === 'string' || Array.isArray(x) ? {lugar: x} : x));
          itens.forEach((it, i) => {
            const t0 = de + i * (f.intervalo ?? 0.35);
            const texto = txt(it.texto ?? f.texto) ?? nomeLugar(it.lugar);
            if (!texto) throw new Error(`${onde}: etiqueta sem texto`);
            const lado = it.lado ?? f.lado ?? 'auto';
            const fx = add({
              tipo: 'etiqueta', de: t0, ate, entra: 0.45, sai: 0.3,
              pos: ponto(it.lugar, onde), texto, sub: txt(it.sub ?? (f.tipo === 'etiqueta' ? f.sub : undefined)),
              lado: lado === 'auto' ? undefined : lado, variante: it.variante ?? f.variante ?? 'normal',
              ponto: it.ponto ?? f.ponto ?? true, pulso: it.pulso ?? f.pulso, tam: f.tam, dx: it.dx ?? f.dx, dy: it.dy ?? f.dy,
            });
            if (lado === 'auto') auto.add(fx);
            somFx('etiqueta', t0, it.som ?? f.som);
          });
          break;
        }
        case 'ponto':
        case 'pontos': {
          const ls: Spec[] = f.tipo === 'ponto' ? [f.lugar] : f.lugares;
          ls.forEach((l, i) => {
            const t0 = de + i * (f.intervalo ?? 0.15);
            add({tipo: 'ponto', de: t0, ate, entra: 0.4, sai: 0.3, pos: ponto(l, onde), cor: f.cor, pulso: f.pulso, raio: f.raio});
            if (i === 0 || f.intervalo >= 0.2) somFx('ponto', t0, f.som);
          });
          break;
        }
        case 'forma': {
          const g = geo.formas[f.forma];
          if (!g) throw new Error(`${onde}: forma desconhecida "${f.forma}" (falta em "formas" ou rode o motor_geo)`);
          const desenhar = f.desenhar ?? (g.tipo === 'img' ? 0.7 : g.tipo === 'poligono' ? 1.4 : 1.6);
          add({
            tipo: 'forma', ...comum, entra: Math.max(0.3, desenhar), sai: f.sai ?? 0.45, forma: f.forma,
            estilo: f.estilo, cor: f.cor, preencher: f.preencher, opac: f.opac, desenhar, fluxo: f.fluxo, larg: f.larg,
          });
          somFx('forma', de, f.som);
          break;
        }
        case 'desliza': {
          // a forma anda pelo globo (rotação na esfera dada por `quat`), sem mudar de tamanho: ep. do Chile deitado sobre o Brasil
          const g = geo.formas[f.forma];
          if (!g || g.tipo !== 'poligono') throw new Error(`${onde}: desliza precisa de um polígono ("${f.forma}")`);
          if (!Array.isArray(f.quat) || f.quat.length !== 4) throw new Error(`${onde}: desliza sem "quat" [w, x, y, z]`);
          add({
            tipo: 'desliza', ...comum, entra: f.dur ?? 4, sai: f.sai ?? 0.45, forma: f.forma, quat: f.quat,
            estilo: f.estilo, cor: f.cor, preencher: f.preencher, opac: f.opac, larg: f.larg,
          });
          somFx('forma', de, f.som);
          break;
        }
        case 'foco': {
          if (!geo.formas[f.forma]) throw new Error(`${onde}: forma desconhecida "${f.forma}"`);
          add({tipo: 'foco', ...comum, entra: 0.7, sai: 0.6, forma: f.forma, opac: f.op ?? 0.55});
          break;
        }
        case 'seta':
          add({tipo: 'seta', ...comum, entra: f.desenhar ?? 0.9, sai: 0.3, pos: ponto(f.de, onde), para: ponto(f.para, onde), curv: f.curv, cor: f.cor, larg: f.larg});
          somFx('seta', de, f.som);
          break;
        case 'rota':
          add({
            tipo: 'rota', ...comum, entra: f.desenhar ?? 1.8, sai: 0.4, pts: (f.pts as Spec[]).map((p) => ponto(p, onde)),
            estilo: f.estilo, cor: f.cor, fluxo: f.fluxo, larg: f.larg, icone: f.icone, desenhar: f.desenhar ?? 1.8,
          });
          somFx('rota', de, f.som);
          break;
        case 'regua': {
          const a = ponto(f.de, onde);
          const b = ponto(f.para, onde);
          const d = distKm(a, b);
          const r = d > 300 ? Math.round(d / 10) * 10 : Math.round(d / 5) * 5;
          add({tipo: 'regua', ...comum, entra: 0.9, sai: 0.3, pos: a, para: b, texto: txt(f.texto) ?? `≈ ${r.toLocaleString('pt-BR')} km`});
          somFx('regua', de, f.som ?? 'tick');
          break;
        }
        case 'circulo':
          add({tipo: 'circulo', ...comum, entra: 1.0, sai: 0.35, pos: ponto(f.lugar, onde), km: f.km, texto: txt(f.texto), cor: f.cor});
          somFx('circulo', de, f.som);
          break;
        case 'anel':
          add({tipo: 'anel', ...comum, entra: 0.6, sai: 0.3, pos: ponto(f.lugar, onde), raio: f.raio ?? 34, cor: f.cor});
          somFx('anel', de, f.som);
          break;
        case 'icone':
          add({
            tipo: 'icone', ...comum, entra: 0.45, sai: 0.3, nome: f.nome, pos: f.lugar !== undefined ? ponto(f.lugar, onde) : undefined,
            para: f.para !== undefined ? ponto(f.para, onde) : undefined, x: f.x, y: f.y, esc: f.esc, dx: f.dx, dy: f.dy, espelho: f.espelho, cor: f.cor,
          });
          somFx('icone', de, f.som);
          break;
        case 'numero':
        case 'nota':
          add({
            tipo: f.tipo, ...comum, entra: 0.45, sai: 0.3, texto: txt(f.texto), sub: txt(f.sub),
            pos: f.lugar !== undefined ? ponto(f.lugar, onde) : undefined, x: f.x, y: f.y, dx: f.dx, dy: f.dy, cor: f.cor, tam: f.tam,
          });
          somFx(f.tipo, de, f.som);
          break;
        case 'legenda': {
          const texto = txt(f.texto)!;
          add({tipo: 'legenda', ...comum, entra: 0.5, sai: 0.3, texto, cor: f.cor});
          if (caixaLegenda(texto).linhas > 1) avisos.push(`${onde}: legenda longa (vai quebrar em 2 linhas): "${texto}"`);
          somFx('legenda', de, f.som);
          break;
        }
        case 'canto':
          add({tipo: 'canto', ...comum, entra: 0.5, sai: 0.35, texto: txt(f.texto), sub: txt(f.sub)});
          somFx('canto', de, f.som);
          break;
        case 'capitulo':
          add({tipo: 'capitulo', ...comum, entra: 0.6, sai: 0.5, num: f.num !== undefined ? String(f.num) : undefined, texto: txt(f.texto)});
          somFx('capitulo', de, f.som);
          break;
        case 'cartao': {
          const itens: ItemC[] = ((f.itens ?? []) as Spec[]).map((it, i) => ({
            rotulo: txt(it.rotulo) ?? '',
            valor: txt(it.valor) ?? '',
            num: it.num,
            cor: it.cor,
            destaque: it.destaque,
            t: it.em !== undefined ? tempo(it.em, bi, undefined, onde) : de + 0.7 + i * (f.intervalo ?? 0.45),
          }));
          add({tipo: 'cartao', ...comum, entra: 0.5, sai: 0.45, titulo: txt(f.titulo), sub: txt(f.sub), modo: f.modo ?? 'barras', itens, estilo: f.lado ?? 'tela'});
          somFx('cartao', de, f.som);
          if (f.som !== false) itens.forEach((it) => som(it.t!, 'tick', 0.13, 1));
          break;
        }
        case 'veu':
          add({tipo: 'veu', ...comum, entra: 0.6, sai: 0.6, opac: f.op ?? 0.3});
          break;
        case 'animacao': {
          // animação de tela cheia (registro em motor/remotion/mapa/animacoes.ts), com as etapas presas aos marcadores: itens [{rotulo, em}]
          const itens: ItemC[] = ((f.itens ?? []) as Spec[]).map((it) => ({rotulo: txt(it.rotulo) ?? '', valor: '', t: tempo(it.em, bi, undefined, onde)}));
          add({tipo: 'animacao', ...comum, entra: 0.7, sai: 0.7, nome: f.nome, itens});
          if (f.som !== undefined) somFx('animacao', de, f.som);
          break;
        }
        case 'revela': {
          // imagem presa ao mapa que aparece pela ordem guardada no alfa (feita à parte): chão sem floresta, cheia, desmatamento ano a ano
          const lista: string[] = f.formas ?? [f.forma];
          for (const id of lista) {
            const g = geo.formas[id];
            if (!g || g.tipo !== 'img') throw new Error(`${onde}: "${id}" precisa ser uma forma {"imagem", "bbox"}`);
          }
          add({
            tipo: 'revela', ...comum, entra: f.dur ?? 5, sai: f.volta ?? 1.2, forma: lista[0], formas: f.formas, opac: f.opac, niveis: f.niveis,
            saida: f.saida ?? 'funde', anos: f.anos, sub: txt(f.sub), e: f.e, frente: f.frente, larg: f.larg,
            // passos: depois da entrada, a frente anda para outros níveis em marcadores da narração (ep. do Taquari: a régua subindo)
            passos: f.passos ? (f.passos as Spec[]).map((p) => ({t: tempo(p.em, bi, undefined, onde), nivel: p.nivel, dur: p.dur ?? 2})) : undefined,
          });
          if (f.som !== undefined) somFx('revela', de, f.som);
          break;
        }
        case 'carimbo': {
          // frase (opcional) e o carimbo por cima ("FALSO", "EXAGERO"...); o carimbo bate em `selo_em` (padrão: 0,7 s depois)
          const tSelo = f.selo_em !== undefined ? tempo(f.selo_em, bi, undefined, onde) : de + (f.texto ? 0.7 : 0.1);
          add({
            tipo: 'carimbo', ...comum, entra: 0.45, sai: 0.35, texto: txt(f.texto), selo: txt(f.selo), tSelo, cor: f.cor,
            x: f.x, y: f.y, rot: f.rot, tam: f.tam,
          });
          if (f.som !== false) som(tSelo, typeof f.som === 'string' ? f.som : 'carimbo', 0.22);
          break;
        }
        default:
          throw new Error(`${onde}: tipo de efeito desconhecido`);
      }
    }
    for (const a of (sb.amb ?? []) as Spec[]) {
      const onde = `bloco "${sb.id}", amb`;
      const t0 = tempo(a.em, bi, undefined, onde);
      const t1 = tempo(a.ate, bi, t0, onde, 'fim');
      som(t0, a.som, a.vol ?? 0.1, Math.max(0.5, t1 - t0));
    }
  });

  // uma legenda (ou canto) por vez: a anterior sai quando a próxima entra
  for (const tipo of ['legenda', 'canto', 'capitulo'] as TipoFx[]) {
    const lista = fxs.filter((f) => f.tipo === tipo).sort((a, b) => a.de - b.de);
    for (let i = 0; i + 1 < lista.length; i++) {
      if (lista[i].ate > lista[i + 1].de) {
        lista[i].ate = lista[i + 1].de;
        lista[i].sai = Math.min(lista[i].sai, 0.25);
      }
    }
  }
  fxs.sort((a, b) => a.camada - b.camada || a.de - b.de);

  // ------------------------------------------------------------------ lado das etiquetas
  const tapaTudo = (t: number) => fxs.some((f) => ((f.tipo === 'cartao' && f.estilo === 'tela') || f.tipo === 'animacao') && t >= f.de + f.entra && t < f.ate - f.sai);
  const instantes = (f: FxC) => {
    const ts: number[] = [];
    for (let t = f.de + Math.min(0.4, f.entra); t <= f.ate - f.sai; t += 0.5) ts.push(t);
    return ts.length ? ts : [(f.de + f.ate) / 2];
  };
  const obstaculo = (o: FxC, P: ReturnType<typeof projetor>): Retangulo | null => {
    if (o.tipo === 'etiqueta' && !o.lado) return null;
    return caixaFx(o, P);
  };
  const etiquetas = fxs.filter((f) => auto.has(f)).sort((a, b) => a.de - b.de);
  for (const e of etiquetas) {
    const {w, h} = tamEtiqueta(e.texto!, e.sub, e.tam);
    const gap = e.ponto === false ? 8 : GAP_ETIQUETA;
    let melhor: Exclude<Lado, 'auto'> = 'dir';
    let nota = Infinity;
    LADOS.forEach((lado, li) => {
      let s = li * 40;
      for (const t of instantes(e)) {
        if (tapaTudo(t)) continue;
        const P = projetor(camT(t));
        const [x, y] = P(e.pos![0], e.pos![1]);
        const cx = caixaEtiqueta(x + (e.dx ?? 0), y + (e.dy ?? 0), lado, w, h, gap);
        s += 4 * foraDaTela(cx);
        for (const o of fxs) {
          if (o === e || t < o.de || t >= o.ate) continue;
          const ob = obstaculo(o, P);
          if (ob) s += intersecao(cx, ob) * (o.tipo === 'legenda' ? 2.5 : 1.5);
          if ((o.tipo === 'etiqueta' && o.ponto !== false) || o.tipo === 'ponto' || o.tipo === 'anel') {
            const [px, py] = P(o.pos![0], o.pos![1]);
            s += 2 * intersecao(cx, {x0: px - 11, y0: py - 11, x1: px + 11, y1: py + 11});
          }
        }
      }
      if (s < nota) {
        nota = s;
        melhor = lado;
      }
    });
    e.lado = melhor;
  }

  // ------------------------------------------------------------------ checagem final
  const problemas = new Map<string, {de: number; ate: number}>();
  const marcar = (chave: string, t: number) => {
    const p = problemas.get(chave);
    if (p) p.ate = t;
    else problemas.set(chave, {de: t, ate: t});
  };
  // a chave leva o índice do efeito (dois efeitos de mesmo texto não viram um aviso só); o índice sai na hora de mostrar
  const nome = (f: FxC) => `${f.tipo} "${f.texto ?? f.nome ?? f.forma ?? ''}"#${fxs.indexOf(f)}`;
  for (let t = 0; t < total; t += 0.25) {
    if (tapaTudo(t)) continue;
    const P = projetor(camT(t));
    const vis = fxs.filter((f) => t >= f.de + f.entra * 0.7 && t < f.ate - f.sai);
    const caixas = vis.map((f) => [f, caixaFx(f, P)] as const).filter((x): x is readonly [FxC, Retangulo] => x[1] !== null);
    for (const [f, c] of caixas) {
      if (foraDaTela(c) > 0.12 * area(c)) marcar(`${nome(f)} cortada na tela`, t);
      if (f.tipo === 'etiqueta' && f.pos) {
        const [x, y] = P(f.pos[0], f.pos[1]);
        if (x < 0 || x > 1920 || y < 0 || y > 1080) marcar(`${nome(f)}: o lugar está fora da tela`, t);
      }
    }
    for (let i = 0; i < caixas.length; i++) {
      for (let j = i + 1; j < caixas.length; j++) {
        const [a, ca] = caixas[i];
        const [b, cb] = caixas[j];
        if (intersecao(ca, cb) > 0.12 * Math.min(area(ca), area(cb))) marcar(`${nome(a)} em cima de ${nome(b)}`, t);
      }
    }
  }
  for (const [chave, p] of problemas) if (p.ate - p.de >= 0.25) avisos.push(`${chave.replace(/#\d+/g, '')} (${fmt(p.de)} a ${fmt(p.ate)})`);
  const sobras = Object.keys(marcas).filter((m) => !usadas.has(m));
  if (sobras.length) avisos.push(`marcadores sem uso: ${sobras.join(', ')}`);
  blocos.forEach((sb) => {
    if (!(sb.fx ?? []).length) avisos.push(`bloco "${sb.id}" sem nenhum efeito na tela`);
  });

  // ------------------------------------------------------------------ sons da câmera
  for (let i = 1; i < chaves.length; i++) {
    const a = chaves[i - 1];
    const b = chaves[i];
    if (b.e === 'linear') continue;
    const [ax, ay] = merc(a.lon, a.lat);
    const [bx, by] = merc(b.lon, b.lat);
    const pan = (Math.hypot(bx - ax, by - ay) * 256 * Math.pow(2, (a.z + b.z) / 2)) / 1000;
    const forca = Math.min(1, Math.max(Math.abs(b.z - a.z) / 2.5, pan / 1.6));
    if (forca > 0.25) som(a.t + 0.02, 'whoosh', 0.08 + 0.12 * forca, 2);
  }
  sons.sort((a, b) => a.t - b.t);
  const sonsLimpos = sons.filter((s, i) => !(s.arq === SONS.pop && sons.slice(Math.max(0, i - 3), i).some((o) => o.arq === s.arq && s.t - o.t < 0.07)));

  const amostras: number[][] = [];
  for (let t = 0; t <= total; t += 0.25) {
    const c = camT(t);
    amostras.push([+t.toFixed(2), +c.cx.toFixed(7), +c.cy.toFixed(7), +c.z.toFixed(3)]);
  }

  const compilado: Compilado = {
    doc,
    lingua,
    titulo: txt(roteiro.titulo) ?? doc,
    tema: roteiro.tema ?? 'canal',
    total,
    camera: chaves.map((k) => ({...k, t: +k.t.toFixed(3), lon: +k.lon.toFixed(5), lat: +k.lat.toFixed(5), z: +k.z.toFixed(3)})),
    fx: fxs,
    sons: sonsLimpos.map((s) => ({...s, t: +s.t.toFixed(3)})),
    narracao: beats.map((b) => ({id: b.id, arquivo: b.arquivo, inicio: b.inicio, duracao: b.duracao})),
    musica: roteiro.musica ?? 'trilha.wav',
    // trilha: 0.045, a mesma do motor geral (pedido do dono em 05/11/2026)
    volMusica: roteiro.volMusica ?? 0.045,
  };
  return {compilado, avisos, amostras};
};
