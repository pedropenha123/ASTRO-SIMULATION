/* ===== Detecta o formato do arquivo 3D e chama o leitor certo. ===== */
import { lerGLB } from './glb.js';
import { lerOBJ } from './obj.js';
import { lerPLY } from './ply.js';
import { lerSTL } from './stl.js';

export const FORMATOS_3D = ['stl', 'obj', 'ply', 'glb'];
const LIMITE_TRIANGULOS = 3000000;

export function formatoDe(nome, bytes) {
  const ext = (/\.([a-z0-9]+)$/i.exec(nome || '') || [])[1];
  const e = ext ? ext.toLowerCase() : '';
  if (FORMATOS_3D.includes(e)) return e;
  if (bytes && bytes.length > 4) {
    const cab = String.fromCharCode(...bytes.subarray(0, 4));
    if (cab === 'glTF') return 'glb';
    if (cab.startsWith('ply')) return 'ply';
  }
  return null;
}

/* Lê um arquivo de malha 3D. Devolve { v, i, c, uv, imagem, avisos, formato } com v em unidades do arquivo. */
export function lerMalha(nome, bytes) {
  const formato = formatoDe(nome, bytes);
  if (!formato) throw new Error('Formato não reconhecido. Use STL, OBJ, PLY ou GLB (glTF binário).');
  if (/\.gltf$/i.test(nome || '')) throw new Error('O formato glTF solto (.gltf) não é aceito. Exporte como GLB.');
  const leitor = { stl: lerSTL, obj: lerOBJ, ply: lerPLY, glb: lerGLB }[formato];
  const m = leitor(bytes);
  if (m.i.length / 3 > LIMITE_TRIANGULOS) throw new Error('A malha tem triângulos demais (' + Math.round(m.i.length / 3000) / 1000 + ' milhões). Simplifique no app do scanner e exporte de novo.');
  for (let k = 0; k < m.v.length; k++) if (!Number.isFinite(m.v[k])) throw new Error('A malha tem coordenadas inválidas.');
  return Object.assign(m, { formato });
}
