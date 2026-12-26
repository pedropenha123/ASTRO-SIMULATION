const t = require('./contexto.mjs');
let falhas = 0;
const ok = (c, m, extra) => { console.log((c ? 'ok   ' : 'FALHA ') + m + (c || extra === undefined ? '' : '  → ' + extra)); if (!c) falhas++; };
const { core, Sim, clonar, criarRegistro, compararExecucoes, comparacaoParaCSV, criarInterpolador, criarReproducao, temTraco, assinarPrograma, REGRAS_PRESETS } = t;

/* grava uma execução: chassi, pista, exemplo de programa e opções do Sim */
function gravar(chassi, pista, ex, opc = {}, maxT = 120) {
  const robo = core.CHASSIS[chassi].fazer();
  const prog = core.exemplo(ex, robo);
  const sim = new Sim(robo, clonar(core.PISTAS[pista]), prog, Object.assign({ gravar: true }, opc));
  while (!sim.fim && !sim.falha && sim.t < maxT) sim.step(0.005);
  return criarRegistro(sim, { contexto: 'teste', programaNome: opc.nome || ex });
}

// 1) duas execuções idênticas: nada se separa, nada mudou
const a1 = gravar('resgate', 'volta', 'prop', {}, 30), a2 = gravar('resgate', 'volta', 'prop', {}, 30);
ok(temTraco(a1) && temTraco(a2), 'as execuções gravadas têm trilha');
let c = compararExecucoes(a1, a2);
ok(c.comTraco && c.mesmaPista && c.mesmasRegras && c.comparavel, 'mesma pista e mesmas regras: comparável');
ok(c.divergencia === null && c.distMax.valor < 0.01, 'idênticas: não se separam', 'distMax=' + (c.distMax && c.distMax.valor));
ok(c.diferencas.length === 0, 'idênticas: nenhuma diferença de configuração', JSON.stringify(c.diferencas));
ok(c.metricas.every(m => m.melhor === null), 'idênticas: ninguém é "melhor"');
ok(a1.programa.assinatura && /^[0-9a-f]{8}$/.test(a1.programa.assinatura) && a1.programa.assinatura === a2.programa.assinatura, 'o registro guarda a assinatura do programa');

// 2) programas diferentes na mesma pista: aparecem nas diferenças e as trajetórias se separam
const p1 = gravar('resgate', 'curvas', 'obr', {}, 90), p2 = gravar('resgate', 'curvas', 'simples', {}, 90);
c = compararExecucoes(p1, p2);
const rot = r => c.diferencas.map(d => d.rotulo);
ok(rot().includes('Programa') && rot().includes('Conteúdo do programa'), 'programa diferente aparece (nome e conteúdo)', rot().join(', '));
ok(c.divergencia && c.divergencia.t > 0 && c.divergencia.distancia >= c.limiar - 0.05, 'as trajetórias se separam', JSON.stringify(c.divergencia));
ok(c.distancia.length > 10 && c.distancia[0][0] === 0 && c.distMax.valor >= c.divergencia.distancia, 'série de distâncias coerente com a divergência');
ok(c.divergencia.blocoA !== undefined && (c.divergencia.blocoA === null || typeof c.divergencia.blocoA === 'string'), 'diz o bloco de cada programa no instante da divergência', JSON.stringify(c.divergencia));
const pts = c.metricas.find(m => m.chave === 'pontos');
ok(pts.delta === p2.resultado.pontos - p1.resultado.pontos, 'delta de pontos = B − A');
ok(pts.melhor === (pts.delta > 0 ? 'b' : pts.delta < 0 ? 'a' : null), 'melhor em pontos é quem fez mais');
const tm = c.metricas.find(m => m.chave === 'tempo');
ok(!(p1.resultado.fim !== p2.resultado.fim && tm.melhor), 'tempo só vale como "melhor" se as duas terminaram do mesmo jeito');

// "melhor" nas medidas de qualidade só vale quando as duas terminaram do mesmo jeito
const Q = ['pontosPorMin', 'tempoParado', 'pctForaLinha', 'erroRMS', 'erroMax', 'oscilacoes'];
ok(p1.resultado.fim !== p2.resultado.fim || !!p1.resultado.falha !== !!p2.resultado.falha, 'cenário: os dois programas terminam de jeitos diferentes', p1.resultado.fim + '/' + p2.resultado.fim + ' falha=' + p1.resultado.falha + '/' + p2.resultado.falha);
ok(!c.mesmoDesfecho && c.metricas.filter(m => Q.includes(m.chave)).every(m => m.melhor === null), 'desfechos diferentes: erro de linha, oscilação e parada não apontam "melhor"');
ok(['pontos', 'falhas'].every(k => c.metricas.find(m => m.chave === k).melhor === (k === 'pontos' ? (p2.resultado.pontos > p1.resultado.pontos ? 'b' : 'a') : c.metricas.find(m => m.chave === k).melhor)), 'pontos continuam sendo julgados');
const e1 = gravar('resgate', 'curvas', 'obr', {}, 90), e2 = gravar('resgate', 'curvas', 'obr', { fisica: { modo: 'realista' } }, 90);
const ce = compararExecucoes(e1, e2);
ok(ce.mesmoDesfecho && e1.resultado.fim === 'chegada', 'cenário: as duas chegam ao fim', e1.resultado.fim + '/' + e2.resultado.fim);
ok(ce.metricas.filter(m => Q.includes(m.chave) && Math.abs(m.delta) > 1e-9).every(m => m.melhor === 'a' || m.melhor === 'b') && ce.metricas.some(m => Q.includes(m.chave) && m.melhor), 'mesmo desfecho: as medidas de qualidade apontam o melhor', ce.metricas.map(m => m.chave + ':' + m.melhor).join(' '));
const tmE = ce.metricas.find(m => m.chave === 'tempo');
ok(tmE.melhor === (e2.resultado.tempo < e1.resultado.tempo ? 'b' : e2.resultado.tempo > e1.resultado.tempo ? 'a' : null), 'tempo: o menor vence quando as duas chegaram', e1.resultado.tempo + ' x ' + e2.resultado.tempo);

// 3) robô, física e regras diferentes
const r1 = gravar('basico', 'volta', 'simples', {}, 20), r2 = gravar('compacto', 'volta', 'simples', { fisica: { modo: 'realista' } }, 20);
c = compararExecucoes(r1, r2);
ok(rot().includes('Robô') && rot().includes('Modo da física'), 'robô e modo da física diferentes aparecem', rot().join(', '));
const f1 = gravar('basico', 'volta', 'simples', { fisica: { tau: 0.05, massa: 1 } }, 5), f2 = gravar('basico', 'volta', 'simples', { fisica: { tau: 0.05, massa: 3 } }, 5);
ok(!compararExecucoes(f1, f2).diferencas.some(d => d.rotulo === 'Massa (kg)'), 'no modo básico a massa não conta como diferença');
const g1 = gravar('basico', 'volta', 'simples', { fisica: { modo: 'realista', massa: 1 } }, 5), g2 = gravar('basico', 'volta', 'simples', { fisica: { modo: 'realista', massa: 3 } }, 5);
ok(compararExecucoes(g1, g2).diferencas.some(d => d.rotulo === 'Massa (kg)' && d.a === '1' && d.b === '3'), 'no modo realista a massa conta');
const h1 = gravar('basico', 'volta', 'simples', { regras: { tempoMax: 60 } }, 5), h2 = gravar('basico', 'volta', 'simples', { regras: { tempoMax: 90 } }, 5);
c = compararExecucoes(h1, h2);
ok(c.diferencas.some(d => d.rotulo === 'Tempo máximo (s)' && d.a === '60' && d.b === '90') && !c.mesmasRegras && !c.comparavel, 'regras diferentes aparecem e tornam a comparação não julgável');
ok(c.metricas.every(m => m.melhor === null), 'com regras diferentes ninguém é apontado como melhor');
const n1 = gravar('basico', 'volta', 'simples', { ruido: true }, 5), n2 = gravar('basico', 'volta', 'simples', {}, 5);
n1.ruido = true; n2.ruido = false;
ok(compararExecucoes(n1, n2).diferencas.some(d => d.rotulo === 'Ruído nos sensores' && d.a === 'sim' && d.b === 'não'), 'ruído ligado × desligado aparece');

// 4) pistas diferentes: sem distância entre robôs
c = compararExecucoes(a1, p1);
ok(!c.mesmaPista && c.distancia === undefined && c.divergencia === undefined && c.distMax === undefined, 'pistas diferentes: não calcula distância nem divergência');
ok(c.diferencas.some(d => d.rotulo === 'Pista') && !c.comparavel, 'pistas diferentes aparecem e não são comparáveis');

// 5) sem trilha (execução real): não quebra
const real = Object.assign(clonar(a1), { amostras: [], canais: [] });
c = compararExecucoes(a1, real);
ok(c.comTraco === false && c.metricas.length > 5 && c.divergencia === undefined, 'sem trilha: compara só o resultado, sem erro');

// 6) interpolação: posição, ângulo pelo caminho curto, tempo além do fim
const sint = { canais: ['t', 'x', 'y', 'th'], passo: 1, amostras: [[0, 0, 0, 3.0], [1, 10, 20, -3.0], [2, 10, 20, -3.0], [3, 10, 20, -3.0]] };
const I = criarInterpolador(sint), p = I.posicao(0.5);
ok(Math.abs(I.lerp(p, 'x') - 5) < 1e-9 && Math.abs(I.lerp(p, 'y') - 10) < 1e-9, 'interpola x e y entre amostras');
ok(Math.abs(Math.abs(I.angulo(p)) - Math.PI) < 0.2, 'o ângulo gira pelo caminho curto (perto de ±π, não passa por 0)', String(I.angulo(p)));
ok(I.lerp(p, 'canalInexistente') === null && I.tmax === 3, 'canal inexistente devolve null e tmax vem da última amostra');
const fim = I.posicao(99);
ok(I.lerp(fim, 'x') === 10, 'depois do fim fica na última posição');

// 7) reprodução: o Sim vai para o instante pedido e fica no fim quando a execução acaba antes
const rep = criarReproducao(p1);
rep.aplicar(10);
const pa = rep.posicao(10);
ok(Math.abs(rep.rs.x - rep.lerp(pa, 'x')) < 1e-9 && Math.abs(rep.rs.t - 10) < 1e-9, 'aplicar(T) põe o robô do Sim no instante T');
rep.aplicar(rep.tmax + 50);
ok(Math.abs(rep.rs.t - rep.tmax) < 1e-9 && rep.rs.garraAberta === true, 'depois do fim o robô fica na posição final com a garra aberta');
ok(rep.trilha.length === p1.amostras.length, 'trilha tem uma posição por amostra');

// 8) vítimas: refeitas pelos eventos de pegar e soltar (programa em JavaScript num cenário de resgate)
const cen = { nome: 'sala', cols: 4, rows: 3, celulas: {}, cenario: { partida: { x: 20, y: 60, graus: 90 }, paredes: true, obstaculos: [], zona: { x: 80, y: 40, w: 30, h: 40 }, vitimas: [{ x: 50, y: 60, tipo: 'viva' }] } };
const progJS = `async function principal(robo) {
  await robo.garra('abrir');
  await robo.andarCm(22);
  await robo.garra('fechar');
  await robo.andarCm(45);
  await robo.garra('abrir');
  await robo.andarCm(5, 'tras');
}`;
const simR = new Sim(core.CHASSIS.resgate.fazer(), clonar(cen), { vars: [], funcs: [], main: [], js: progJS }, { gravar: true, regras: { vitimaViva: 30 } });
while (!simR.fim && !simR.falha && simR.t < 60) simR.step(0.005);
const rg = criarRegistro(simR, { contexto: 'teste' });
ok(rg.programa.tipo === 'javascript' && rg.resultado.resgatadas === 1, 'cenário de resgate gravado', 'resgatadas=' + rg.resultado.resgatadas + ' eventos=' + rg.eventos.map(e => e.tipo).join(','));
const pegou = rg.eventos.find(e => e.acao === 'pegou'), solt = rg.eventos.find(e => e.acao && e.acao !== 'pegou');
ok(!!pegou && !!solt, 'a gravação tem os eventos de pegar e soltar', JSON.stringify(rg.eventos.map(e => e.tipo + ':' + e.acao)));
if (pegou && solt) {
  const rv = criarReproducao(rg);
  rv.aplicar(pegou.t + 0.05);
  ok(rv.rs.vitimas.some(v => v.st === 'presa') && rv.rs.garraAberta === false, 'vítima presa e garra fechada logo depois de pegar', 't=' + pegou.t);
  rv.aplicar(Math.max(0, pegou.t - 0.5));
  ok(rv.rs.vitimas.every(v => v.st === 'livre') && rv.rs.garraAberta === true, 'antes de pegar todas estão livres');
  rv.aplicar(solt.t + 0.05);
  ok(rv.rs.vitimas.every(v => v.st !== 'presa') && rv.rs.vitimas.some(v => v.st === 'resgatada'), 'depois de soltar na área a vítima está resgatada', 'estado=' + rv.rs.vitimas.map(v => v.st));
  const cj = compararExecucoes(rg, p1);
  ok(cj.diferencas.some(d => d.rotulo === 'Tipo do programa' && d.a === 'javascript' && d.b === 'blocos'), 'compara programa em JavaScript com programa em blocos');
}

// 9) assinatura do programa e CSV
const blocoA = { vars: [], funcs: [], main: [{ id: 'x1', t: 'andar', v: { n: 5 } }] }, blocoB = { vars: [], funcs: [], main: [{ id: 'z9', t: 'andar', v: { n: 5 } }] }, blocoC = { vars: [], funcs: [], main: [{ id: 'x1', t: 'andar', v: { n: 6 } }] };
ok(assinarPrograma(blocoA) === assinarPrograma(blocoB), 'assinatura ignora os ids dos blocos');
ok(assinarPrograma(blocoA) !== assinarPrograma(blocoC), 'assinatura muda quando o conteúdo muda');
ok(assinarPrograma('print(1)') !== assinarPrograma('print(2)') && assinarPrograma('print(1)') === assinarPrograma('print(1)'), 'assinatura de código em texto');
c = compararExecucoes(p1, p2);
const csv = comparacaoParaCSV(c).split('\n');
ok(csv[0] === 'medida,A,B,B_menos_A,melhor' && csv.length >= c.metricas.length + 1 && csv.some(l => l.startsWith('Pontos,')), 'CSV tem cabeçalho e uma linha por medida');
ok(csv.some(l => l.startsWith('separam_se_em_s,')) && csv.some(l => l.startsWith('distancia_maxima_entre_robos_cm,')), 'CSV inclui o instante da divergência e o afastamento máximo');
ok(csv.every(l => !/;/.test(l)) && csv.some(l => /^"Tempo parado/.test(l) === false), 'CSV usa vírgula como separador');

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nreplay-comparacao: tudo certo.');
process.exit(falhas ? 1 : 0);
