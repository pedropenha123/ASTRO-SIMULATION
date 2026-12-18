/* ===== Portas do hub SPIKE e ligação dos dispositivos. ===== */
import { analisar } from './geometria.js';

/* quem ocupa cada porta do hub */
export const PORTAS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function mapaPortas(robo) {
  const g = analisar(robo);
  const motoras = robo.pecas.filter(p => p.tipo === 'roda' || p.tipo === 'esteira').sort((a, b) => b.y - a.y);
  const esq = motoras.filter(p => p.x < 0), dir = motoras.filter(p => p.x >= 0);
  const lista = [];
  const poe = (chave, rotulo) => lista.push({ chave, rotulo });
  if (esq[0]) poe('MOTOR_E', 'Motor esquerdo');
  if (dir[0]) poe('MOTOR_D', 'Motor direito');
  if (esq[1]) poe('MOTOR_E2', 'Motor esquerdo de trás');
  if (dir[1]) poe('MOTOR_D2', 'Motor direito de trás');
  if (robo.pecas.some(p => p.tipo === 'garra')) poe('GARRA', 'Motor da garra');
  const sensores = [];     // [chave, rótulo, modelo]
  const NOME = { ee: 'extremo esquerdo', e: 'esquerdo', m: 'do meio', d: 'direito', dd: 'extremo direito' };
  for (const k of ['ee', 'e', 'm', 'd', 'dd']) if (g.linha[k]) sensores.push(['LINHA_' + k.toUpperCase(), 'Sensor de linha ' + NOME[k], g.linha[k].modelo]);
  for (const k of ['ce', 'cd']) if (g.cor[k]) sensores.push(['COR_' + k.toUpperCase(), 'Sensor de cor ' + (k === 'ce' ? 'esquerdo' : 'direito'), g.cor[k].modelo]);
  const LADO = { frente: 'da frente', esq: 'da esquerda', dir: 'da direita', tras: 'de trás' };
  for (const k in g.ultra) sensores.push(['DIST_' + k.toUpperCase(), 'Sensor de distância ' + LADO[k], g.ultra[k].modelo]);
  for (const [chave, rotulo, modelo] of sensores) if (modelo === 'lego') poe(chave, rotulo + ' (LEGO)');
  const matrix = sensores.filter(s => s[2] !== 'lego').map(([chave, rotulo]) => ({ chave, rotulo }));
  if (matrix.length) poe('MATRIX', 'Adaptador dos sensores MATRIX');
  const ov = robo.ligacoes || {};                                  // ligações escolhidas na Oficina de eletrônica
  const tomadas = new Set(lista.map(q => ov[q.chave]).filter(q => PORTAS.includes(q)));
  const livres = PORTAS.filter(q => !tomadas.has(q));
  const uso = lista.map(q => PORTAS.includes(ov[q.chave]) ? { ...q, porta: ov[q.chave], manual: true } : { ...q, porta: livres.shift() || null });
  return { uso, total: uso.length, matrix };
}
