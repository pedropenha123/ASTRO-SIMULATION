const t = require('./contexto.mjs');
let falhas = 0;
const ok = (c, m, extra) => { console.log((c ? 'ok   ' : 'FALHA ') + m + (c || extra === undefined ? '' : '  → ' + extra)); if (!c) falhas++; };
const { competicoes: C, core, clonar, REGRAS_PRESETS } = t;

ok(C.COMPETICOES.length === 4 && C.COMPETICOES.map(c => c.id).join() === 'obr,wro,fll,rcj', 'catálogo: OBR, WRO, FLL e RoboCupJunior');
ok(C.COMPETICOES.every(c => /^https:\/\//.test(c.fonte.url) && c.fonte.consultado && c.fonte.versao && c.tempoRodadaS >= 30 && c.tempoRodadaS <= 1800), 'catálogo: toda competição tem fonte com endereço, versão, data e tempo válido');
ok(C.COMPETICOES.every(c => c.itens.length >= 3 && c.itens.every(i => ['sim', 'parcial', 'nao'].includes(i.estado))), 'catálogo: itens com estado válido');
ok(C.COMPETICOES.filter(c => c.id !== 'obr').every(c => c.itens.some(i => i.estado === 'nao')), 'catálogo: cada competição de fora diz o que não é simulado');
ok(C.competicao('wro').tempoRodadaS === 120 && C.competicao('fll').tempoRodadaS === 150 && C.competicao('rcj').tempoRodadaS === 480 && C.competicao('obr').tempoRodadaS === REGRAS_PRESETS.obr2026.tempoMax, 'catálogo: tempos 120, 150, 480 e o da OBR vem do preset');
ok(C.competicao('inexistente').id === 'obr', 'catálogo: id desconhecido cai na OBR em vez de quebrar');

// conferência do robô
const robo = core.CHASSIS.bico.fazer();
const wro = C.conferirRobo(robo, C.competicao('wro'));
ok(wro.length === 4 && wro.filter(l => l.ok === null).length === 1 && wro.find(l => l.tema === 'Peso').valor === null, 'conferência WRO: largura, comprimento, altura e o peso como "conferir à mão"');
ok(wro.filter(l => l.ok !== null).every(l => typeof l.valor === 'number'), 'conferência WRO: medidas calculadas do robô');
const grande = clonar(robo); grande.chassi.pontos = [[-14, -16], [14, -16], [14, 16], [-14, 16]];
const gl = C.conferirRobo(grande, C.competicao('wro'));
ok(gl.find(l => /Largura/.test(l.tema)).ok === false && gl.find(l => /Comprimento/.test(l.tema)).ok === false, 'conferência WRO: robô de 28 × 32 cm passa do limite de 25 cm');
const alto = clonar(robo); alto.corpo = { altura: 31, largura: 10, comprimento: 10 };
ok(C.conferirRobo(alto, C.competicao('fll'))[0].ok === false, 'conferência FLL: corpo importado de 31 cm passa do limite de 30,5 cm');
ok(C.conferirRobo(robo, C.competicao('fll'))[0].ok === true, 'conferência FLL: robô padrão cabe');
ok(C.conferirRobo(robo, C.competicao('rcj')).length === 2, 'conferência RoboCupJunior: largura e altura da porta e do vão');

// tempo e arena
const r = C.regrasComTempo(REGRAS_PRESETS.padrao, C.competicao('wro'));
ok(r.tempoMax === 120 && r.bonusChegada === REGRAS_PRESETS.padrao.bonusChegada && /WRO/.test(r.nome), 'regras: só o tempo muda para o da competição');
ok(C.regrasComTempo(REGRAS_PRESETS.padrao, C.competicao('rcj')).tempoMax === 480, 'regras: RoboCupJunior 480 s');
ok(C.arenaDaCompeticao(C.competicao('rcj')) === null && C.arenaDaCompeticao(C.competicao('obr')) === null, 'arena: competições sem tapete próprio não criam arena');
const arena = C.arenaDaCompeticao(C.competicao('wro'));
ok(arena.cols === 8 && arena.rows === 4 && Object.keys(arena.celulas).length === 0 && arena.cenario.paredes === true, 'arena: tapete WRO de 8 × 4 ladrilhos, vazio e com paredes');
const proj = core.sanear({ robo, programa: { vars: [], funcs: [], main: [] }, pista: clonar(arena) });
ok(proj.pista.cols === 8 && proj.pista.rows === 4 && proj.pista.cenario.paredes, 'arena: o projeto aceita e guarda a arena');
// roda de verdade: sem rota, o simulador entra em cenário livre e o robô anda na arena
const sim = new t.Sim(clonar(robo), clonar(proj.pista), { vars: [], funcs: [], main: [] });
for (let i = 0; i < 200; i++) sim.step(0.005);
ok(Number.isFinite(sim.x) && sim.x >= 0 && sim.x <= 240 && sim.y >= 0 && sim.y <= 120, 'arena: o simulador roda na arena do tapete e o robô fica dentro dela', sim.x + ',' + sim.y);

if (falhas) { console.log('\n' + falhas + ' falha(s).'); process.exit(1); }
console.log('\nTodos os testes de competições passaram.');
