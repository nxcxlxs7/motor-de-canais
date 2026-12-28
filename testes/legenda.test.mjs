// A legenda não perde o que a voz não diz (motor/py/narrar.py, alinhar): a aspa que abre, o "%" e as aspas francesas
// soltas. Até a 0.2.33 a tela mostrava 'dolore"' sem a aspa do começo, e "30" no lugar de "30 %".
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {test} from 'node:test';
import {MOTOR, python} from '../motor/lib/caminhos.mjs';

const CODIGO = `
import json, sys
sys.path.insert(0, sys.argv[1])
sys.stdout.reconfigure(encoding="utf-8")
import narrar
saida = []
for texto, falas in json.loads(sys.stdin.buffer.read().decode("utf-8")):
    falas = falas or [w for w in texto.split() if narrar.normaliza(w)]
    saida.append([p["texto"] for p in narrar.alinhar(texto, [{"texto": w, "inicio": i, "fim": i + 1} for i, w in enumerate(falas)])])
print(json.dumps(saida))
`;
const alinhar = (...casos) => JSON.parse(execFileSync(python(), ['-X', 'utf8', '-c', CODIGO, path.join(MOTOR, 'motor', 'py')], {input: JSON.stringify(casos), encoding: 'utf-8'}));

test('a legenda mostra o texto inteiro: aspas dos dois lados, "%", "€" e "°C"', () => {
  const inteiros = [
    'Lo chiamano "il dolore", e basta.', 'Elle a dit « non merci », puis « oui ». Fin.', 'Presque 30 % des gens, 50 € par mois, 12 °C.',
    'Sie sagte: „Which“ berichtet (2024) von 5 %.', 'A «prova» custou R$ 30, ou -5 graus.', '« Vraiment ? » Oui, à 100 %.', 'Il est parti « seul. » Fin.',
  ];
  alinhar(...inteiros.map((t) => [t, null])).forEach((ps, i) => assert.equal(ps.join(' '), inteiros[i]));
});

test('o que já funcionava continua igual: trecho de várias palavras e pontuação solta fora das aspas', () => {
  const [varias, solta, colado] = alinhar(['le 21 avril 1960, 900 km', ['le', '21 avril 1960', '900 km']], ['Prudent ? Oui ! Bon', null], ['Bom dia, mundo.', null]);
  assert.deepEqual(varias, ['le', '21 avril 1960,', '900 km']);
  assert.deepEqual(solta, ['Prudent', 'Oui', 'Bon']); // o "?" solto volta no kit, com "legenda": {"pontuar": true}
  assert.deepEqual(colado, ['Bom', 'dia,', 'mundo.']);
});
