#!/usr/bin/env node
// Atalho do motor de canais para este canal. O motor fica em canal.json › motor.caminho;
// se essa pasta não existir neste computador, vale a motor-de-canais ao lado da pasta do canal.
//
//   node motor.mjs <vídeo> [etapas]            o vídeo em videos/<vídeo>: narrar, trilha, compilar, contato, render, studio
//   node motor.mjs marca [logo banner prancha] logo, banner e prancha em marca/ (a partir de canal.json)
//   node motor.mjs cara [sugerir | versoes | ouvir <pasta> [música…]]  a música, a edição e a marca deste canal perto das dos outros canais da máquina
//   node motor.mjs garimpo rodar               garimpo da semana com a config deste canal (pautas/garimpo)
//   node motor.mjs garimpo novos ["<busca>"...] canais gringos novos com estouros, com as buscas deste canal
//   node motor.mjs garimpo paises <hit> [--linguas fr]  países do hit com o agente paises (em pautas/garimpo/paises/<id>/)
//   node motor.mjs garimpo vigia [--tirar @canal]       relê os canais de um estouro só que o garimpo vigia (pautas/garimpo/vigia.json)
//   node motor.mjs garimpo <checar|idiomas|canal|capas|legenda|comentarios|mecanismos> ...
//   node motor.mjs midia <folha|baixar> <vídeo> ...
//   node motor.mjs vozes <listar|amostra> ...
//   node motor.mjs <vídeo> desenhos [<nome>…]  cada desenho das animações (cena, diagrama) sozinho e ampliado: saida/desenhos-*.jpg
//   node motor.mjs <vídeo> capa [<imagem> "LINHA 1" ["LINHA 2"]]  capas em saida/ (capa.json do vídeo; docs/CAPA.md do motor)
//   node motor.mjs <vídeo> modelo [<link>]     o vídeo modelado: modelo.txt e modelo-dados.json (duração, trechos mais repetidos)
//   node motor.mjs <vídeo> estrutura           o mapa do modelo (estrutura.json) ao lado do nosso roteiro: o que falta, o que saiu do lugar
//   node motor.mjs <vídeo> fontes [--url <URL>] [--texto <URL> <arquivo.txt>] [--artigo <URL> <DOI>]  cópias das fontes da pesquisa.md (fatos/fontes/)
//   node motor.mjs <vídeo> print [<nome> <link> "<trecho>" [--pdf <arquivo>]]  print da fonte com marca-texto (docs/PRINT.md do motor); sem nome, lista
//   node motor.mjs print fonte <link>          o site pode aparecer em print? (governo, ciência, jornalismo sério)
//   node motor.mjs <vídeo> fatos               confere a checagem de fatos (fatos/checagem.json) contra o roteiro e as cópias
//   node motor.mjs <vídeo> conferir            as regras do canal que dá para medir, antes da voz (libera o modo automático)
//   node motor.mjs <vídeo> variedade           o roteiro contra a memória do canal: frase fixa, CTA, abertura, fecho, mídia repetida
//   node motor.mjs variedade [semear]          o placar do canal (o que se repete); semear: o que já está no ar entra na memória
//   node motor.mjs variedade auditar @canal    o placar de outro canal, pelas legendas
//   node motor.mjs resultados [--sem-rede]     as views de cada vídeo contra os outros na mesma idade, e o que cada um testou
//   node motor.mjs resultados anotar <vídeo> <assunto|roteiro|duracao|titulo|capa> "<o que mudou>"   o teste de um vídeo já publicado
//   node motor.mjs resultados studio <vídeo> [--cliques 5,8] [--minutos 6:20] [--curva "0:30=69 1:00=59 metade=40"] [--views n] [--inscritos n] [--likes n] [--comentarios n]   o que só o YouTube Studio mostra
//   node motor.mjs receita                     a receita de retenção e CTA do canal (referencias/receita.md): em que pé está e os números do Studio
//   node motor.mjs receita ler <arquivo ou pasta>… [--saida <arquivo.md>]   em que minuto cada concorrente pede inscrição, like e comentário
//   node motor.mjs <vídeo> entregar ["<título>"]  o arquivo que vai para o dono, com o título na língua do canal (saida/entrega/)
//   node motor.mjs <vídeo> apagar-sobras [publicado] [--apagar]  só o final e a thumb ficam (depois do render; publicado: depois de publicar)
//   node motor.mjs limpar [--apagar]           o que ocupa disco por causa do motor (só mostra; --apagar apaga o seguro)
//   node motor.mjs estado [--json]             em que etapa está cada vídeo e o que espera o dono (lido do disco)
//   node motor.mjs atualizar [--aplicar]       o que o molde novo do motor muda neste canal (só mostra; --aplicar grava)
//   node motor.mjs consumo [--dias 7]          tokens do Claude Code gastos nesta pasta, por dia e por modelo
//   node motor.mjs agendar [--dia SEG] [--hora 07:30] [--instalar | --remover]   garimpo da semana sozinho (Agendador do Windows)
//   node motor.mjs agendar --leitura [--hora 08:00] [--instalar | --remover]     a leitura diária das views (resultados)
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const AQUI = import.meta.dirname;
const canal = JSON.parse(fs.readFileSync(path.join(AQUI, 'canal.json'), 'utf-8'));
// O canal.json vai junto quando o canal é usado em dois computadores, e o caminho salvo só existe num deles (23/12/2026).
const AO_LADO = path.join(path.dirname(AQUI), 'motor-de-canais');
const MOTOR = [canal.motor?.caminho, AO_LADO].find((p) => p && fs.existsSync(path.join(p, 'bin', 'motor.mjs')));
if (!MOTOR) {
  console.error(`Não achei o motor em "${canal.motor?.caminho}" nem em "${AO_LADO}". Baixe o motor ao lado da pasta do canal ou ponha o caminho certo em canal.json › motor.caminho (a pasta onde está bin/motor.mjs).`);
  process.exit(1);
}
const py = process.platform === 'win32' ? path.join(MOTOR, '.venv', 'Scripts', 'python.exe') : path.join(MOTOR, '.venv', 'bin', 'python');
const rodar = (cmd, args, cwd = AQUI) => process.exit(spawnSync(cmd, args, {stdio: 'inherit', cwd}).status ?? 1);
// O Remotion baixa o Chrome do render na pasta de onde ele roda (283 MB por canal, 27/11/2026). As etapas em Node
// rodam da pasta do motor, que já tem o Chrome em node_modules/.remotion; os caminhos que vão para elas são absolutos.
const rodarNoMotor = (args) => rodar(process.execPath, args, MOTOR);
const video = (nome) => path.join(AQUI, 'videos', nome);

const [primeiro, ...resto] = process.argv.slice(2);
if (!primeiro) {
  // a ajuda é o comentário do topo deste arquivo, inteiro
  const ajuda = [];
  for (const l of fs.readFileSync(new URL(import.meta.url), 'utf-8').split(/\r?\n/).slice(1)) {
    if (!l.startsWith('//')) break;
    ajuda.push(l.replace(/^\/\/ ?/, ''));
  }
  console.error(ajuda.join('\n'));
  process.exit(1);
}
if (primeiro === 'marca') rodarNoMotor([path.join(MOTOR, 'bin', 'marca.mjs'), AQUI, ...resto.map((r) => (/^(logo|banner|prancha|etiqueta|telafinal|cta|contraste)$/.test(r) ? r : path.resolve(AQUI, r)))]);
else if (primeiro === 'cara') rodarNoMotor([path.join(MOTOR, 'bin', 'cara.mjs'), ...(resto[0] === 'ouvir' && resto[1] ? ['ouvir', path.resolve(AQUI, resto[1]), ...resto.slice(2)] : resto.length ? resto : [AQUI])]);
else if (primeiro === 'garimpo') {
  const [cmd, ...r] = resto;
  rodar(py, ['-I', path.join(MOTOR, 'motor', 'py', 'garimpo.py'), cmd, ...r, ...(['rodar', 'novos', 'paises', 'vigia'].includes(cmd) ? ['--pasta', path.join(AQUI, 'pautas', 'garimpo')] : [])]);
} else if (primeiro === 'midia') {
  const [cmd, nome, ...r] = resto;
  rodar(py, ['-I', path.join(MOTOR, 'motor', 'py', 'midia.py'), cmd, video(nome), ...r]);
} else if (primeiro === 'estado') rodarNoMotor([path.join(MOTOR, 'bin', 'estado.mjs'), AQUI, ...resto]);
else if (primeiro === 'resultados') rodarNoMotor([path.join(MOTOR, 'bin', 'resultados.mjs'), AQUI, ...resto]);
else if (primeiro === 'receita') rodarNoMotor([path.join(MOTOR, 'bin', 'receita.mjs'), ...(resto[0] === 'ler' ? resto.map((r, i) => (i && !r.startsWith('--') ? path.resolve(AQUI, r) : r)) : [AQUI, ...resto])]);
else if (primeiro === 'agendar') rodarNoMotor([path.join(MOTOR, 'bin', 'agendar.mjs'), AQUI, ...resto]);
else if (primeiro === 'consumo') rodarNoMotor([path.join(MOTOR, 'bin', 'consumo.mjs'), '--pasta', AQUI, ...resto]);
else if (primeiro === 'atualizar') rodarNoMotor([path.join(MOTOR, 'bin', 'atualizar.mjs'), AQUI, ...resto]);
else if (primeiro === 'limpar') rodarNoMotor([path.join(MOTOR, 'bin', 'limpar.mjs'), AQUI, ...resto]);
else if (primeiro === 'vozes') rodar(py, ['-I', path.join(MOTOR, 'motor', 'py', 'vozes.py'), ...resto]);
else if (resto[0] === 'fontes') rodar(py, ['-I', path.join(MOTOR, 'motor', 'py', 'fontes.py'), video(primeiro), ...resto.slice(1)]);
else if (primeiro === 'variedade') rodarNoMotor([path.join(MOTOR, 'bin', 'variedade.mjs'), ...(resto[0] === 'auditar' ? resto : [AQUI, ...resto])]);
else if (resto[0] === 'variedade') rodarNoMotor([path.join(MOTOR, 'bin', 'variedade.mjs'), video(primeiro), ...resto.slice(1)]);
else if (resto[0] === 'print') rodarNoMotor([path.join(MOTOR, 'bin', 'print.mjs'), video(primeiro), ...resto.slice(1).map((r, i, a) => (a[i - 1] === '--pdf' ? path.resolve(AQUI, r) : r))]);
else if (primeiro === 'print') rodarNoMotor([path.join(MOTOR, 'bin', 'print.mjs'), ...resto, AQUI]);
else if (resto[0] === 'estrutura') rodarNoMotor([path.join(MOTOR, 'bin', 'estrutura.mjs'), video(primeiro), ...resto.slice(1)]);
else if (resto[0] === 'modelo') {
  // sem o link, o do pauta.json do vídeo
  const pauta = path.join(video(primeiro), 'pauta.json');
  const link = resto[1] ?? (fs.existsSync(pauta) ? JSON.parse(fs.readFileSync(pauta, 'utf-8')).modelo : null);
  if (!link) {
    console.error(`Qual é o modelo? node motor.mjs ${primeiro} modelo <link> (ou ponha "modelo" no pauta.json do vídeo)`);
    process.exit(1);
  }
  rodar(py, ['-I', path.join(MOTOR, 'motor', 'py', 'garimpo.py'), 'modelo', link, '--pasta', video(primeiro)]);
} else if (resto[0] === 'conferir') rodarNoMotor([path.join(MOTOR, 'bin', 'conferir.mjs'), video(primeiro), ...resto.slice(1)]);
else if (resto[0] === 'fatos') rodarNoMotor([path.join(MOTOR, 'bin', 'fatos.mjs'), video(primeiro), ...resto.slice(1)]);
else if (resto[0] === 'apagar-sobras' || resto[0] === 'fechar') rodarNoMotor([path.join(MOTOR, 'bin', 'apagar-sobras.mjs'), video(primeiro), ...resto.slice(1)]); // "fechar": o nome até 09/12/2026
else rodarNoMotor([path.join(MOTOR, 'bin', 'motor.mjs'), video(primeiro), ...resto]);
