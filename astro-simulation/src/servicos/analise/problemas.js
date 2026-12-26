/* ===== Problemas de navegação detectados numa gravação. ===== */
import { Est } from '../../nucleo/matematica.js';
import { colunas, metricasDe } from './registro.js';

export function problemasDe(rec) {
  const P = [], r = rec.resultado, A = rec.amostras, C = colunas(rec), M = rec.metricas || metricasDe(rec);
  const add = (nivel, t, texto, dica, e) => P.push({ nivel, t, texto, dica, x: e && e.x, y: e && e.y });
  if (r.falha) {
    const ev = rec.eventos.filter(e => e.tipo === 'falha').pop();
    const dicas = [
      [/saiu do caminho/, 'Confira o que o robô faz no cruzamento: o tempo de "andar até o centro" e o ângulo da curva.'],
      [/perdeu a linha/, 'A linha saiu do alcance dos sensores. Aumente a abertura dos sensores, reduza a velocidade ou ative a busca pela última direção.'],
      [/obstáculo/, 'Leia o sensor de distância antes e comece o desvio com folga maior.'],
      [/rampa/, 'Aproxime a roda da frente, suba o sensor ou chanfre o bico (aba Montar, vista de lado).'],
      [/parado/, 'O programa terminou ou travou em uma espera. Revise o último bloco ativo no replay.'],
      [/arena/, 'O robô passou do limite do mapa. Confira a curva anterior.'],
    ].find(([re]) => re.test(r.falha));
    add('erro', ev ? ev.t : r.tempo, 'Falhou: o robô ' + r.falha + '.', dicas ? dicas[1] : '', ev);
  }
  if (r.colisoes) add('aviso', null, r.colisoes + ' colisão(ões) com obstáculo ou parede.', 'Aumente a distância de parada do sensor ou reduza a velocidade na aproximação.');
  if (r.reposicoes) add('aviso', null, r.reposicoes + ' reposição(ões) no ladrilho anterior.', 'Cada reposição custa tempo e pode custar pontos pelas regras.');
  if (r.derrapando > 0.3) add('aviso', null, 'As rodas perderam tração por ' + r.derrapando.toFixed(1) + ' s.', 'Reduza a aceleração (rampa de velocidade), aumente o peso sobre as rodas motoras ou use um pneu com mais atrito.');
  if (!M.semTraco) {
    if (M.oscilacoes > 3 && M.erroRMS < 1.2) add('aviso', null, 'O robô balança (' + M.oscilacoes.toFixed(1).replace('.', ',') + ' correções por segundo).', 'Reduza o ganho do controle proporcional ou a velocidade base.');
    if (M.pctForaLinha > 15) add('aviso', null, 'O sensor da frente ficou fora da linha em ' + M.pctForaLinha.toFixed(0) + '% do tempo.', 'Use mais sensores, mais espaçados, ou diminua a velocidade nas curvas.');
    // trechos parados
    let ini = null;
    for (let i = 0; i < A.length; i++) {
      const a = A[i], par = Math.abs((a[C.vl] + a[C.vr]) / 2) < 0.5 && Math.abs(a[C.vl] - a[C.vr]) < 0.5;
      if (par && ini === null) ini = i;
      if ((!par || i === A.length - 1) && ini !== null) {
        const d = A[i][C.t] - A[ini][C.t];
        const naChegada = r.fim === 'chegada' && i === A.length - 1;       // os 5 s parado na chegada fazem parte da regra
        if (d >= 2 && !naChegada) add('aviso', A[ini][C.t], 'Ficou parado por ' + d.toFixed(1).replace('.', ',') + ' s.', 'Veja qual bloco estava ativo nesse instante, no replay.', { x: A[ini][C.x], y: A[ini][C.y] });
        ini = null;
      }
    }
    // trechos longe da linha
    ini = null;
    if (C.erro !== undefined) for (let i = 0; i < A.length; i++) {
      const fora = A[i][C.erro] > 4;
      if (fora && ini === null) ini = i;
      if ((!fora || i === A.length - 1) && ini !== null) {
        const d = A[i][C.t] - A[ini][C.t];
        if (d >= 1) add('aviso', A[ini][C.t], 'Ficou a mais de 4 cm da linha por ' + d.toFixed(1).replace('.', ',') + ' s.', 'Houve desvio de obstáculo, curva aberta ou perda da linha neste trecho.', { x: A[ini][C.x], y: A[ini][C.y] });
        ini = null;
      }
    }
  }
  // ladrilhos mais lentos
  const lad = rec.eventos.filter(e => e.tipo === 'ladrilho');
  if (lad.length >= 4) {
    const dur = lad.map((e, i) => e.t - (i ? lad[i - 1].t : 0)), med = Est.mediana(dur);
    dur.forEach((d, i) => { if (med > 0 && d > 2.2 * med && d > 6) add('info', lad[i].t, 'Passo lento: ' + lad[i].texto.replace('Saiu de ', '') + ' levou ' + d.toFixed(1).replace('.', ',') + ' s (a mediana é ' + med.toFixed(1).replace('.', ',') + ' s).', 'Veja se a velocidade pode subir nesse ladrilho.', lad[i]); });
  }
  if (!P.length) add('info', null, 'Nenhum problema de navegação encontrado nesta execução.', '');
  return P;
}

/* de onde vieram os pontos de uma execução (a soma bate com o placar, menos os descontos) */
export function quebraPontos(rec) {
  const soma = t => rec.eventos.filter(e => e.tipo === t).reduce((s, e) => s + (e.pts || 0), 0);
  const q = { ladrilhos: soma('ponto'), chegada: soma('chegada'), vitimas: soma('resgate'), checkpoints: soma('checkpoint'), penalidades: rec.resultado.penalidades || 0 };
  /* resgate por multiplicadores (manual OBR 2026): o que sobra entre a soma das partes e a nota é o efeito dos multiplicadores */
  q.multiplicadores = rec.regras && rec.regras.multResgate ? Math.max(0, rec.resultado.pontos - (q.ladrilhos + q.chegada + q.vitimas + q.checkpoints - q.penalidades)) : 0;
  return q;
}
