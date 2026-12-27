const t = require('./contexto.mjs');
const X = require('../auxiliares/robo-rodas.js');
let falhas = 0;
const ok = (c, m, extra) => { console.log((c ? 'ok   ' : 'FALHA ') + m + (c || extra === undefined ? '' : '  → ' + extra)); if (!c) falhas++; };
const perto = (a, b, tol) => Math.abs(a - b) <= tol;
const { rodas: W, importacao: I, core, analisar } = t;

// ---------- carro com duas rodas e uma bola de apoio ----------
const m = X.carroComRodas();
let r = W.acharRodas(m.v, m.i);
const esq = r.rodas.filter(q => q.lado === 'esq'), dir = r.rodas.filter(q => q.lado === 'dir');
ok(esq.length === 1 && dir.length === 1, 'acha uma roda de cada lado', JSON.stringify(r.rodas));
const e = esq[0], d = dir[0];
ok(perto(e.diametro, 5.6, 0.4) && perto(d.diametro, 5.6, 0.4), 'diâmetro de 5,6 cm', e.diametro + ' / ' + d.diametro);
ok(perto(e.y, 3, 0.3) && perto(d.y, 3, 0.3), 'posição para a frente: 3 cm', e.y + ' / ' + d.y);
ok(perto(e.x, -6.6, 0.3) && perto(d.x, 6.6, 0.3), 'posição de lado: ±6,6 cm', e.x + ' / ' + d.x);
ok(perto(e.largura, 2, 0.4) && perto(d.largura, 2, 0.4), 'largura de 2 cm', e.largura + ' / ' + d.largura);
ok(e.par && d.par && e.confianca === 'alta', 'as duas formam um par e a confiança é alta', e.confianca);
ok(r.bobas.length === 1 && perto(r.bobas[0].y, -6, 0.3) && perto(r.bobas[0].diametro, 2.4, 0.4), 'acha a bola de apoio de 2,4 cm atrás', JSON.stringify(r.bobas));
ok(r.avisos.length === 0, 'sem avisos quando acha tudo', r.avisos.join(' | '));

// ---------- sem bola ----------
const sb = X.carroComRodas({ semBola: true }), rsb = W.acharRodas(sb.v, sb.i);
ok(rsb.rodas.length === 2 && rsb.bobas.length === 0, 'sem a bola: duas rodas e nenhuma bola');

// ---------- caixa no chão e esteiras: nada de roda ----------
const caixa = X.carroSemRodas(), rc = W.acharRodas(caixa.v, caixa.i);
ok(rc.rodas.length === 0 && rc.bobas.length === 0 && rc.avisos.length === 1 && /Não achei rodas/.test(rc.avisos[0]), 'caixa no chão: não inventa roda e explica', JSON.stringify(rc));
const est = X.carroDeEsteiras(), re = W.acharRodas(est.v, est.i);
ok(re.rodas.length === 0 && re.bobas.length === 0, 'esteiras de fundo reto: não inventa roda');

// ---------- rodas de raios diferentes e posição diferente ----------
const tris = [...require('../auxiliares/malhas.js').caixa(-4, -7, 3.4, 4, 7, 6), ...X.cilindroX(-5.5, -4, 3.4, 3.4, 1.6, 64), ...X.cilindroX(5.5, -4, 3.4, 3.4, 1.6, 64)];
const grande = X.malha(tris), rg = W.acharRodas(grande.v, grande.i);
ok(rg.rodas.length === 2 && rg.rodas.every(q => perto(q.diametro, 6.8, 0.4) && perto(q.y, -4, 0.3)), 'rodas de 6,8 cm mais atrás: diâmetro e posição certos', JSON.stringify(rg.rodas));

// ---------- uma roda só ----------
const so = X.malha([...require('../auxiliares/malhas.js').caixa(-4, -7, 2.8, 4, 7, 6), ...X.cilindroX(5.5, 0, 2.8, 2.8, 1.6, 48)]), rs = W.acharRodas(so.v, so.i);
ok(rs.rodas.length === 1 && !rs.rodas[0].par && rs.rodas[0].confianca === 'média' && rs.avisos.some(a => /sem par/.test(a)), 'roda sem par: confiança média e aviso');

// ---------- aplicar no robô ----------
const robo = core.CHASSIS.basico.fazer();
const antes = robo.pecas.length;
const n = W.aplicarRodas(robo, r);
const rodasNovas = robo.pecas.filter(p => p.tipo === 'roda'), bobas = robo.pecas.filter(p => p.tipo === 'boba');
ok(n === 3 && rodasNovas.length === 2 && bobas.length === 1, 'aplicar: 2 rodas + 1 bola entram no lugar das antigas', n + ' ' + rodasNovas.length + ' ' + bobas.length);
ok(robo.pecas.length === antes && robo.pecas.some(p => p.tipo === 'hub') && robo.pecas.filter(p => p.tipo === 'linha').length === 2, 'aplicar: hub e sensores continuam');
ok(rodasNovas.every(p => perto(p.l, 5.6, 0.4) && perto(p.h, p.l, 1e-9) && perto(p.w, 2, 0.4)) && rodasNovas.some(p => p.x < 0) && rodasNovas.some(p => p.x > 0), 'aplicar: rodas com medidas e lados certos');
const g = analisar(robo);
ok(g.anda && perto(g.diam || 5.6, 5.6, 0.5), 'o robô com as rodas encontradas anda (motor dos dois lados)');
const nada = core.CHASSIS.basico.fazer(), pecasAntes = nada.pecas.length;
ok(W.aplicarRodas(nada, rc) === 0 && nada.pecas.length === pecasAntes, 'aplicar sem rodas achadas não mexe no robô');
const semBola = core.CHASSIS.basico.fazer(); W.aplicarRodas(semBola, rsb);
ok(semBola.pecas.filter(p => p.tipo === 'boba').length === 1, 'aplicar sem bola achada mantém a bola que o robô já tinha');

// ---------- dentro do conversor de robô ----------
const orient = I.orientar({ v: m.v, i: m.i, c: null, avisos: [] }, { cima: 'z', unidade: 'cm' });
const R = I.converterRobo({ v: orient.v, i: m.i, c: null });
ok(R.rodas && R.rodas.rodas.length === 2 && R.rodas.bobas.length === 1, 'converterRobo já devolve as rodas achadas');
ok(I.converterRobo({ v: orient.v, i: m.i, c: null }, { procurarRodas: false }).rodas === null, 'converterRobo com procurarRodas: false não procura');
// o centro do robô muda com a bola e as rodas: as posições vêm no mesmo referencial do contorno
const ex = I.extensoes(orient.v), cy = (ex.min[1] + ex.max[1]) / 2;
const dY = R.rodas.rodas[0].y - (3 - cy);
ok(perto(dY, 0, 0.3), 'posição das rodas vem no referencial centrado do robô', dY);

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTodos os testes de rodas passaram.');
process.exit(falhas ? 1 : 0);
