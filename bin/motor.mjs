#!/usr/bin/env node
// Motor de canais: do roteiro.json ao vídeo pronto, na própria máquina.
//
// Uso:  node bin/motor.mjs <pasta do vídeo> [etapas...]
//   etapas: narrar [sem-teto], trilha, compilar, contato [segundos...], render [celular] [manter-partes], studio (prévia ao vivo)
//   sem etapas: narrar trilha compilar (deixa tudo pronto para a folha de quadros e o render)
//   vídeo de mapa ("tipo": "mapa" no roteiro): etapas geo (lugares e contornos) e mapas (imagens de satélite) a mais;
//     sem etapas: narrar geo compilar mapas trilha
//   "rapido": só compilar (depois de mexer nas cenas); com etapas depois, compila e segue ("rapido contato 62 75")
//   capa [<imagem> "<linha 1>" ["<linha 2>"] …]: capas do YouTube em saida/ (lê capa.json; docs/CAPA.md). Não pede roteiro.
//   entregar ["<título>"]: saida/entrega/<título na língua do canal>.mp4, um link para o final.mp4 (é o que vai para o
//     dono; motor/lib/entrega.mjs). O título vem do pauta.json. Não pede roteiro.
//   desenhos [<nome>…]: saida/desenhos-1.jpg, 2…: cada desenho das peças cena e diagrama, sozinho e ampliado, na ordem
//     das cenas, para a revisão antes do render (motor/lib/desenhos.mjs). Com nomes, só os desenhos cujo nome os contém.
// Exemplo: node bin/motor.mjs C:\projetos\meu-canal\videos\primeiro-video render
import path from 'node:path';
import {abrirVideo, MOTOR, python, rodar} from '../motor/lib/caminhos.mjs';
import {compilar} from '../motor/lib/compilar.mjs';
import {compilarMapa, ehMapa} from '../motor/lib/mapa.mjs';

const [alvo, ...resto] = process.argv.slice(2);
if (!alvo) {
  console.error('Uso: node bin/motor.mjs <pasta do vídeo> [narrar trilha compilar contato render | rapido | capa]');
  process.exit(1);
}
// A capa sai sozinha e antes de abrir o vídeo: não precisa de roteiro.json (o apagar-sobras apaga o roteiro e a capa fica)
if (resto[0] === 'capa') {
  try {
    rodar(python(), ['-I', path.join(MOTOR, 'motor', 'py', 'capa.py'), path.resolve(alvo), ...resto.slice(1)]);
    process.exit(0);
  } catch (e) {
    process.exit(e.status ?? 1);
  }
}
// A entrega também: o roteiro pode já ter saído no apagar-sobras
if (resto[0] === 'entregar') {
  const {entregar} = await import('../motor/lib/entrega.mjs');
  try {
    const arq = entregar(path.resolve(alvo), resto[1]);
    console.log(`para o dono: ${arq}\n(um link para o saida/final.mp4, sem ocupar disco a mais; o nome é o título na língua do canal)`);
    process.exit(0);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
const video = abrirVideo(alvo);
const OPCOES = ['celular', 'manter-partes', 'sem-teto']; // render: celular.mp4 também; não apagar gerado/partes. narrar: sem o teto do modo automático
if (resto.includes('sem-teto')) process.env.MOTOR_SEM_TETO = '1'; // o narrar.py lê (canal.json › autonomia.tetoCaracteres)
const mapa = ehMapa(video);
const padrao = mapa ? ['narrar', 'geo', 'compilar', 'mapas', 'trilha'] : ['narrar', 'trilha', 'compilar'];
const etapas = resto.length === 0 ? padrao : resto[0] === 'rapido' ? ['compilar', ...resto.slice(1).filter((e) => Number.isNaN(Number(e)) && !OPCOES.includes(e) && e !== 'compilar')] : resto.filter((e) => Number.isNaN(Number(e)) && !OPCOES.includes(e));
const segundos = resto.map(Number).filter((n) => !Number.isNaN(n));
const py = (script, ...args) => rodar(python(), ['-I', path.join(MOTOR, 'motor', 'py', script), ...args]);

const inicio = Date.now();
console.log(`vídeo: ${video.id}${mapa ? ' (mapa)' : ''}${video.canalDir ? ` (canal ${video.canal.nome ?? path.basename(video.canalDir)})` : ' (sem canal.json)'}`);
// um programa que falha já mostrou o motivo: aqui só diz qual etapa parou, sem a pilha do Node
process.on('uncaughtException', (e) => {
  console.error(e.status !== undefined ? `\na etapa parou (código ${e.status}): veja a mensagem acima.` : `\nerro: ${e.message}`);
  process.exit(1);
});
// a folha dos desenhos: os nomes que vêm depois são filtros, não etapas
if (resto[0] === 'desenhos') {
  const {folhaDesenhos} = await import('../motor/lib/desenhos.mjs');
  await folhaDesenhos(video, {so: resto.slice(1)});
  console.log(`\npronto em ${Math.round((Date.now() - inicio) / 1000)} s`);
  process.exit(0);
}
for (const etapa of etapas) {
  console.log(`\n== ${etapa}`);
  if (etapa === 'narrar') py('narrar.py', video.dir);
  else if (etapa === 'trilha') py('trilha.py', video.dir);
  else if (etapa === 'geo' && mapa) py('mapa_geo.py', video.dir);
  else if (etapa === 'mapas' && mapa) py('mapa_imagens.py', video.dir);
  else if (etapa === 'compilar' && mapa) {
    const {compilado, avisos} = await compilarMapa(video);
    const min = Math.floor(compilado.total / 60);
    console.log(`compilado: ${min}:${String(Math.round(compilado.total % 60)).padStart(2, '0')}, ${compilado.camera.length} pontos de câmera, ${compilado.fx.length} efeitos, ${compilado.sons.length} sons`);
    if (avisos.length) {
      console.log(`\n${avisos.length} aviso(s):`);
      for (const a of avisos) console.log(`  - ${a}`);
    } else console.log('nenhum aviso');
  } else if (etapa === 'compilar') {
    const {compilado, avisos, erros, resumoCta, resumoEstilo, resumoAnimacao} = compilar(video);
    const min = Math.floor(compilado.total / 60);
    console.log(`compilado: ${min}:${String(Math.round(compilado.total % 60)).padStart(2, '0')}, ${compilado.fundo.length} planos de fundo, ${compilado.fx.length} peças, ${compilado.sons.length} sons`);
    if (resumoCta) console.log(`cta do canal: ${resumoCta}`);
    if (resumoEstilo) console.log(`estilo: ${resumoEstilo}`);
    if (resumoAnimacao) console.log(`animação: ${resumoAnimacao}`);
    if (avisos.length) {
      console.log(`\n${avisos.length} aviso(s):`);
      for (const a of avisos) console.log(`  - ${a}`);
    } else console.log('nenhum aviso');
    if (erros.length) {
      console.error(`\n${erros.length} erro(s): conserte o roteiro antes de renderizar.`);
      process.exit(1);
    }
  } else if (etapa === 'contato') {
    const {contato} = await import('../motor/lib/render.mjs');
    await contato(video, segundos);
  } else if (etapa === 'render') {
    const {renderizar} = await import('../motor/lib/render.mjs');
    await renderizar(video, {celular: resto.includes('celular'), manterPartes: resto.includes('manter-partes')});
  } else if (etapa === 'studio') {
    const {studio} = await import('../motor/lib/render.mjs');
    studio(video);
  } else {
    console.error(`etapa desconhecida: ${etapa}`);
    process.exit(1);
  }
}
console.log(`\npronto em ${Math.round((Date.now() - inicio) / 1000)} s`);
