#!/usr/bin/env node
// Base de mapa para a peça "mapa" do kit: um SVG da terra (Natural Earth 1:50m, domínio público) numa caixa de
// longitude e latitude, em projeção equirretangular (a mesma conta que a peça usa para pôr pontos e rotas).
//
//   node bin/mapa.mjs <saida.svg> <lonMin> <latMin> <lonMax> <latMax> [--largura 2400] [--terra #hex] [--mar #hex]
//                     [--borda #hex] [--fronteiras #hex|nao] [--grade 10|0]
//
// A caixa pode passar de 180° (ex.: 140 a 200 para o mar de Ross e a Nova Zelândia): a longitude a oeste é somada
// a 360. O arquivo vai para a pasta midia/ do vídeo; o crédito é "Natural Earth (domínio público)". Os dados ficam
// em cache/ne/ do motor (baixados uma vez do repositório oficial da Natural Earth).
//
// A peça cobre a tela de 16:9 com a base: caixa mais alta perde o alto e o baixo; mais larga, as pontas dos lados.
// Fora de 16:9, o comando avisa e mostra a caixa que cabe; com --ajustar, já desenha nela (e diz qual pôr no roteiro).
import fs from 'node:fs';
import path from 'node:path';
import {caixaNaTela} from '../motor/lib/caixa-tela.mjs';

const AJUSTAR = process.argv.includes('--ajustar');
const args = process.argv.slice(2).filter((a) => a !== '--ajustar');
const pos = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const op = Object.fromEntries(args.flatMap((a, i) => (a.startsWith('--') ? [[a.slice(2), args[i + 1]]] : [])));
if (pos.length < 5) {
  console.error('uso: node bin/mapa.mjs <saida.svg> <lonMin> <latMin> <lonMax> <latMax> [--ajustar] [--largura 2400] [--terra #hex] [--mar #hex] [--borda #hex] [--fronteiras #hex|nao] [--grade 10|0]');
  process.exit(1);
}
const [saida, ...nums] = pos;
let [lon0, lat0, lon1, lat1] = nums.slice(0, 4).map(Number);
if (!(lon1 > lon0 && lat1 > lat0)) {
  console.error('a caixa precisa de lonMin < lonMax e latMin < latMax');
  process.exit(1);
}
const tela = caixaNaTela([lon0, lat0, lon1, lat1]);
if (tela.corta && AJUSTAR) {
  [lon0, lat0, lon1, lat1] = tela.nova;
  console.log(`caixa ajustada a 16:9: ${tela.nova.join(' ')}. Ponha esta no "caixa" da peça mapa.`);
} else if (tela.corta) {
  const prop = tela.prop.toFixed(2).replace('.', ',');
  console.warn(`AVISO: a caixa tem proporção ${prop} (altura ÷ largura) e a tela, 0,56. A peça mapa cobre a tela inteira, então ${tela.corta === 'lados' ? 'as pontas dos lados ficam' : 'o alto e o baixo ficam'} fora do vídeo.`);
  console.warn(`  Para caber tudo: ${tela.nova.join(' ')} (ou rode de novo com --ajustar).`);
}
const W = Number(op.largura ?? 2400);
const H = Math.round((W * (lat1 - lat0)) / (lon1 - lon0));
const cores = {
  terra: op.terra ?? '#16324A',
  mar: op.mar ?? '#061A2C',
  borda: op.borda ?? '#2F5C7A',
  fronteiras: op.fronteiras ?? '#24496A',
  grade: '#0E2A44',
};
const grade = Number(op.grade ?? 10);

const CACHE = path.join(import.meta.dirname, '..', 'cache', 'ne');
const FONTE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson';
const dados = async (nome) => {
  const arq = path.join(CACHE, `${nome}.geojson`);
  if (!fs.existsSync(arq)) {
    fs.mkdirSync(CACHE, {recursive: true});
    console.log(`baixando ${nome} da Natural Earth...`);
    const r = await fetch(`${FONTE}/${nome}.geojson`);
    if (!r.ok) throw new Error(`Natural Earth respondeu ${r.status} para ${nome}`);
    fs.writeFileSync(arq + '.part', Buffer.from(await r.arrayBuffer()));
    fs.renameSync(arq + '.part', arq);
  }
  return JSON.parse(fs.readFileSync(arq, 'utf-8'));
};

// caixa que passa de 180° (ou de −180°): o mundo é desenhado de novo, deslocado 360°, em vez de mexer ponto a
// ponto (um polígono que cruza a linha de data, como a Antártida, viraria uma faixa falsa)
const desloc = [0, ...(lon1 > 180 ? [360] : []), ...(lon0 < -180 ? [-360] : [])];
const px = (lon) => ((lon - lon0) / (lon1 - lon0)) * W;
const py = (lat) => ((lat1 - lat) / (lat1 - lat0)) * H;

/** Anel → trecho de path, sem pontos a menos de 0,6 px um do outro; null se o anel nem passa perto da caixa. */
const anel = (coords, fechar = true, d0 = 0) => {
  const pts = coords.map(([lon, lat]) => [px(lon + d0), py(lat)]);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const m = 0.05 * Math.max(W, H);
  if (Math.max(...xs) < -m || Math.min(...xs) > W + m || Math.max(...ys) < -m || Math.min(...ys) > H + m) return null;
  let d = '';
  let ant = null;
  for (const [x, y] of pts) {
    if (ant && Math.hypot(x - ant[0], y - ant[1]) < 0.6) continue;
    d += `${d ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
    ant = [x, y];
  }
  return d + (fechar ? 'Z' : '');
};
const caminhos = (gj, fechar) => {
  const out = [];
  for (const f of gj.features) {
    const g = f.geometry;
    if (!g) continue;
    const polis = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : g.type === 'LineString' ? [[g.coordinates]] : g.type === 'MultiLineString' ? [g.coordinates] : [];
    for (const p of polis) for (const r of p) for (const d0 of desloc) {
      const d = anel(r, fechar, d0);
      if (d) out.push(d);
    }
  }
  return out.join('');
};

const terra = caminhos(await dados('ne_50m_land'), true);
const fronteiras = op.fronteiras === 'nao' ? '' : caminhos(await dados('ne_50m_admin_0_boundary_lines_land'), false);
let linhasGrade = '';
if (grade > 0) {
  for (let lon = Math.ceil(lon0 / grade) * grade; lon <= lon1; lon += grade) linhasGrade += `M${px(lon).toFixed(1)} 0V${H}`;
  for (let lat = Math.ceil(lat0 / grade) * grade; lat <= lat1; lat += grade) linhasGrade += `M0 ${py(lat).toFixed(1)}H${W}`;
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<!-- Natural Earth 1:50m (domínio público), caixa ${lon0} ${lat0} ${lon1} ${lat1}, equirretangular -->
<rect width="${W}" height="${H}" fill="${cores.mar}"/>
${linhasGrade ? `<path d="${linhasGrade}" stroke="${cores.grade}" stroke-width="1.5" fill="none"/>` : ''}
<path d="${terra}" fill="${cores.terra}" stroke="${cores.borda}" stroke-width="1.6" stroke-linejoin="round" fill-rule="evenodd"/>
${fronteiras ? `<path d="${fronteiras}" stroke="${cores.fronteiras}" stroke-width="1.2" fill="none" stroke-linejoin="round"/>` : ''}
</svg>
`;
fs.mkdirSync(path.dirname(path.resolve(saida)), {recursive: true});
fs.writeFileSync(saida, svg);
console.log(`${saida}: ${W}×${H} px, caixa ${lon0} ${lat0} ${lon1} ${lat1} (${(svg.length / 1024).toFixed(0)} KB)`);
