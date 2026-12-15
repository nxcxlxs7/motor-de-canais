// O arquivo do vídeo que vai para o dono leva o título na língua do canal (regra do dono, 15/12/2026: "se é em
// italiano salva em italiano"; nasceu num canal em alemão em 08/12/2026). Um canal em italiano mandava
// "<pasta>-final.mp4" e "<pasta>-completo.mp4", com palavra em português no nome.
//
// No disco o render continua saida/final.mp4: o apagar-sobras, o estado e o limpar procuram esse nome. O entregar faz,
// ao lado dele, saida/entrega/<título>.mp4, um link (hardlink) para o mesmo arquivo: não ocupa disco a mais. É esse que
// vai para o PC de casa e para o YouTube. Feito de novo a cada entregar, então um render novo nunca sai com o link velho.
import fs from 'node:fs';
import path from 'node:path';

const PROIBIDOS = /[<>:"/\\|?*\u0000-\u001f]/g; // o que o Windows não aceita num nome de arquivo
const MAXIMO = 120;

/** O título como nome de arquivo: sem os caracteres que o Windows recusa, até 120 letras, sem cortar palavra. */
export const nomeDeEntrega = (titulo) => {
  let nome = String(titulo ?? '').replace(PROIBIDOS, ' ').replace(/\s+/g, ' ').trim();
  if (nome.length > MAXIMO) {
    const espaco = nome.slice(0, MAXIMO + 1).lastIndexOf(' ');
    nome = nome.slice(0, espaco > MAXIMO / 2 ? espaco : MAXIMO);
  }
  nome = nome.replace(/[\s.,;—–-]+$/, ''); // o Windows não aceita nome que termina em ponto ou espaço
  if (!nome) throw new Error('o título está vazio');
  return `${nome}.mp4`;
};

/** O título do vídeo na língua do canal: pauta.json › titulo (a skill produzir grava no passo 1). */
export const tituloDoVideo = (dir) => {
  const arq = path.join(dir, 'pauta.json');
  if (!fs.existsSync(arq)) return null;
  const titulo = JSON.parse(fs.readFileSync(arq, 'utf-8')).titulo;
  return typeof titulo === 'string' && titulo.trim() ? titulo : null;
};

/** Faz saida/entrega/<título>.mp4 apontando para saida/final.mp4 e devolve o caminho. */
export const entregar = (dir, titulo) => {
  const final = path.join(dir, 'saida', 'final.mp4');
  if (!fs.existsSync(final)) throw new Error(`Falta ${final}: o render vem antes da entrega.`);
  const t = titulo ?? tituloDoVideo(dir);
  if (!t) throw new Error(`Qual é o título? Ponha "titulo" (na língua do canal) no pauta.json do vídeo, ou: entregar "<título>"`);
  const pasta = path.join(dir, 'saida', 'entrega');
  fs.mkdirSync(pasta, {recursive: true});
  // só os vídeos da entrega anterior (o título pode ter mudado): é aqui que se manda, e um nome por vez evita engano
  for (const n of fs.readdirSync(pasta)) if (/\.mp4$/i.test(n)) fs.rmSync(path.join(pasta, n), {force: true});
  const arq = path.join(pasta, nomeDeEntrega(t));
  fs.linkSync(final, arq);
  return arq;
};
