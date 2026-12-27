const t = require('./contexto.mjs');
let falhas = 0;
const ok = (c, m, extra) => { console.log((c ? 'ok   ' : 'FALHA ') + m + (c || extra === undefined ? '' : '  → ' + extra)); if (!c) falhas++; };
const { peso: P, competicoes: C, core, clonar } = t;

const robo = core.CHASSIS.basico.fazer();          // 2 rodas, 1 roda boba, 2 sensores de linha, 1 hub
let p = P.pesoDoRobo(robo);
ok(p.totalG === 0 && !p.completo && p.medidoG === null, 'sem pesos informados: total 0, incompleto, sem medida');
ok(p.semPeso.includes('Hub SPIKE Prime') && p.semPeso.includes('Chapa do chassi') && !p.semPeso.includes('Bateria, cabos e outras peças'), 'lista o que falta (as "outras peças" são opcionais)');
ok(p.linhas.find(l => l.chave === 'roda').qtd === 2 && p.linhas.find(l => l.chave === 'linha').qtd === 2, 'conta as peças por tipo');

robo.pesos = { chassi: 80, roda: 60, boba: 10, linha: 5, hub: 250 };
p = P.pesoDoRobo(robo);
ok(p.totalG === 80 + 120 + 10 + 10 + 250 && p.completo, 'soma peso por unidade × quantidade (470 g) e fica completo', p.totalG);
robo.pesos.extra = 100;
ok(P.pesoDoRobo(robo).totalG === 570, '"outras peças" entram na soma');

const lim = 1500;
let c = P.pesoContraLimite(robo, lim);
ok(c.ok === null && c.origem === 'soma' && /pese/.test(c.rotulo), 'soma completa abaixo do limite não afirma que cabe: pede para pesar', JSON.stringify(c));
delete robo.pesos.hub;
c = P.pesoContraLimite(robo, lim);
ok(c.ok === null && c.origem === 'soma parcial' && /faltam/.test(c.rotulo), 'soma incompleta abaixo do limite: diz que faltam pesos');
robo.pesos.hub = 1600;
c = P.pesoContraLimite(robo, lim);
ok(c.ok === false && c.origem === 'soma parcial' || c.ok === false && c.origem === 'soma', 'soma que já passa do limite reprova mesmo sem a balança');
robo.pesoMedidoG = 1400;
c = P.pesoContraLimite(robo, lim);
ok(c.ok === true && c.origem === 'medido' && c.valorG === 1400, 'peso medido vale mais que a soma (1400 g cabe, mesmo com soma 1.600 g)');
robo.pesoMedidoG = 1501;
ok(P.pesoContraLimite(robo, lim).ok === false, 'peso medido de 1501 g passa do limite de 1500 g');
ok(P.pesoContraLimite(core.CHASSIS.basico.fazer(), lim).valorG === null, 'sem nenhum dado: valor nulo, nada afirmado');

// conferência da WRO
const r2 = core.CHASSIS.basico.fazer();
let linha = C.conferirRobo(r2, C.competicao('wro')).find(l => l.tema === 'Peso');
ok(linha.unidade === 'g' && linha.limite === 1500 && linha.valor === null && linha.ok === null, 'WRO: peso limite 1500 g, sem dado');
r2.pesoMedidoG = 1200;
linha = C.conferirRobo(r2, C.competicao('wro')).find(l => l.tema === 'Peso');
ok(linha.ok === true && linha.valor === 1200 && linha.origem === 'medido', 'WRO: peso medido de 1200 g cabe');
ok(C.conferirRobo(r2, C.competicao('fll')).every(l => l.tema !== 'Peso'), 'FLL: sem limite de peso no catálogo, sem linha de peso');

// sanear mantém o que presta e joga fora o resto
const proj = P.projetoNovo();
proj.robo.pesos = { hub: 250, roda: -5, xx: 9, linha: 'abc', extra: 999999, chassi: 80.04 };
proj.robo.pesoMedidoG = 480.44;
let s = core.sanear(JSON.parse(JSON.stringify(proj)));
ok(s.robo.pesos.hub === 250 && s.robo.pesos.chassi === 80 && s.robo.pesos.extra === 20000, 'sanear: mantém pesos válidos, arredonda e limita a 20 kg');
ok(!('roda' in s.robo.pesos) && !('xx' in s.robo.pesos) && !('linha' in s.robo.pesos), 'sanear: descarta negativo, texto e chave desconhecida');
ok(s.robo.pesoMedidoG === 480.4, 'sanear: mantém o peso medido');
proj.robo.pesos = { xx: 1 }; proj.robo.pesoMedidoG = -3;
s = core.sanear(JSON.parse(JSON.stringify(proj)));
ok(!('pesos' in s.robo) && !('pesoMedidoG' in s.robo), 'sanear: sem peso válido, os campos somem');
// o peso não muda a assinatura do robô usada na vistoria da sala
const a1 = t.sala.assinaturaDoRobo(core.CHASSIS.basico.fazer());
const rp = core.CHASSIS.basico.fazer(); rp.pesos = { hub: 250 }; rp.pesoMedidoG = 500;
ok(t.sala.assinaturaDoRobo(rp) === a1, 'sala: digitar peso não invalida os testes (assinatura do robô igual)');
const rg = core.CHASSIS.basico.fazer(); rg.pecas.pop();
ok(t.sala.assinaturaDoRobo(rg) !== a1, 'sala: mudar uma peça continua mudando a assinatura');
console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTodos os testes de peso passaram.');
process.exit(falhas ? 1 : 0);
