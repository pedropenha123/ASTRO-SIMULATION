/* ===== Confere se o programa combina com os sensores do robô. ===== */
import { OP_LINHA } from './blocos.js';
import { analisar } from '../robo/geometria.js';

export function sensoresUsados(prog) {
  const u = { linha: new Set(), cor: new Set(), ultra: new Set(), pos: false, garra: false, bip: false, div: false };
  const no = n => {
    if (!n || typeof n !== 'object') return;
    if (n.t === 'veLinha' || n.t === 'luz') u.linha.add(n.f.s);
    if (n.t === 'veCor') u.cor.add(n.f.s);
    if (n.t === 'dist') u.ultra.add(n.f.lado);
    if (n.t === 'posLinha') u.pos = true;
    if (n.t === 'garra') u.garra = true;
    if (n.t === 'apitar') u.bip = true;
    if (n.t === 'conta' && n.f.op === '/') u.div = true;
    Object.values(n.v).forEach(no);
    (n.b || []).forEach(no); (n.a || []).forEach(no);
  };
  prog.main.forEach(no);
  prog.funcs.forEach(fn => fn.b.forEach(no));
  return u;
}

export function avisosPrograma(robo, prog) {
  const a = analisar(robo), u = sensoresUsados(prog), avisos = [];
  const nome = (ops, k) => (ops.find(o => o[0] === k) || [k, k])[1];
  if (!a.anda) avisos.push('O robô não anda: falta motor em um dos lados.');
  const faltaL = [...u.linha].filter(k => !a.linha[k]);
  if (faltaL.length) avisos.push('O programa usa sensor de linha que o robô não tem: ' + faltaL.map(k => nome(OP_LINHA, k)).join(', ') + '.');
  if (u.pos && a.nLinha < 2) avisos.push('"Posição da linha" precisa de 2 sensores de linha ou mais.');
  if ([...u.cor].some(k => !a.cor[k])) avisos.push('O programa lê cor, mas falta sensor de cor no robô.');
  if ([...u.ultra].some(k => !a.ultra[k])) avisos.push('O programa mede distância, mas falta o sensor de distância desse lado.');
  return avisos;
}
