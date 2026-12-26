/* ===== Checklist de montagem. ===== */
import { analisar } from './geometria.js';
import { mapaPortas } from './portas.js';

export function checklist(robo) {
  const a = analisar(robo);
  const tem = t => robo.pecas.some(p => p.tipo === t);
  const apoio = tem('boba') || tem('esteira') || robo.pecas.filter(p => p.tipo === 'roda').length >= 4;
  const portas = mapaPortas(robo).total;
  const pior = a.rampaFrente.angulo <= a.rampaTras.angulo ? a.rampaFrente : a.rampaTras;
  const lista = [
    { ok: a.anda, grave: true, texto: 'Motor dos dois lados', dica: 'Coloque uma roda ou esteira em cada lado.' },
    { ok: tem('hub'), grave: true, texto: 'Hub SPIKE no robô', dica: 'Ele é o cérebro, a bateria e o botão de ligar.' },
    { ok: portas <= 6, grave: true, texto: 'Portas do hub: ' + portas + ' de 6', dica: 'O hub só tem 6 portas. Tire um motor ou sensor LEGO.' },
    { ok: apoio, texto: 'Apoio para não tombar', dica: 'Adicione uma roda boba ou use 4 rodas.' },
    { ok: a.nLinha >= 2, grave: true, texto: 'Pelo menos 2 sensores de linha', dica: 'São eles que enxergam a fita preta.' },
    { ok: !!(a.cor.ce && a.cor.cd), texto: 'Sensor de cor dos dois lados', dica: 'Para ler o marcador verde e a chegada vermelha.' },
    { ok: !!a.ultra.frente, texto: 'Sensor de distância na frente', dica: 'Para perceber o obstáculo antes de bater.' },
    { ok: pior.angulo >= 25, texto: 'Passa em rampa de 25°', dica: 'Hoje passa até ' + pior.angulo + '°: ' + pior.peca + ' bate. Aproxime a roda, suba a peça ou chanfre o bico.' },
    { ok: a.largura <= 25, texto: 'Até 25 cm de largura', dica: 'A porta da sala de resgate tem 25 cm.' },
    { ok: tem('alca'), texto: 'Alça para pegar o robô', dica: 'O manual da OBR 2026 pede uma alça para pegar o robô (Caderno Azul, p. 15). Confira no PDF da sua etapa.' },
  ];
  if (tem('tracer')) lista.push({ ok: false, texto: 'Line Tracer: confirmar se pode', dica: 'O manual proíbe sensor feito para resolver uma tarefa principal. Pergunte à Coordenação da OBR antes.' });
  return lista;
}
