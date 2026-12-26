/* ===== Corpo importado do robô: malha 3D simplificada, guardada em texto dentro do projeto. ===== */
import { deBase64, paraBase64 } from '../../nucleo/bytes.js';
import { limitar } from '../../nucleo/matematica.js';

export const MAX_VERTICES = 50000, MAX_TRIANGULOS = 40000;
const ESCALA = 100;                // posições guardadas em centésimos de cm (Int16)

/* m = { v (cm, Float32Array), i, c|null }; origem é só um texto para mostrar */
export function empacotarCorpo(m, { nome, largura, comprimento, altura }) {
  const q = Int16Array.from(m.v, x => Math.round(limitar(x, -327, 327) * ESCALA)), idx = Uint16Array.from(m.i);
  return {
    nome: String(nome || 'Corpo escaneado').slice(0, 30), nv: m.v.length / 3, nt: m.i.length / 3,
    largura: +largura.toFixed(2), comprimento: +comprimento.toFixed(2), altura: +altura.toFixed(2),
    v: paraBase64(new Uint8Array(q.buffer)), i: paraBase64(new Uint8Array(idx.buffer)), c: m.c ? paraBase64(m.c) : null,
  };
}

const cache = new WeakMap();

/* { v: Float32Array em cm, i: Uint16Array, c: Uint8Array|null } */
export function lerCorpo(c) {
  let d = cache.get(c);
  if (!d) {
    const vb = deBase64(c.v), ib = deBase64(c.i), q = new Int16Array(c.nv * 3), idx = new Uint16Array(c.nt * 3);
    new Uint8Array(q.buffer).set(vb.subarray(0, q.byteLength)); new Uint8Array(idx.buffer).set(ib.subarray(0, idx.byteLength));
    d = { v: Float32Array.from(q, x => x / ESCALA), i: idx, c: c.c ? deBase64(c.c).subarray(0, c.nv * 3) : null };
    cache.set(c, d);
  }
  return d;
}

/* Confere um corpo vindo de arquivo; devolve o corpo limpo ou null se estiver inconsistente. */
export function saneCorpo(s) {
  if (!s || typeof s !== 'object' || typeof s.v !== 'string' || typeof s.i !== 'string') return null;
  const nv = Math.round(+s.nv), nt = Math.round(+s.nt);
  if (!(nv >= 3 && nv <= MAX_VERTICES && nt >= 1 && nt <= MAX_TRIANGULOS)) return null;
  const med = (x, d) => Number.isFinite(+x) ? limitar(+x, 0, 100) : d;
  try {
    const out = { nome: typeof s.nome === 'string' && s.nome.trim() ? s.nome.slice(0, 30) : 'Corpo escaneado', nv, nt, largura: med(s.largura, 0), comprimento: med(s.comprimento, 0), altura: med(s.altura, 0), v: s.v, i: s.i, c: typeof s.c === 'string' ? s.c : null };
    if (deBase64(s.v).length < nv * 6 || deBase64(s.i).length < nt * 6 || (out.c && deBase64(out.c).length < nv * 3)) return null;
    const d = lerCorpo(out);
    for (let k = 0; k < d.i.length; k++) if (d.i[k] >= nv) return null;
    return out;
  } catch { return null; }
}
