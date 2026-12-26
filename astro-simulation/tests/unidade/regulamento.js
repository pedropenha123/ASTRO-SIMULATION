const ctx = require('./contexto.mjs');
let falhas = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHA ') + m); if (!c) falhas++; };
const { LADRILHOS, REGRAS_PRESETS, normalizarRegras, totalDasRodadas, conferir, resumoConferencia, REGULAMENTO, quebraPontos, Sim, core, clonar } = ctx;

// 1) regras: campos novos têm padrão, são saneados e o preset OBR 2026 segue o manual
const pad = normalizarRegras(null);
ok(pad.checkpoints === false && pad.multResgate === false && pad.descartarMenor === false && pad.multViva === 1.3, 'padrão do simulador: regras novas desligadas');
const sujo = normalizarRegras({ checkpoints: 'sim', multResgate: true, multViva: 9, multMorta: 0.2, descartarMenor: 1 });
ok(sujo.checkpoints === false && sujo.multResgate === true && sujo.descartarMenor === false && sujo.multViva === 3 && sujo.multMorta === 1, 'só booleanos valem como ligado/desligado e os multiplicadores ficam entre 1 e 3');
const o26 = normalizarRegras(REGRAS_PRESETS.obr2026);
ok(o26.tempoMax === 300 && o26.rodadas === 3 && o26.bonusChegada === 60 && o26.penalFalha === 5 && o26.checkpoints && o26.multResgate && o26.descartarMenor && o26.vitimaViva === 0 && o26.vitimaMorta === 0, 'preset OBR 2026: 5 min, 3 rodadas, chegada 60 - 5 x falhas, sem pontos diretos por vítima');
ok(JSON.stringify(normalizarRegras(REGRAS_PRESETS.obr2026)) === JSON.stringify(REGRAS_PRESETS.obr2026), 'preset OBR 2026 já está normalizado (a tela o reconhece como preset)');
ok(totalDasRodadas([100, 40, 90], o26) === 190 && totalDasRodadas([100, 40, 90], pad) === 230 && totalDasRodadas([70, 80], o26) === 150, 'total das rodadas: descarta a menor só com 3 ou mais rodadas e a regra ligada');

// 2) conferência com o manual
ok(REGULAMENTO.edicao === 'OBR 2026' && /^https:\/\/obr\.robocup\.org\.br/.test(REGULAMENTO.url), 'edição e fonte do regulamento estão registradas');
const cPad = conferir(pad), cO26 = conferir(o26);
const sit = (c, tema) => (c.find(i => i.tema === tema) || {}).situacao;
ok(cPad.length === cO26.length && cPad.length >= 20, 'a conferência lista ' + cPad.length + ' itens');
ok(sit(cPad, 'Duração da rodada') === 'igual' && sit(cPad, 'Ladrilho de chegada') === 'igual' && sit(cPad, 'Obstáculo desviado') === 'igual' && sit(cPad, 'Rampa') === 'igual', 'padrão: tempo, chegada, obstáculo e rampa batem com o manual');
ok(sit(cPad, 'Checkpoints') === 'diferente' && sit(cPad, 'Rodadas') === 'diferente' && sit(cPad, 'Multiplicadores de resgate') === 'diferente', 'padrão: checkpoints, rodadas e multiplicadores são diferentes do manual');
const q26 = resumoConferencia(cO26);
ok(q26.diferente === 0 && q26.nao === 4 && q26.confirmar === 2 && q26.igual === cO26.length - 6, 'OBR 2026: nada diferente; 4 itens não simulados e 2 a confirmar: ' + JSON.stringify(q26));
ok(sit(conferir(normalizarRegras({ tempoMax: 480 })), 'Duração da rodada') === 'diferente', 'mudar o tempo da prova aparece como diferente');
ok(sit(conferir(normalizarRegras({ penalColisao: 5 })), 'Descontos e bônus extras') === 'diferente', 'desconto por colisão aparece como diferente');
const nao = cO26.filter(i => i.situacao === 'nao').map(i => i.tema).join('|');
ok(/Gangorra/.test(nao) && /Passagem/.test(nao) && /Avanço/.test(nao) && /surpresa/.test(nao), 'itens que o simulador não reproduz estão marcados: ' + nao);

// 3) pontuação: checkpoints no percurso da OBR
const robo = core.CHASSIS.resgate.fazer();
function percurso(regras, max = 200) {
  const pista = core.PISTAS.obr, sim = new Sim(clonar(robo), clonar(pista), core.exemplo('obr', robo), { regras });
  while (!sim.fim && !sim.falha && sim.t < max) sim.step(0.005);
  return sim;
}
const base = percurso({});
const cp = percurso({ checkpoints: true });
const n = cp.rota.passos.length;
ok(base.fim === 'chegada' && base.pontos === 180 && base.pontosMax === 180, 'sem checkpoints o percurso OBR continua 180/180');
ok(cp.fim === 'chegada' && cp.pontosMax === 180 + 5 * (n - 1) && cp.pontos === cp.pontosMax, 'com checkpoints, na primeira tentativa: ' + cp.pontos + '/' + cp.pontosMax + ' (5 por ladrilho)');
ok(cp.eventos.filter(e => e.tipo === 'checkpoint').length === n - 1 && quebraPontos({ eventos: cp.eventos, resultado: { pontos: cp.pontos, penalidades: 0 }, regras: cp.regras }).checkpoints === 5 * (n - 1), 'um evento de checkpoint por ladrilho e a quebra de pontos mostra o total');

// 4) tentativas: 1ª = 5, 2ª = 3, 3ª = 1, 4ª ou mais = 0
const simT = new Sim(clonar(robo), clonar(core.PISTAS.obr), core.exemplo('obr', robo), { regras: { checkpoints: true } });
const ptsLadrilho = LADRILHOS[simT.rota.passos[3].t].pontos || 0;
for (const [tent, esperado] of [[1, 5], [2, 3], [3, 1], [4, 0], [7, 0]]) {
  simT.tentativa = tent; const p0 = simT.pontos; simT.idx = 3; simT.pontuados.clear(); simT.avancar();
  ok(simT.pontos - p0 === esperado + ptsLadrilho, 'tentativa ' + tent + ' vale ' + esperado + ' de checkpoint (somou ' + (simT.pontos - p0) + ' com ' + ptsLadrilho + ' do ladrilho)');
  ok(simT.tentativa === 1, 'a contagem de tentativas volta a 1 depois do checkpoint');
}
const simR = new Sim(clonar(robo), clonar(core.PISTAS.obr), core.exemplo('obr', robo), { regras: { checkpoints: true } });
simR.tentativa = 1; simR.voltarAoLadrilho();
ok(simR.tentativa === 2 && simR.reposicoes === 1, 'reposição conta como nova tentativa');

// 5) resgate por multiplicadores: (trajeto + chegada) x multiplicadores, arredondada para cima
const rs = new Sim(clonar(robo), clonar(core.PISTAS.resgate), { vars: [], funcs: [], main: [] }, { regras: { multResgate: true, multViva: 1.3, multMorta: 1.3, bonusChegada: 0 } });
const nViv = rs.cenario.vitimas.filter(v => v.tipo !== 'morta').length, nMor = rs.cenario.vitimas.length - nViv;
ok(nViv === 2 && nMor === 1 && rs.pontosMax === 0, 'sala de resgate sem ladrilhos: com multiplicadores o máximo é (0 + 0) x 1,3^3, ou seja ' + rs.pontosMax);
rs.somar(10); ok(rs.pontos === 10, 'sem vítima resgatada a nota é só o trajeto');
rs.mult = 1.3; rs.somar(0); ok(rs.pontos === 13, '10 pontos x 1,3 = 13');
rs.somar(5); ok(rs.pontos === 20, '(10 + 5) x 1,3 = 19,5 sobe para 20 (arredonda para cima)');
rs.mult = 1.3 * 1.3; rs.somar(0); ok(rs.pontos === 26, '15 x 1,69 = 25,35 sobe para 26');
rs.somar(-100); ok(rs.pontos === 0 && rs.base === 0, 'desconto maior que a nota não deixa negativo');
const rq = quebraPontos({ eventos: [{ tipo: 'ponto', pts: 10 }, { tipo: 'resgate', pts: 0 }], resultado: { pontos: 13, penalidades: 0 }, regras: { multResgate: true } });
ok(rq.multiplicadores === 3 && rq.ladrilhos === 10, 'a quebra de pontos separa o efeito dos multiplicadores (+3)');

// 6) entrega de vítima pela garra com multiplicador
const g = new Sim(clonar(robo), clonar(core.PISTAS.resgate), { vars: [], funcs: [], main: [] }, { regras: { multResgate: true, multViva: 1.3, multMorta: 1.3, bonusChegada: 0 } });
const z = g.cenario.zona, vit = g.vitimas[0];
const q = g.mundo(g.garraPt[0], g.garraPt[1]);
g.x += (z.x + z.w / 2) - q[0]; g.y += (z.y + z.h / 2) - q[1];
vit.st = 'presa'; g.segurando = vit; g.garraAberta = true; g.somar(10);
g.moverGarra();
ok(vit.st === 'resgatada' && g.resgatadas === 1 && Math.abs(g.mult - 1.3) < 1e-9 && g.pontos === 13, 'vítima viva entregue na área: nota 10 vira 13 (x1,3), sem pontos diretos: ' + g.pontos);
ok(g.eventos.some(e => e.tipo === 'resgate' && e.mult === 1.3 && e.pts === 0), 'o evento de resgate registra o multiplicador');
// sem multiplicadores, vale o modo antigo (pontos diretos)
const g2 = new Sim(clonar(robo), clonar(core.PISTAS.resgate), { vars: [], funcs: [], main: [] }, { regras: { vitimaViva: 30, vitimaMorta: 20 } });
const q2 = g2.mundo(g2.garraPt[0], g2.garraPt[1]), z2 = g2.cenario.zona;
g2.x += (z2.x + z2.w / 2) - q2[0]; g2.y += (z2.y + z2.h / 2) - q2[1];
g2.vitimas[0].st = 'presa'; g2.segurando = g2.vitimas[0]; g2.garraAberta = true; g2.moverGarra();
ok(g2.pontos === (g2.vitimas[0].tipo === 'morta' ? 20 : 30), 'sem multiplicadores a vítima dá pontos diretos como antes: ' + g2.pontos);

process.exit(falhas ? 1 : 0);
