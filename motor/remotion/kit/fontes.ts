// Carrega fontes do Google Fonts pelo nome, na hora do render (só as do canal, sem levar as 3.700 famílias do
// pacote do Remotion para o bundle). Cada peso vai num pedido próprio: um peso que a família não tem só falha calado.
import {useEffect, useState} from 'react';
import {continueRender, delayRender} from 'remotion';

const PESOS = [400, 500, 600, 700, 800, 900];
const pedidas = new Map<string, Promise<void>>();

const pedir = (nome: string): Promise<void> => {
  if (!pedidas.has(nome)) {
    const fam = encodeURIComponent(nome).replace(/%20/g, '+');
    const links = PESOS.map(
      (w) =>
        new Promise<void>((ok) => {
          const l = document.createElement('link');
          l.rel = 'stylesheet';
          l.href = `https://fonts.googleapis.com/css2?family=${fam}:wght@${w}&display=block`;
          l.onload = () => ok();
          l.onerror = () => ok();
          document.head.appendChild(l);
        }),
    );
    pedidas.set(
      nome,
      Promise.all(links)
        .then(() => Promise.all(PESOS.map((w) => document.fonts.load(`${w} 40px "${nome}"`).catch(() => []))))
        .then(() => undefined),
    );
  }
  return pedidas.get(nome)!;
};

/** Segura o render até as fontes chegarem (no máximo 25 s; sem rede, segue com a fonte padrão). */
export const useFontes = (nomes: (string | undefined)[]) => {
  const lista = [...new Set(nomes.filter((n): n is string => !!n))];
  const chave = lista.join('|');
  const [h] = useState(() => (lista.length ? delayRender(`fontes: ${chave}`, {timeoutInMilliseconds: 30000}) : null));
  useEffect(() => {
    if (h === null) return;
    const limite = new Promise<void>((ok) => setTimeout(ok, 25000));
    Promise.race([Promise.all(lista.map(pedir)), limite]).then(() => continueRender(h));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
};
