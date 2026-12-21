// A caixa de longitude e latitude de uma base de mapa (bin/mapa.mjs) diante da tela de 16:9.
//
// A peça `mapa` do kit cobre a tela de 1920×1080 com a base: numa caixa mais alta que 16:9, o alto e o baixo
// ficam fora da tela; numa mais larga, as pontas dos lados. Num vídeo, o mapa do Atlântico perdeu as Bahamas assim,
// até a caixa ser refeita perto de 16:9 (aprendizado de 16/12/2026).

export const TELA = 9 / 16; // altura ÷ largura da tela
const FOLGA = 0.05; // até 5% de diferença, o corte não se nota

const arred = (n) => Math.round(n * 100) / 100;

/**
 * Compara a caixa [lonMin, latMin, lonMax, latMax] com a tela (na projeção equirretangular, a proporção da base é
 * a das próprias faixas de latitude e longitude). Devolve `prop` (altura ÷ largura), `corta` ('alto e baixo',
 * 'lados' ou null) e `nova`: a menor caixa de 16:9 com o mesmo centro que contém a original (a latitude não passa
 * de ±90; a caixa desliza para dentro).
 */
export function caixaNaTela([lon0, lat0, lon1, lat1]) {
  const prop = (lat1 - lat0) / (lon1 - lon0);
  const corta = Math.abs(prop / TELA - 1) <= FOLGA ? null : prop > TELA ? 'alto e baixo' : 'lados';
  let nova;
  if (prop > TELA) {
    const meia = (lat1 - lat0) / TELA / 2;
    const c = (lon0 + lon1) / 2;
    nova = [c - meia, lat0, c + meia, lat1];
  } else {
    const meia = ((lon1 - lon0) * TELA) / 2;
    const c = Math.min(90 - meia, Math.max(-90 + meia, (lat0 + lat1) / 2));
    nova = [lon0, Math.max(-90, c - meia), lon1, Math.min(90, c + meia)];
  }
  return {prop, corta, nova: nova.map(arred)};
}
