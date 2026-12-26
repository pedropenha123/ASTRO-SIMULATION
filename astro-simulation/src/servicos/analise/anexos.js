/* ===== Anexos grandes (mapa da pista importada, corpo 3D do robô): guardados uma vez e citados por código nas execuções gravadas. ===== */
import { clonar } from '../../nucleo/matematica.js';

const CHAVE = 'oficina-obr-anexos-v1', MAX = 4;
const memoria = new Map();

const codigo = obj => {
  const s = JSON.stringify(obj);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0') + s.length.toString(16);
};
const armazem = () => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } };
const lerTudo = () => { const ls = armazem(); try { return ls ? JSON.parse(ls.getItem(CHAVE) || '{}') : {}; } catch (e) { return {}; } };

export function anexar(obj) {
  const id = codigo(obj);
  memoria.set(id, obj);
  const ls = armazem();
  if (ls) {
    const todos = lerTudo();
    delete todos[id]; todos[id] = obj;                         // o mais recente fica por último
    for (const k of Object.keys(todos).slice(0, Math.max(0, Object.keys(todos).length - MAX))) delete todos[k];
    try { ls.setItem(CHAVE, JSON.stringify(todos)); } catch (e) { /* sem espaço: fica só na memória desta sessão */ }
  }
  return id;
}

export function recuperar(id) {
  if (memoria.has(id)) return memoria.get(id);
  const o = lerTudo()[id];
  if (o) memoria.set(id, o);
  return o || null;
}

/* cópia da pista para guardar numa execução: o mapa grande vira um código */
export function levePista(pista) {
  if (!pista.malha) return clonar(pista);
  const { malha, ...resto } = pista;
  return Object.assign(clonar(resto), { malhaRef: anexar(malha) });
}

export function leveRobo(robo) {
  if (!robo.corpo) return clonar(robo);
  const { corpo, ...resto } = robo;
  return Object.assign(clonar(resto), { corpoRef: anexar(corpo) });
}

/* devolve a pista com o mapa de volta, se ele ainda estiver guardado */
export function hidratarPista(p) {
  if (!p || p.malha || !p.malhaRef) return p;
  const m = recuperar(p.malhaRef);
  return m ? Object.assign({}, p, { malha: m }) : p;
}

export function semCorpo(robo) {
  if (!robo || !robo.corpo) return robo;
  const { corpo, ...resto } = robo;
  return resto;
}
