// A conferência da checagem de fatos, sem modelo (08/12/2026). O bin/fatos.mjs lê e grava os arquivos; aqui fica a
// regra, para os testes chamarem direto. O formato do checagem.json está no topo do bin/fatos.mjs.
import crypto from 'node:crypto';

/** Texto comparável: minúsculo, aspas e travessões simples, sem hifenização de fim de linha, espaços únicos. */
export const normal = (t) =>
  String(t ?? '')
    .normalize('NFKC')
    .replace(/­/g, '')
    .replace(/([\p{L}\p{N}])-[ \t]*\r?\n\s*([\p{L}\p{N}])/gu, '$1$2')
    .replace(/[‘’‚‛′´`]/g, "'")
    .replace(/[“”„‟″«»]/g, '"')
    .replace(/[‐-―−]/g, '-')
    .replace(/…/g, '...')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

/**
 * Os números de um texto, só os dígitos: "10.994", "10,994" e "10 994" viram "10994"; "2,5" e "2.5" viram "25".
 * O separador de milhar só vale com 1 a 3 dígitos antes e grupos de 3 depois ("1960 300" são dois números).
 */
export const numeros = (t) =>
  [...String(t ?? '').matchAll(/(?<!\d)\d{1,3}(?:[.,   ]\d{3})+(?![\d])(?:[.,]\d+)?|\d+(?:[.,]\d+)?/g)].map((m) => m[0].replace(/\D/g, ''));

export const semMarcadores = (t) => String(t ?? '').replace(/\{[^}]*\}/g, '');
export const impressao = (t) => crypto.createHash('sha1').update(normal(t)).digest('hex').slice(0, 12);

/** O que o agente lê: [{id, hash, texto, numeros}] dos blocos (beats) do roteiro. */
export const blocosDoRoteiro = (roteiro) =>
  (roteiro.beats ?? []).map((b) => {
    const texto = semMarcadores(b.texto).replace(/\s+/g, ' ').trim();
    return {id: b.id, hash: impressao(texto), texto, numeros: numeros(texto)};
  });

/** O trecho está na cópia (já normalizada)? Partes separadas por […] ou [...] têm de estar todas, na ordem. */
export const trechoNaCopia = (trecho, copiaNormal) => {
  const partes = String(trecho ?? '')
    .split(/\s*\[(?:…|\.\.\.)\]\s*/)
    .map(normal)
    .filter(Boolean);
  if (!partes.length) return {ok: false, parte: ''};
  let desde = 0;
  for (const p of partes) {
    const i = copiaNormal.indexOf(p, desde);
    if (i < 0) return {ok: false, parte: p};
    desde = i + p.length;
  }
  return {ok: true};
};

export const VEREDITOS = ['confirmada', 'ajustar', 'sem_fonte', 'opiniao'];
export const NAO_MEDIDO = ['número escrito por extenso', 'afirmação sem número que a checagem não listou', 'se o trecho diz o mesmo que a afirmação (trabalho do agente)'];

/**
 * Confere o checagem.json contra os blocos atuais e as cópias das fontes.
 * `copia(n)` devolve o texto JÁ normalizado da cópia da fonte n, ou null se ela não tem cópia.
 */
export const conferir = ({blocos, checagem, copia}) => {
  const porId = new Map((checagem.blocos ?? []).map((b) => [b.id, b]));
  const pend = [];
  const avisos = [];
  const conta = {afirmacoes: 0, confirmada: 0, ajustar: 0, sem_fonte: 0, opiniao: 0};
  const fontes = new Set();
  // "de": quem resolve. roteiro = a sessão troca a frase; checagem = o agente conserta o checagem.json
  const DO_ROTEIRO = new Set(['ajustar', 'sem fonte']);
  const p = (bloco, tipo, msg) => pend.push({bloco, tipo, de: DO_ROTEIRO.has(tipo) ? 'roteiro' : 'checagem', msg});

  for (const b of blocos) {
    const c = porId.get(b.id);
    if (!c) {
      p(b.id, 'sem checagem', 'o bloco não está no checagem.json');
      continue;
    }
    if (c.hash !== b.hash) {
      p(b.id, 'mudou', 'o texto do bloco mudou depois da checagem: checar de novo só este bloco');
      continue;
    }
    const afs = c.afirmacoes ?? [];
    if (!afs.length && !c.semFatos) p(b.id, 'vazio', 'nenhuma afirmação e nenhum "semFatos" dizendo por quê');
    const textoBloco = normal(b.texto);
    const cobertos = new Set();
    for (const [i, a] of afs.entries()) {
      const t = String(a.texto ?? '');
      const rot = `afirmação ${i + 1} ("${t.slice(0, 60)}${t.length > 60 ? '…' : ''}")`;
      conta.afirmacoes++;
      if (!t.trim() || !textoBloco.includes(normal(t))) {
        p(b.id, 'fora do bloco', `${rot}: não é um pedaço literal do bloco (copie a frase do roteiro)`);
        continue;
      }
      for (const n of numeros(t)) cobertos.add(n);
      if (!VEREDITOS.includes(a.veredito)) {
        p(b.id, 'veredito', `${rot}: veredito "${a.veredito}" não existe (${VEREDITOS.join(', ')})`);
        continue;
      }
      conta[a.veredito]++;
      if (a.veredito === 'ajustar') p(b.id, 'ajustar', `${rot}: a fonte diz outra coisa. ${a.sugestao ? `Sugestão: ${a.sugestao}` : '(sem sugestão)'}${a.nota ? ` · ${a.nota}` : ''}`);
      if (a.veredito === 'sem_fonte') p(b.id, 'sem fonte', `${rot}: nenhuma cópia sustenta. ${a.sugestao ? `Sugestão: ${a.sugestao}` : 'Corte ou suavize.'}`);
      if (a.veredito === 'opiniao' && numeros(t).length) p(b.id, 'opinião com número', `${rot}: tem número, então é fato e precisa de fonte`);
      // confirmada e ajustar citam o que a cópia diz: o trecho é conferido nas duas
      if (a.veredito !== 'confirmada' && a.veredito !== 'ajustar') continue;
      const cp = copia(a.fonte);
      if (cp === null || cp === undefined) {
        p(b.id, 'fonte', `${rot}: a fonte ${a.fonte} não tem cópia em fatos/fontes/ (rode "fontes" ou cite outra)`);
        continue;
      }
      fontes.add(Number(a.fonte));
      if (normal(a.trecho).replace(/\[(…|\.\.\.)\]/g, '').length < 20) {
        p(b.id, 'trecho', `${rot}: trecho curto demais para conferir (mínimo 20 caracteres)`);
        continue;
      }
      const achou = trechoNaCopia(a.trecho, cp);
      if (!achou.ok) {
        p(b.id, 'trecho', `${rot}: o trecho não está na cópia ${String(a.fonte).padStart(2, '0')}.txt ("${achou.parte.slice(0, 70)}…"): copie da cópia, letra por letra`);
        continue;
      }
      if (a.veredito === 'ajustar') continue; // o número do roteiro é justamente o que a cópia não diz
      const doTrecho = new Set(numeros(a.trecho));
      const faltam = numeros(t).filter((n) => !doTrecho.has(n));
      if (faltam.length && !a.calculo) p(b.id, 'número', `${rot}: o número ${faltam.join(', ')} não está no trecho; cite o trecho que tem o número ou ponha a conta em "calculo"`);
    }
    const soltos = [...new Set(b.numeros)].filter((n) => !cobertos.has(n));
    if (soltos.length) p(b.id, 'número sem checagem', `o bloco tem ${soltos.join(', ')} fora de qualquer afirmação checada`);
  }
  for (const id of porId.keys()) if (!blocos.some((b) => b.id === id)) avisos.push(`o checagem.json tem o bloco "${id}", que não existe mais no roteiro (ignorado)`);

  return {
    ok: pend.length === 0,
    pendencias: pend.length,
    blocos: blocos.length,
    afirmacoes: conta.afirmacoes,
    vereditos: {confirmada: conta.confirmada, ajustar: conta.ajustar, sem_fonte: conta.sem_fonte, opiniao: conta.opiniao},
    fontesUsadas: [...fontes].sort((a, b) => a - b),
    lista: pend,
    avisos,
    naoMedido: NAO_MEDIDO,
  };
};
