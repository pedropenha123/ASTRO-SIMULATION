/* ===== Verificação elétrica: portas, I²C e coerência com o código gerado. ===== */
import { avisosPrograma } from '../../dominio/programa/verificacao.js';
import { analisar } from '../../dominio/robo/geometria.js';
import { PORTAS, mapaPortas } from '../../dominio/robo/portas.js';
import { gerarSpike } from '../spike/gerador.js';

export const LIMITE_CANAIS_MATRIX = 8;      // números que o adaptador manda ao hub (o código gerado assume este limite)

/* dispositivos ligados ao hub, com a porta escolhida (manual) ou a automática */
export function dispositivosDoHub(robo) {
  const M = mapaPortas(robo), g = analisar(robo);
  const tipoDe = ch => /^MOTOR|^GARRA/.test(ch) ? 'motor' : ch === 'MATRIX' ? 'adaptador' : 'sensor';
  const lista = M.uso.map(q => ({ chave: q.chave, rotulo: q.rotulo, tipo: tipoDe(q.chave), porta: q.porta, manual: !!q.manual }));
  const i2c = M.matrix.map((q, i) => ({ chave: q.chave, rotulo: q.rotulo, canal: i, familia: /^DIST/.test(q.chave) ? 'laser' : 'cor' }));
  return { lista, i2c, geometria: g };
}

export function verificarEletrica(robo, prog) {
  const D = dispositivosDoHub(robo), itens = [], add = (nivel, titulo, texto, dica, chaves) => itens.push({ nivel, titulo, texto, dica: dica || '', chaves: chaves || [] });
  const tem = t => robo.pecas.some(p => p.tipo === t);
  if (!tem('hub')) add('erro', 'Sem hub', 'O robô não tem o hub SPIKE Prime.', 'Adicione o hub na aba Montar: ele alimenta e comanda tudo.');
  if (!D.geometria.anda) add('erro', 'Sem motores nos dois lados', 'Falta motor em um dos lados, então o robô não consegue andar nem virar.', 'Coloque uma roda ou esteira de cada lado.');
  const n = D.lista.length;
  if (n > PORTAS.length) add('erro', 'Portas demais', `São ${n} dispositivos para ${PORTAS.length} portas (A a F).`, 'Cada porta do hub aceita um dispositivo. Tire um motor ou sensor LEGO, ou passe sensores para o adaptador MATRIX.', D.lista.filter(q => !q.porta).map(q => q.chave));
  for (const q of D.lista) if (!q.porta && n <= PORTAS.length) add('erro', 'Sem porta', q.rotulo + ' não tem porta.', 'Escolha uma porta livre.', [q.chave]);
  // duas ligações na mesma porta
  const porPorta = {};
  for (const q of D.lista) if (q.porta) (porPorta[q.porta] = porPorta[q.porta] || []).push(q);
  for (const p in porPorta) if (porPorta[p].length > 1) add('erro', 'Conflito na porta ' + p, porPorta[p].map(q => q.rotulo).join(' e ') + ' foram ligados à mesma porta.', 'Um dispositivo por porta. Mude um deles para outra porta ou volte para "Automático".', porPorta[p].map(q => q.chave));
  // ligações guardadas de dispositivos que não existem mais
  const existentes = new Set(D.lista.map(q => q.chave));
  const velhas = Object.keys(robo.ligacoes || {}).filter(k => !existentes.has(k));
  if (velhas.length) add('aviso', 'Ligações antigas', 'Há ligações guardadas de ' + velhas.join(', ') + ', que não estão mais no robô.', 'Elas são ignoradas. "Automático" limpa todas.');
  // adaptador MATRIX (I²C)
  if (D.i2c.length) {
    if (D.i2c.length > LIMITE_CANAIS_MATRIX) add('erro', 'Canais demais no adaptador MATRIX', `São ${D.i2c.length} sensores MATRIX; o código gerado lê no máximo ${LIMITE_CANAIS_MATRIX} valores do adaptador.`, 'Reduza os sensores MATRIX ou troque alguns por sensores LEGO em portas livres.', D.i2c.map(q => q.chave));
    else add('ok', 'Adaptador MATRIX', `${D.i2c.length} de ${LIMITE_CANAIS_MATRIX} canais em uso.`, '', ['MATRIX']);
    const cores = D.i2c.filter(q => q.familia === 'cor').length, lasers = D.i2c.filter(q => q.familia === 'laser').length;
    if (cores > 1) add('aviso', 'Sensores iguais no mesmo barramento I²C', `${cores} sensores MATRIX Color Sensor V3 usam o mesmo barramento. Dispositivos I²C do mesmo modelo costumam ter o mesmo endereço e se atrapalham.`, 'Confira no manual do fabricante se o módulo troca de endereço. Se não trocar, use um multiplexador I²C (por exemplo, TCA9548A) ou sensores LEGO em portas livres.', D.i2c.filter(q => q.familia === 'cor').map(q => q.chave));
    if (lasers > 1) add('aviso', 'Sensores laser iguais no mesmo barramento I²C', `${lasers} sensores MATRIX Laser no mesmo barramento.`, 'Mesma questão de endereço: confira o manual ou use um multiplexador.', D.i2c.filter(q => q.familia === 'laser').map(q => q.chave));
  }
  // sensores usados pelo programa e que o robô não tem
  if (prog && !prog.js) for (const t of avisosPrograma(robo, prog)) add('aviso', 'Programa e robô não combinam', t, 'Adicione o sensor na aba Montar ou tire o bloco que o usa.');
  if (!D.lista.some(q => q.tipo === 'sensor' || q.tipo === 'adaptador')) add('aviso', 'Sem sensores', 'O robô não tem sensor ligado ao hub.', 'Sem sensores, só dá para andar por tempo ou distância.');
  if (D.geometria.nLinha === 1) add('info', 'Um sensor de linha só', 'Com um sensor só o robô não sabe de que lado a linha saiu.', 'Use pelo menos 2, melhor 3 ou 5.');
  if (tem('hub')) add('ok', 'Giroscópio', 'O hub traz giroscópio e acelerômetro internos (não usam porta).', '');
  const erros = itens.filter(i => i.nivel === 'erro').length, avisos = itens.filter(i => i.nivel === 'aviso').length;
  return { itens, erros, avisos, ok: itens.filter(i => i.nivel === 'ok').length, dispositivos: D };
}

/* o código SPIKE gerado usa as mesmas portas do esquema? */
export function coerenciaCodigo(robo, prog) {
  const D = dispositivosDoHub(robo), texto = gerarSpike(robo, prog), lidas = {};
  for (const l of texto.split('\n')) { const m = /^([A-Z0-9_]+) = port\.([A-F])\b/.exec(l); if (m) lidas[m[1]] = m[2]; }
  const alvo = q => q.chave === 'MATRIX' ? 'PORTA_MATRIX' : q.chave;
  const dif = [];
  for (const q of D.lista) {
    if (!q.porta) continue;
    const no = lidas[alvo(q)];
    if (no !== q.porta) dif.push({ chave: q.chave, rotulo: q.rotulo, esquema: q.porta, codigo: no || '(não aparece)' });
  }
  return { igual: !dif.length, dif, verificados: D.lista.filter(q => q.porta).length };
}
