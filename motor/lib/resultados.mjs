// O registro de testes do canal (22/12/2026, pedido do dono depois de estudar um canal que cresceu assim): o que cada
// vídeo mudou em relação aos anteriores e quantas views fez depois. Até aqui o motor publicava e esquecia: o que deu
// certo só virava regra se alguém lembrasse de escrever nos "Aprendizados".
//
// Fica em <canal>/resultados.json, que é do canal, não do vídeo: o apagar-sobras não mexe nele. De cada vídeo:
//   o que foi feito  título, modelo, duração (a nossa e a do modelo) e o teste ("teste" do pauta.json); entra no render
//                    e no apagar-sobras, antes de o roteiro sair
//   as leituras      as views públicas, com a hora em que foram lidas (bin/resultados.mjs, uma lista por dia)
//   o Studio         cliques na capa e minutos por view, que só o dono vê e só entram se alguém os escrever
// Um vídeo só se compara com os outros na mesma idade (2, 7 e 28 dias): vídeo novo sempre parece pior que o antigo.
// Aqui fica a regra (sem rede, para os testes chamarem direto) e, no fim, a leitura e a gravação.
import fs from 'node:fs';
import path from 'node:path';
import {acertarLinks, canalDoVideo, lerMemoria, lerPublicacao, linkProprio, mesmoVideo, palavras} from './variedade.mjs';

export const ARQUIVO = 'resultados.json';

/** O que dá para mudar num vídeo. Um teste mexe numa só: com duas, não dá para saber qual fez a diferença. */
export const PECAS = {
  assunto: 'assunto',
  roteiro: 'estrutura do roteiro',
  duracao: 'duração',
  titulo: 'título',
  capa: 'capa',
};

// Os limites, num lugar só. O 2×, o 0,5× e os 3 em cada 4 são escolha nossa, não uma medida do YouTube.
export const LIMITES = {
  marcos: [2, 7, 28], // dias depois de publicado
  folga: 0.5, // as views do marco saem de uma leitura antes e uma depois, as duas a no máximo 50% do marco
  vizinhos: 10, // vídeos do canal com que se compara (os publicados mais perto deste)
  minimo: 5, // com menos vídeos na mesma idade, não há com o que comparar
  rendeu: 2, // vezes a mediana dos vizinhos…
  fraco: 0.5,
  destaque: 0.75, // …e acima (ou abaixo) de 3 em cada 4 deles: em canal de altos e baixos, quase metade passa de 2×
  provas: 2, // vídeos que renderam com a mesma mudança para sugerir virar regra
  entreLeituras: 20, // horas
  acompanhar: 35, // dias em que cada leitura fica guardada; depois, só a última
};

const DIA = 864e5;
const mediana = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null;
};

/** O "teste" do pauta.json está certo? null se sim; senão, o que falta. `null` e `false` querem dizer "sem teste". */
export const erroNoTeste = (t) => {
  if (t === null || t === undefined || t === false) return null;
  if (typeof t !== 'object' || Array.isArray(t)) return '"teste" é {"peca": "…", "mudou": "…"}, ou null quando o vídeo não testa nada';
  if (!Object.hasOwn(PECAS, t.peca)) return `"teste.peca" é uma só destas: ${Object.keys(PECAS).join(', ')}${Array.isArray(t.peca) ? ' (duas ao mesmo tempo não dizem qual funcionou)' : ''}`;
  if (!String(t.mudou ?? '').trim()) return '"teste.mudou" diz o que mudou em relação aos vídeos anteriores, numa frase';
  return null;
};

/** A idade do vídeo numa leitura, em dias. Só com a data exata: a da lista do canal ("2 weeks ago") erra por dias. */
const idade = (v, em) => (v.publicado && v.exata ? (new Date(em) - new Date(v.publicado)) / DIA : null);

/** As views do vídeo no marco (em dias), por uma reta entre a leitura de antes e a de depois. null = não medido. */
export const noMarco = (v, marco) => {
  const ls = (v.leituras ?? []).map((l) => ({d: idade(v, l.em), views: l.views})).filter((l) => l.d !== null && l.d >= 0).sort((a, b) => a.d - b.d);
  const antes = ls.filter((l) => l.d <= marco).at(-1);
  const depois = ls.find((l) => l.d >= marco);
  if (!antes || !depois || marco - antes.d > marco * LIMITES.folga || depois.d - marco > marco * LIMITES.folga) return null;
  if (depois.d === antes.d) return antes.views;
  return Math.round(antes.views + ((depois.views - antes.views) * (marco - antes.d)) / (depois.d - antes.d));
};

/**
 * O vídeo contra os vizinhos dele, na maior idade que já dá para comparar.
 * {resultado: 'rendeu' | 'igual' | 'fraco' | 'cedo', marco, views, mediana, razao, vizinhos}
 */
export const julgar = (videos, v) => {
  const L = LIMITES;
  for (const marco of [...L.marcos].reverse()) {
    const views = noMarco(v, marco);
    if (views === null) continue;
    const longe = (x) => Math.abs(new Date(x.publicado) - new Date(v.publicado));
    const viz = videos.filter((x) => x !== v && noMarco(x, marco) !== null).sort((a, b) => longe(a) - longe(b)).slice(0, L.vizinhos);
    if (viz.length < L.minimo) continue;
    const deles = viz.map((x) => noMarco(x, marco));
    const med = mediana(deles);
    if (!med) continue;
    const razao = views / med;
    const acima = deles.filter((x) => views > x).length / deles.length;
    const abaixo = deles.filter((x) => views < x).length / deles.length;
    return {resultado: razao >= L.rendeu && acima >= L.destaque ? 'rendeu' : razao <= L.fraco && abaixo >= L.destaque ? 'fraco' : 'igual', marco, views, mediana: med, razao, vizinhos: viz.length};
  }
  return {resultado: 'cedo'};
};

/** Os testes juntos pela mudança (a peça e o "mudou", sem olhar maiúscula nem pontuação), com o que cada um deu e o que
 *  fazer com isso. Duas mudanças diferentes na mesma peça não provam uma à outra. */
export const porMudanca = (videos) => {
  const grupos = new Map();
  for (const v of videos) {
    if (!v.teste) continue;
    const chave = `${v.teste.peca}|${palavras(v.teste.mudou).join(' ')}`;
    if (!grupos.has(chave)) grupos.set(chave, {peca: v.teste.peca, mudou: v.teste.mudou, testes: []});
    grupos.get(chave).testes.push({video: v, ...julgar(videos, v)});
  }
  const ordem = Object.keys(PECAS);
  return [...grupos.values()].sort((a, b) => ordem.indexOf(a.peca) - ordem.indexOf(b.peca)).map((g) => {
    const n = (r) => g.testes.filter((t) => t.resultado === r).length;
    const [rendeu, fraco, cedo] = [n('rendeu'), n('fraco'), n('cedo')];
    const conclusao =
      cedo === g.testes.length ? 'cedo para dizer'
      : rendeu >= LIMITES.provas && !fraco ? `rendeu ${rendeu} vezes: proponha ao dono virar regra nos "Aprendizados"`
      : rendeu && fraco ? 'deu os dois resultados: não é a mudança que decide'
      : rendeu ? 'rendeu uma vez: repita a mesma mudança em mais um vídeo antes de virar regra'
      : fraco >= LIMITES.provas ? `fraco ${fraco} vezes: pare com essa mudança`
      : fraco ? 'fraco uma vez: pode ter sido o vídeo'
      : 'não mudou o resultado';
    return {...g, rendeu, fraco, cedo, conclusao};
  });
};

/** Acha o vídeo no registro: pelo id do YouTube, pelo nome da pasta ou, na falta dos dois, pelo título. */
const achar = (videos, x) =>
  videos.find((v) => x.youtube && v.youtube === x.youtube) ?? videos.find((v) => x.id && v.id === x.id) ?? videos.find((v) => !(v.youtube && x.youtube) && mesmoVideo(v, x));

/** Junta o que foi feito (do render) ao registro. O que vier vazio não apaga o que já estava lá. */
export const juntarFeito = (videos, feito) => {
  const limpo = Object.fromEntries(Object.entries(feito).filter(([, x]) => x !== undefined));
  const v = achar(videos, limpo);
  if (v) return Object.assign(v, limpo);
  videos.push({...limpo, leituras: []});
  return videos.at(-1);
};

/** Junta a lista do canal ({id, titulo, views, ts}) ao registro: vídeo novo entra, e cada um ganha a leitura de agora. */
export const juntarLeitura = (videos, lista, agora, memoria = {videos: []}) => {
  let novos = 0;
  for (const x of lista) {
    const m = memoria.videos.find((y) => y.youtube === x.id);
    let v = achar(videos, {youtube: x.id, id: m?.id, titulo: x.titulo});
    if (!v) {
      v = {id: m?.id ?? x.id, titulo: m?.titulo ?? x.titulo, leituras: []};
      videos.push(v);
      novos++;
    }
    v.youtube = x.id;
    if (!v.exata && x.ts) v.publicado = new Date(x.ts * 1000).toISOString();
    if (typeof x.views !== 'number') continue; // o yt-dlp não lê as views de alguns vídeos: sem leitura, nunca zero
    v.leituras ??= [];
    const ultima = v.leituras.at(-1);
    const velho = v.publicado && (new Date(agora) - new Date(v.publicado)) / DIA > LIMITES.acompanhar;
    const ultimaVelha = ultima && (new Date(ultima.em) - new Date(v.publicado)) / DIA > LIMITES.acompanhar;
    if (velho && ultimaVelha) v.leituras.pop();
    v.leituras.push({em: agora, views: x.views});
  }
  return novos;
};

/** Os vídeos sem a data exata que ainda têm marco pela frente (a da lista erra por até 29 dias). */
export const semDataExata = (videos, agora) =>
  videos.filter((v) => v.youtube && !v.exata && (!v.publicado || (new Date(agora) - new Date(v.publicado)) / DIA <= LIMITES.acompanhar + 29));

/** O placar: uma linha por vídeo no ar, do mais novo ao mais velho, e os testes por mudança. */
export const placar = (videos) => {
  const noAr = videos.filter((v) => v.leituras?.length);
  const agora = (v) => v.leituras.at(-1).views;
  return {
    linhas: [...noAr].sort((a, b) => String(b.publicado).localeCompare(String(a.publicado))).map((v) => {
      const outros = mediana(noAr.filter((x) => x !== v).map(agora));
      return {
        id: v.id, titulo: v.titulo, youtube: v.youtube, publicado: v.publicado ?? null, exata: !!v.exata, teste: v.teste,
        views: agora(v), bruta: outros ? agora(v) / outros : null, juizo: julgar(videos, v),
        marcos: Object.fromEntries(LIMITES.marcos.map((m) => [m, noMarco(v, m)])),
        duracao: v.duracao ?? null, duracaoModelo: v.duracaoModelo ?? null, studio: v.studio ?? null,
      };
    }),
    mudancas: porMudanca(videos),
    foraDoAr: videos.filter((v) => !v.leituras?.length).map((v) => v.id),
  };
};

// --- O registro no disco ---------------------------------------------------------------------------------------------

const LEIA = 'Registro de testes do canal (motor: motor/lib/resultados.mjs): o que cada vídeo mudou e as views públicas lidas depois. Entra no render e em "node motor.mjs resultados". É do canal: o apagar-sobras não mexe aqui.';

export const lerRegistro = (canalDir) => {
  const arq = path.join(canalDir, ARQUIVO);
  return fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf-8')) : {_leia: LEIA, lido: null, videos: []};
};

export const gravarRegistro = (canalDir, reg) => {
  const arq = path.join(canalDir, ARQUIVO);
  fs.writeFileSync(`${arq}.novo`, JSON.stringify({...reg, _leia: LEIA}, null, 1));
  fs.renameSync(`${arq}.novo`, arq); // duas sessões ao mesmo tempo nunca deixam o arquivo pela metade
};

/** O que a pasta do vídeo diz sobre ele (roteiro.json, pauta.json, timeline.json e o link do publicacao.md). */
export const feitoDaPasta = (dir) => {
  const ler = (...p) => {
    const arq = path.join(dir, ...p);
    return fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf-8')) : null;
  };
  const roteiro = ler('roteiro.json');
  if (!roteiro) return null;
  const pauta = ler('pauta.json') ?? {};
  const pub = path.join(dir, 'publicacao.md');
  const total = ler('gerado', 'timeline.json')?.total;
  return {
    id: path.basename(dir),
    titulo: pauta.titulo ?? roteiro.titulo ?? path.basename(dir),
    youtube: (fs.existsSync(pub) && linkProprio(fs.readFileSync(pub, 'utf-8'))) || undefined,
    modelo: pauta.modelo,
    duracao: total ? Math.round(total) : undefined,
    duracaoModelo: pauta.duracaoModelo,
    teste: erroNoTeste(pauta.teste) ? undefined : pauta.teste === false ? null : pauta.teste,
  };
};

/** Tira do registro o link do modelo gravado como se fosse o nosso (até a 0.2.30), e a data que veio com ele. O vídeo
 *  com views lidas fica como está: o link dele veio da lista do canal. Devolve as trocas; quem chama grava. */
export const acertarRegistro = (reg, canalDir) => {
  const semLeitura = reg.videos.filter((v) => !v.leituras?.length);
  const trocas = acertarLinks(semLeitura, lerPublicacao(canalDir));
  for (const t of trocas.filter((x) => x.de)) {
    const v = semLeitura.find((x) => x.id === t.id);
    delete v.publicado;
    delete v.exata;
  }
  return trocas;
};

/** Os vídeos no ar (com views lidas) que a memória da variedade não tem: nada é comparado com eles. */
export const foraDaMemoria = (videos, memoria) =>
  videos.filter((v) => v.leituras?.length && !memoria.videos.some((m) => mesmoVideo(m, {id: v.id, youtube: v.youtube, titulo: v.titulo})));

/** Grava no registro o que o vídeo fez (render e apagar-sobras chamam). Devolve a mensagem, ou null fora de um canal. */
export const registrarFeito = (dir) => {
  const canalDir = canalDoVideo(dir);
  const feito = canalDir && feitoDaPasta(dir);
  if (!feito) return null;
  const reg = lerRegistro(canalDir);
  acertarRegistro(reg, canalDir);
  const v = juntarFeito(reg.videos, feito);
  gravarRegistro(canalDir, reg);
  const t = v.teste ? `testa ${PECAS[v.teste.peca]}: ${v.teste.mudou}` : v.teste === null ? 'não testa nada' : 'sem o "teste" no pauta.json';
  return `registro de testes: ${v.id} (${t})`;
};

/** A memória da variedade diz o nome da pasta de cada vídeo que já está no ar. */
export const memoriaDoCanal = (canalDir) => lerMemoria(canalDir);
