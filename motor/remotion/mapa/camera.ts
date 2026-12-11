import {clamp01, lerp, prog, saida, suave} from '../kit/anim';

// Matemática pura da câmera do mapa de satélite (sem React): usada pelo Remotion e pelos scripts do motor.

export const W = 1920;
export const H = 1080;

/** Web Mercator normalizado (0..1). */
export const merc = (lon: number, lat: number): [number, number] => {
  const s = Math.sin((lat * Math.PI) / 180);
  return [(lon + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)];
};

/** Inverso de `merc`. */
export const lonlat = (x: number, y: number): [number, number] => [x * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI];

/** cx, cy: centro da tela em Mercator 0..1; z: zoom web (o mundo inteiro mede 256·2^z pixels). */
export type Camera = {cx: number; cy: number; z: number};
export type Facilidade = 'suave' | 'linear' | 'sai' | 'entra';
export type ChaveSat = {t: number; lon: number; lat: number; z: number; e?: Facilidade};

const FACIL: Record<Facilidade, (u: number) => number> = {
  suave,
  linear: (u) => clamp01(u),
  sai: saida,
  entra: (u) => Math.pow(clamp01(u), 2.2),
};

export const camEm = (lon: number, lat: number, z: number): Camera => {
  const [cx, cy] = merc(lon, lat);
  return {cx, cy, z};
};

/**
 * Câmera por pontos-chave. No zoom, o ponto de chegada desliza na tela de forma contínua
 * até o centro (sem o "vai e volta" de interpolar centro e zoom separados).
 */
export const camSat = (t: number, chaves: ChaveSat[]): Camera => {
  const k0 = chaves[0];
  if (t <= k0.t) return camEm(k0.lon, k0.lat, k0.z);
  for (let i = 0; i < chaves.length - 1; i++) {
    const a = chaves[i];
    const b = chaves[i + 1];
    if (t >= b.t) continue;
    const u = FACIL[b.e ?? 'suave'](prog(t, a.t, b.t));
    const [ax, ay] = merc(a.lon, a.lat);
    const [bx, by] = merc(b.lon, b.lat);
    const dz = b.z - a.z;
    const z = lerp(a.z, b.z, u);
    let f = u;
    if (dz > 0.01) f = 1 - (1 - u) * Math.pow(2, -dz * u);
    else if (dz < -0.01) f = u * Math.pow(2, dz * (1 - u));
    return {cx: ax + (bx - ax) * f, cy: ay + (by - ay) * f, z};
  }
  const kn = chaves[chaves.length - 1];
  return camEm(kn.lon, kn.lat, kn.z);
};

export type Proj = (lon: number, lat: number) => [number, number];

export const projetor = (cam: Camera): Proj => {
  const s = 256 * Math.pow(2, cam.z);
  return (lon, lat) => {
    const [x, y] = merc(lon, lat);
    return [(x - cam.cx) * s + W / 2, (y - cam.cy) * s + H / 2];
  };
};

/** Pixels de tela por quilômetro na latitude `lat`. */
export const pxPorKm = (cam: Camera, lat: number) => (256 * Math.pow(2, cam.z)) / (40075.016686 * Math.cos((lat * Math.PI) / 180));

/** Distância em km (grande círculo). */
export const distKm = (a: [number, number], b: [number, number]) => {
  const r = Math.PI / 180;
  const dLat = (b[1] - a[1]) * r;
  const dLon = (b[0] - a[0]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(h)));
};
