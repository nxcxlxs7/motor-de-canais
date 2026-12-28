// O que um canal recebe do motor, num lugar só (08/12/2026; ideia de outro motor de vídeos: se a criação e a atualização tivessem
// cada uma a sua lista, o canal atualizado ficaria diferente do canal novo sem ninguém perceber).
//
// Dois tipos de arquivo:
//   - do motor (skills, agentes, atalho motor.mjs): o canal usa como vem. O atualizar troca pela versão nova, MAS só
//     se o canal não mexeu nele (o arquivo é igual a alguma versão antiga do molde, pelo histórico do git);
//   - do dono (CLAUDE.md, .gitignore, pautas/fila.md, referencias/receita.md, a config do garimpo): o canal escreve neles. O atualizar nunca
//     sobrescreve; só cria se faltar e, no CLAUDE.md, lista o que o molde novo tem e o canal não.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {MOTOR} from './caminhos.mjs';

export const MOLDE = path.join(MOTOR, 'molde');

/** Arquivos que são do dono do canal: o atualizar nunca sobrescreve. */
const DO_DONO = new Set(['CLAUDE.md', '.gitignore', 'pautas/fila.md', 'pautas/garimpo/config.json', 'referencias/receita.md']);
const TEXTO = (nome) => /\.(md|mjs|json|txt)$/.test(nome) || nome === 'gitignore';

const lingua = (idioma) => {
  const linguas = JSON.parse(fs.readFileSync(path.join(MOTOR, 'motor', 'garimpo', 'linguas.json'), 'utf-8')).ordem;
  return linguas.find((l) => l.local.toLowerCase() === String(idioma).toLowerCase() || l.codigo === String(idioma).slice(0, 2).toLowerCase());
};

/** Troca os {{campos}} do molde pelos dados do canal. `data` é a da criação (AAAA-MM-DD). */
export const preencher = (txt, canal, data = new Date().toLocaleDateString('sv-SE')) => {
  const l = lingua(canal.idioma);
  const refs = canal.referencias ?? [];
  const h = canal.horario ?? {};
  return txt
    .replaceAll('{{nome}}', canal.nome)
    .replaceAll('{{idioma}}', `${l?.nome ?? canal.idioma} (${canal.idioma})`)
    .replaceAll('{{pais}}', canal.pais ?? '?')
    .replaceAll('{{nicho}}', canal.nicho ?? 'a definir')
    .replaceAll('{{referencias}}', refs.length ? refs.join(', ') : 'a definir')
    .replaceAll('{{horario}}', h.hora ? `${h.hora} (${h.fuso ?? 'fuso a definir'})` : 'a definir')
    .replaceAll('{{motor}}', MOTOR)
    .replaceAll('{{data}}', data);
};

/** A lista: [{origem (absoluto, no motor), destino (relativo ao canal, com "/"), doDono, texto, gitMolde}]. */
export const arquivosDoMolde = () => {
  const lista = [];
  const andar = (dir, rel) => {
    for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
      const o = path.join(dir, e.name);
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) andar(o, r);
      else {
        const destino = r === 'gitignore' ? '.gitignore' : r;
        lista.push({origem: o, destino, doDono: DO_DONO.has(destino), texto: TEXTO(e.name), gitMolde: `molde/${r}`});
      }
    }
  };
  andar(MOLDE, '');
  lista.push({origem: path.join(MOTOR, 'motor', 'garimpo', 'config.json'), destino: 'pautas/garimpo/config.json', doDono: true, texto: false, gitMolde: 'motor/garimpo/config.json'});
  return lista;
};

/** O conteúdo que o canal recebe deste arquivo (texto já preenchido). */
export const conteudo = (a, canal, data) => (a.texto ? Buffer.from(preencher(fs.readFileSync(a.origem, 'utf-8'), canal, data)) : fs.readFileSync(a.origem));

/** Copia o molde inteiro para um canal novo (pasta vazia). */
export const copiarMolde = (pasta, canal) => {
  for (const a of arquivosDoMolde()) {
    const d = path.join(pasta, ...a.destino.split('/'));
    fs.mkdirSync(path.dirname(d), {recursive: true});
    fs.writeFileSync(d, conteudo(a, canal));
  }
};

/** Texto comparável: sem \r e sem espaço no fim (o git do Windows troca as quebras de linha). */
export const normal = (b) => b.toString('utf-8').replace(/\r\n/g, '\n').trimEnd();

/** As versões antigas de um arquivo do molde, pelo histórico do git do motor (vazio se o motor não veio pelo git). */
export const versoesAntigas = (gitMolde) => {
  const log = spawnSync('git', ['-C', MOTOR, 'log', '--format=%H', '--', gitMolde], {encoding: 'utf-8'});
  if (log.status !== 0) return [];
  return log.stdout
    .split(/\s+/)
    .filter(Boolean)
    .map((sha) => spawnSync('git', ['-C', MOTOR, 'show', `${sha}:${gitMolde}`], {encoding: 'buffer', maxBuffer: 64 * 1024 * 1024}))
    .filter((r) => r.status === 0)
    .map((r) => r.stdout);
};

/**
 * O que o CLAUDE.md do molde tem e o do canal não: seções (##), regras (- **Rótulo**) e linhas de comando.
 * Compara pelo rótulo e pelo comando, não pela linha inteira: a regra que o canal reescreveu do jeito dele e o
 * comando com outra explicação não aparecem.
 */
export const faltasNoClaude = (molde, doCanal) => {
  const rotulo = (l) => /^- \*\*([^*:(]+)/.exec(l)?.[1].trim().toLowerCase();
  const canal = doCanal.split('\n');
  const secoes = new Set(canal.filter((l) => l.startsWith('## ')).map((l) => l.trim().toLowerCase()));
  const regras = new Set(canal.map(rotulo).filter(Boolean));
  // linha de comando: compara só o comando (até os dois espaços antes da explicação), não a explicação
  const comando = (l) => l.trim().split(/\s{2,}/)[0];
  const linhas = new Set(canal.map(comando));
  const faltas = [];
  for (const l of molde.split('\n')) {
    if (l.startsWith('## ') && !secoes.has(l.trim().toLowerCase())) faltas.push(`seção ${l.trim()}`);
    else if (rotulo(l) && !regras.has(rotulo(l))) faltas.push(`regra ${l.trim().slice(0, 140)}${l.trim().length > 140 ? '…' : ''}`);
    else if (/^node motor\.mjs /.test(l.trim()) && !linhas.has(comando(l))) faltas.push(`comando ${l.trim()}`);
  }
  return faltas;
};
