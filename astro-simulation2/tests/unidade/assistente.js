// Assistente técnico: busca de conceitos, diagnóstico do projeto e análise de execuções (tudo por regras, sem IA)
const c = require('./contexto.mjs'), core = c.core, A = c.Assistente;
let falhas = 0;
const ok = (b, msg, x = '') => { console.log((b ? 'ok   ' : 'FALHA ') + msg + (x ? '  ' + x : '')); if (!b) falhas++; };
const R = () => core.CHASSIS.resgate.fazer();
const ctx = (robo, prog, registros = [], extra = {}) => Object.assign({ robo, programa: prog, fonteProg: 'blocos', academia: { js: '', py: '' }, fisica: { modo: 'basica' }, regras: { tempoMax: 300 }, registros }, extra);
const ids = l => l.map(t => t.id);

// busca de conceitos
ok(ids(A.buscar('Como ajusto o PID?'))[0] === 'pid', 'PID encontrado', ids(A.buscar('Como ajusto o PID?')).join());
ok(ids(A.buscar('Por que o robô perde a linha?')).includes('gap'), 'perde a linha → gap', ids(A.buscar('Por que o robô perde a linha?')).join());
ok(ids(A.buscar('o robô não sobe a rampa')).includes('rampa'), 'rampa encontrada');
ok(ids(A.buscar('como calibrar o sensor de luz')).includes('calibracao'), 'calibração encontrada');
ok(ids(A.buscar('giroscópio com deriva')).includes('giroscopio'), 'giroscópio encontrado');
ok(A.buscar('zzzz qqqq').length === 0, 'assunto desconhecido não devolve tópico à toa');

// respostas
let r = A.responder('qualquer coisa estranha xyz', ctx(R(), core.exemplo('prop')));
ok(r.partes.some(p => p.t === 'lista'), 'sem tópico: oferece a lista de temas');
r = A.responder('Analise minha última execução', ctx(R(), core.exemplo('prop')));
ok(r.partes.length && /Ainda não há execuções/.test(r.partes[0].texto), 'sem execuções: avisa em vez de inventar');
r = A.responder('como funciona o PID', ctx(R(), core.exemplo('prop')));
ok(r.partes.some(p => p.t === 'topico' && p.id === 'pid'), 'responde com o tópico PID');

// diagnóstico do robô e do programa
let robo = R(); robo.pecas = robo.pecas.filter(p => p.tipo !== 'hub');
let d = A.diagnosticar(ctx(robo, core.exemplo('prop')));
ok(d.some(x => x.nivel === 'erro' && x.area === 'eletronica' && /hub/i.test(x.titulo)), 'robô sem hub gera erro de eletrônica', d.filter(x => x.nivel === 'erro').map(x => x.titulo).join(' | '));
ok(d.every((x, i, a) => !i || ({ erro: 0, aviso: 1, info: 2 }[a[i - 1].nivel] <= { erro: 0, aviso: 1, info: 2 }[x.nivel])), 'achados em ordem de gravidade');
d = A.diagnosticar(ctx(R(), { vars: [], funcs: [], main: [] }));
ok(d.some(x => x.area === 'programa' && /vazio/.test(x.titulo)), 'programa vazio é apontado');
d = A.diagnosticar(ctx(R(), core.exemplo('prop')));
ok(d.some(x => x.area === 'execucoes' && x.nivel === 'info'), 'sem execuções: informa que falta rodar');

// execuções reais do simulador entram na análise
const roboV = R(), prog = core.exemplo('prop', roboV);
const sim = new c.Sim(roboV, core.PISTAS.volta, prog, { gravar: true });
while (!sim.fim && !sim.falha && sim.t < 20) sim.step(0.005);
const rec = c.criarRegistro(sim, { contexto: 'teste' });
const ex = A.analisarExecucoes([rec]);
ok(!ex.vazio && /Última execução/.test(ex.linhas[0]), 'resume a última execução', ex.linhas[0].slice(0, 90));
ok(ex.linhas.some(l => /cm\/s/.test(l)), 'inclui velocidade média');
// uma execução que falha: seguidor proporcional simples na pista de curvas e gaps
const roboF = R();
const simF = new c.Sim(roboF, core.PISTAS.curvas, core.exemplo('prop', roboF), { gravar: true });
while (!simF.fim && !simF.falha && simF.t < 60) simF.step(0.005);
const recF = c.criarRegistro(simF, { contexto: 'teste' });
ok(!!recF.resultado.falha, 'cenário de teste realmente falha', 'falha=' + recF.resultado.falha);
d = A.diagnosticar(ctx(R(), core.exemplo('prop'), [recF]));
ok(d.some(x => x.area === 'execucoes' && x.nivel === 'erro' && x.execucao === undefined && /falharam/.test(x.titulo)), 'falha recente aparece como erro', d.filter(x => x.area === 'execucoes').map(x => x.titulo).join(' | '));
ok(d.some(x => x.area === 'execucoes' && x.topico), 'falha aponta um conceito para estudar', d.filter(x => x.topico).map(x => x.topico).join());
r = A.responder('Analise minha última execução', ctx(R(), core.exemplo('prop'), [recF]));
ok(r.partes.some(p => p.t === 'achados' && p.lista.some(a => a.nivel === 'erro')), 'resposta traz o erro da execução');
// execuções "reais" importadas não são analisadas como simulação
const real = Object.assign({}, rec, { origem: 'real' });
ok(A.analisarExecucoes([real]).vazio, 'execução real não entra na análise do simulador');
// resumo para a IA contém só dados do projeto
const resumo = A.resumoContexto(ctx(R(), core.exemplo('prop'), [rec]));
ok(/Robô "/.test(resumo) && /Última execução/.test(resumo), 'resumo de contexto montado', resumo.length + ' caracteres');
console.log(falhas ? falhas + ' falha(s)' : 'tudo ok');
process.exit(falhas ? 1 : 0);
