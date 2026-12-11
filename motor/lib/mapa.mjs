// Vídeo de mapa (roteiro.json com "tipo": "mapa"): o compilar e o que o render precisa dele.
// O compilar do mapa é TypeScript (motor/remotion/mapa/compilar.ts, o mesmo código da composição): o esbuild o empacota
// na memória e o Node o importa. Veio do motor de mapa de um canal de geografia (10/12/2026).
import fs from 'node:fs';
import path from 'node:path';
import {build} from 'esbuild';
import {lerRoteiro, MOTOR} from './caminhos.mjs';

const lerJson = (arq) => JSON.parse(fs.readFileSync(arq, 'utf-8'));

/** O vídeo é de mapa? */
export const ehMapa = (video) => lerRoteiro(video).tipo === 'mapa';

let compilarTs = null;
const carregarCompilar = async () => {
  if (compilarTs) return compilarTs;
  const r = await build({
    entryPoints: [path.join(MOTOR, 'motor', 'remotion', 'mapa', 'compilar.ts')],
    bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'error',
  });
  const codigo = Buffer.from(r.outputFiles[0].text, 'utf-8').toString('base64');
  compilarTs = (await import(`data:text/javascript;base64,${codigo}`)).compilar;
  return compilarTs;
};

/**
 * Lugares com coordenada fixa e formas desenhadas à mão (pts) valem direto do roteiro, sem rodar o geo de novo.
 * Devolve o geo.json do vídeo já com eles (e grava).
 */
const geoComRoteiro = (video, roteiro) => {
  const arq = path.join(video.gerado, 'geo.json');
  if (!fs.existsSync(arq)) throw new Error('falta gerado/geo.json: rode a etapa geo antes');
  const geo = lerJson(arq);
  for (const [id, l] of Object.entries(roteiro.lugares ?? {})) {
    if (typeof l.lon === 'number' && typeof l.lat === 'number') geo.lugares[id] = {lon: l.lon, lat: l.lat, nome: l.nome ?? id};
    else if (geo.lugares[id] && l.nome) geo.lugares[id].nome = l.nome;
  }
  for (const [id, f] of Object.entries(roteiro.formas ?? {})) {
    if (!f.pts) continue;
    const xs = f.pts.map((p) => p[0]);
    const ys = f.pts.map((p) => p[1]);
    const bbox = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    geo.formas[id] = f.fechar ? {tipo: 'poligono', aneis: [f.pts], bbox} : {tipo: 'linha', linhas: [f.pts], bbox};
  }
  fs.writeFileSync(arq, JSON.stringify(geo));
  return geo;
};

/**
 * Compila o vídeo de mapa: gerado/compilado.json (câmera, efeitos, sons) e gerado/camera.json (as amostras da câmera,
 * que a etapa mapas usa para montar só as imagens de satélite que a tela vai mostrar).
 */
export const compilarMapa = async (video) => {
  const compilar = await carregarCompilar();
  const roteiro = lerRoteiro(video);
  const arqTl = path.join(video.gerado, 'timeline.json');
  if (!fs.existsSync(arqTl)) throw new Error('falta gerado/timeline.json: rode a etapa narrar antes');
  const geo = geoComRoteiro(video, roteiro);
  // a língua escolhe o texto quando o roteiro traz mais de uma ({"pt": "...", "es": "..."})
  const lingua = (roteiro.lingua ?? video.canal.idioma ?? 'pt').slice(0, 2).toLowerCase();
  const {compilado, avisos, amostras} = compilar({doc: video.id, roteiro, timeline: lerJson(arqTl), geo, lingua});
  // animação de tela cheia que o motor não tem: o vídeo mostraria o mapa no lugar, calado
  const conhecidas = animacoesDoMapa();
  for (const fx of compilado.fx.filter((f) => f.tipo === 'animacao' && !conhecidas.includes(f.nome))) {
    const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    avisos.push(`animação "${fx.nome}" (${mmss(fx.de)} a ${mmss(fx.ate)}) não existe no motor (${conhecidas.length ? `há: ${conhecidas.join(', ')}` : 'o registro está vazio'}): nesse trecho aparece só o mapa`);
  }
  fs.writeFileSync(path.join(video.gerado, 'compilado.json'), JSON.stringify(compilado));
  fs.writeFileSync(path.join(video.gerado, 'camera.json'), JSON.stringify({amostras}));
  return {compilado, avisos};
};

/** Os nomes do registro de animações de tela cheia (motor/remotion/mapa/animacoes.ts), lidos do código. */
export const animacoesDoMapa = () => {
  const txt = fs.readFileSync(path.join(MOTOR, 'motor', 'remotion', 'mapa', 'animacoes.ts'), 'utf-8');
  const corpo = txt.match(/ANIMACOES_MAPA[^=]*=\s*\{([^}]*)\}/)?.[1] ?? '';
  return [...corpo.matchAll(/^\s*['"]?([\w-]+)['"]?\s*:/gm)].map((m) => m[1]);
};

/** O que a composição Mapa recebe: {compilado, geo, mapas}. */
export const propsDoMapa = (video) => {
  const ler = (nome, etapa) => {
    const arq = path.join(video.gerado, nome);
    if (!fs.existsSync(arq)) throw new Error(`falta gerado/${nome}: rode a etapa ${etapa} antes`);
    return lerJson(arq);
  };
  return {compilado: ler('compilado.json', 'compilar'), geo: ler('geo.json', 'geo'), mapas: ler('mapas.json', 'mapas')};
};
