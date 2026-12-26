const t = require('./contexto.mjs');
const M = require('../auxiliares/malhas.js');
let falhas = 0;
const ok = (c, m, extra) => { console.log((c ? 'ok   ' : 'FALHA ') + m + (c || extra === undefined ? '' : '  → ' + extra)); if (!c) falhas++; };
const { importacao: I, core, Sim, clonar, peca } = t;
const sanear = core.sanear;
const perto = (a, b, tol) => Math.abs(a - b) <= tol;
const erro = f => { try { f(); return null; } catch (e) { return e.message; } };
const caixaRobo = M.caixa(-8, -11, 0, 8, 11, 8);

// ---------- bytes ----------
const rle = Uint8Array.from([0, 0, 0, 0, 1, 1, 0, 3, 3, 3]);
ok(I.descomprimirRLE(I.comprimirRLE(rle), rle.length).every((x, i) => x === rle[i]), 'bytes: compressão por repetição volta igual');
const longo = new Uint8Array(1000);
ok(I.comprimirRLE(longo).length < 20 && I.descomprimirRLE(I.comprimirRLE(longo), 1000).every(x => x === 0), 'bytes: mil zeros cabem em poucos bytes');
ok(I.deBase64(I.paraBase64(Uint8Array.from([0, 255, 128, 7]))).join() === '0,255,128,7', 'bytes: Base64 de ida e volta');

// ---------- leitores ----------
let m = I.lerMalha('robo.stl', M.stlBinario(caixaRobo));
ok(m.formato === 'stl' && m.i.length === 36 && m.v.length === 108, 'STL binário: 12 triângulos', m.i.length);
m = I.lerMalha('robo.STL', M.stlTexto(caixaRobo));
ok(m.i.length === 36 && perto(I.extensoes(m.v).tam[0], 16, 1e-4), 'STL de texto: mesmas medidas');
ok(/inválido/i.test(erro(() => I.lerMalha('x.stl', new TextEncoder().encode('isto não é um STL')))), 'STL: recusa arquivo estranho');
const { v: iv, f: iff } = M.indexar(caixaRobo);
const cores8 = iv.map((_, i) => [i * 20 % 256, 100, 200]);
m = I.lerMalha('a.obj', M.objTexto(iv, iff, cores8));
ok(m.formato === 'obj' && m.c && m.c[0] === 0 && m.c[3] === 20 && m.c[5] === 200 && m.i.length === 36, 'OBJ: lê vértices, faces e cor nos vértices');
m = I.lerMalha('a.obj', M.objTexto(iv, iff, null, true));
ok(!m.c && m.i.length === 36 && m.i[0] === iff[0], 'OBJ: índices negativos e sem cor');
m = I.lerMalha('a.obj', new TextEncoder().encode('mtllib x.mtl\nv 0 0 0\nv 1 0 0\nv 1 1 0\nv 0 1 0\nusemtl m\nf 1 2 3 4\n'));
ok(m.i.length === 6 && /textura/i.test(m.avisos.join(' ')), 'OBJ: quadrilátero vira 2 triângulos e avisa da textura solta');
m = I.lerMalha('a.ply', M.plyTexto(iv, iff, cores8));
ok(m.formato === 'ply' && m.c && m.c[3] === 20 && m.i.length === 36, 'PLY de texto: vértices com cor');
m = I.lerMalha('a.ply', M.plyBinario(iv, iff, cores8, false));
ok(m.c && m.c[3] === 20 && perto(m.v[3], iv[1][0], 1e-4) && m.i.length === 36, 'PLY binário little-endian');
m = I.lerMalha('a.ply', M.plyBinario(iv, iff, null, true));
ok(!m.c && perto(m.v[3], iv[1][0], 1e-4) && m.i.length === 36, 'PLY binário big-endian, sem cor');
ok(/nuvem de pontos/i.test(erro(() => I.lerMalha('a.ply', new TextEncoder().encode('ply\nformat ascii 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nend_header\n1 2 3\n')))), 'PLY: nuvem de pontos sem faces recebe explicação');
// GLB: Y para cima e metros, nó com deslocamento
const emMetros = iv.map(q => [q[0] / 100, q[2] / 100, -q[1] / 100]);
m = I.lerMalha('a.glb', M.glb({ v: emMetros, f: iff, cores: cores8, noMatriz: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0.5, 0, 0, 1] }));
ok(m.formato === 'glb' && m.c && m.c[3] === 20 && perto(I.extensoes(m.v).min[0], 0.5 - 0.08, 1e-5), 'GLB: cor nos vértices e transformação do nó aplicada');
const tex = M.png(2, 2, Uint8Array.from([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255]));
m = I.lerMalha('a.glb', M.glb({ v: emMetros, f: iff, uv: iv.map((_, i) => [i / 8, 0.5]), imagemPng: tex }));
ok(m.imagem && m.imagem.mime === 'image/png' && m.imagem.bytes[1] === 80 && m.uv && m.uv.length === iv.length * 2, 'GLB: textura PNG embutida e coordenadas UV');
ok(/Draco/i.test(erro(() => I.lerMalha('a.glb', M.glb({ v: emMetros, f: iff, draco: true })))), 'GLB: recusa compressão Draco com explicação');
ok(/glTF/.test(erro(() => I.lerMalha('a.glb', new Uint8Array(40)))), 'GLB: recusa arquivo sem a marca glTF');
ok(I.formatoDe('scan', Uint8Array.from([103, 108, 84, 70, 2, 0, 0, 0])) === 'glb' && I.formatoDe('x.docx') === null, 'formato: reconhece pela marca quando falta a extensão');
ok(/Formato não reconhecido/.test(erro(() => I.lerMalha('foto.jpg', new Uint8Array(100)))), 'formato: recusa o que não é 3D');

// ---------- orientação e unidade ----------
const pt = (cima, p) => I.orientar({ v: Float32Array.from(p) }, { cima, unidade: 'cm' }).v.join();
ok(pt('z', [1, 2, 3]) === '1,2,3' && pt('y', [1, 3, -2]) === '1,2,3' && pt('-y', [1, -3, 2]) === '1,2,3' && pt('x', [3, 1, 2]) === '1,2,3' && pt('-x', [-3, 2, 1]) === '1,2,3' && pt('-z', [1, -2, -3]) === '1,2,3', 'orientação: os 6 eixos de cima levam ao mesmo ponto sem espelhar');
const g = I.orientar({ v: Float32Array.from([10, 0, 0]) }, { cima: 'z', unidade: 'cm', giro: 90 }).v;
ok(perto(g[0], 0, 1e-5) && perto(g[1], 10, 1e-5), 'orientação: giro de 90° leva o leste para o norte');
ok(I.orientar({ v: Float32Array.from([1, 0, 0]) }, { unidade: 'm' }).v[0] === 100 && perto(I.orientar({ v: Float32Array.from([220, 0, 0]) }, { unidade: 'mm' }).v[0], 22, 1e-4), 'unidade: metro e milímetro viram centímetro');
const robMm = I.lerMalha('r.stl', M.stlBinario(M.caixa(0, 0, 0, 220, 160, 80)));
ok(I.sugerir(robMm, 'robo').unidade === 'mm' && I.sugerir(robMm, 'robo').cima === 'z', 'sugestão: robô de 220 mm é lido como milímetros');
const pistaMm = I.lerMalha('p.stl', M.stlBinario(M.caixa(0, 0, 0, 2000, 1500, 30)));
ok(I.sugerir(pistaMm, 'pista').unidade === 'mm', 'sugestão: pista de 2000 unidades é lida como milímetros');
const pista120 = { v: Float32Array.from([0, 0, 0, 120, 90, 8]), formato: 'ply' };
ok(I.sugerir(pista120, 'pista').unidade === 'cm', 'sugestão: pista de 120 × 90 não é confundida com polegadas');
const pistaGlb = I.lerMalha('p.glb', M.glb({ v: [[0, 0, 0], [2, 0, 0], [2, 0.02, -1.5], [0, 0.02, -1.5]], f: [0, 1, 2, 0, 2, 3] }));
ok(I.sugerir(pistaGlb, 'pista').unidade === 'm' && I.sugerir(pistaGlb, 'pista').cima === 'y', 'sugestão: GLB é em metros e com Y para cima');

// ---------- pista: de malha para mapa ----------
const pm = M.pistaMalha();
const cp = I.lerMalha('p.ply', M.plyBinario(pm.v, pm.f, pm.cores, false));
const r = I.converterPista(I.orientar(cp, { cima: 'z', unidade: 'cm' }) && { v: I.orientar(cp, { cima: 'z', unidade: 'cm' }).v, i: cp.i, c: cp.c, uv: null, textura: null }, { nome: 'Pista de teste' });
const P = r.pista;
ok(P.cols === 4 && P.rows === 3 && P.malha && Object.keys(P.celulas).length === 0, 'pista: 120 × 90 cm viram 4 × 3 ladrilhos, sem ladrilhos prontos', P.cols + 'x' + P.rows);
ok(I.corEm(P, 50, 45) === 'preto' && I.corEm(P, 50, 30) === 'branco' && I.corEm(P, 64, 54) === 'verde' && I.corEm(P, 64, 70) === 'branco', 'pista: o sensor de cor lê preto na fita, verde no marcador e branco no piso');
ok(perto(r.resumo.preto, 2 * 120 / (120 * 90), 0.006) && perto(r.resumo.verde, 64 / (120 * 90), 0.004), 'pista: proporção de preto e de verde bate com o desenho', r.resumo.preto.toFixed(4) + ' ' + r.resumo.verde.toFixed(4));
ok(perto(I.alturaMalha(P.malha, 90, 20), 4, 0.5) && perto(I.alturaMalha(P.malha, 105, 20), 8, 0.4) && perto(I.alturaMalha(P.malha, 30, 70), 0, 0.2), 'pista: altura do relevo no meio da rampa, no topo e no chão', [90, 105, 30].map(x => I.alturaMalha(P.malha, x, x === 30 ? 70 : 20).toFixed(2)).join(' '));
const rv = I.relevoEm(P, 90, 20, 1, 0), rv2 = I.relevoEm(P, 90, 20, -1, 0), rv3 = I.relevoEm(P, 90, 20, 0, 1);
ok(perto(rv.tan, 0.4, 0.06) && perto(rv2.tan, -0.4, 0.06) && Math.abs(rv3.tan) < 0.05, 'pista: inclinação da rampa é +0,4 para o leste, -0,4 para o oeste e 0 de lado', rv.tan.toFixed(3) + ' ' + rv2.tan.toFixed(3) + ' ' + rv3.tan.toFixed(3));
ok(Math.abs(I.alturaMalha(P.malha, 11, 20)) < 1, 'pista: a parede não vira morro no relevo');
const ob = P.cenario.obstaculos, dentro = (x, y) => ob.some(o => x >= o.x - 0.01 && x <= o.x + o.w + 0.01 && y >= o.y - 0.01 && y <= o.y + o.h + 0.01);
ok(ob.length >= 1 && ob.length <= 3 && dentro(11, 20) && dentro(11, 12) && !dentro(40, 20) && !dentro(90, 20), 'pista: a parede de 2 × 20 cm vira obstáculo e a rampa não', JSON.stringify(ob));
ok(perto(I.distLinha(P, 50, 40), 4, 1) && I.distLinha(P, 50, 45) < 1, 'pista: distância até a fita no mapa');
// o projeto guarda e relê a pista
const robo = core.CHASSIS.bico.fazer();
const proj = sanear({ robo, programa: { vars: [], funcs: [], main: [] }, pista: clonar(P) });
ok(proj.pista.malha && proj.pista.malha.nx === 120 && proj.pista.cols === 4 && proj.pista.cenario.obstaculos.length === ob.length, 'projeto: a pista importada sobrevive ao salvar e abrir');
const ruim = clonar(P); ruim.malha.z = '###';
ok(!sanear({ robo, programa: { vars: [], funcs: [], main: [] }, pista: ruim }).pista.malha, 'projeto: mapa com dados estragados é descartado em vez de quebrar');
const grande = clonar(P); grande.cols = 50; grande.rows = 50;
ok(sanear({ robo, programa: { vars: [], funcs: [], main: [] }, pista: grande }).pista.cols === 4 || !sanear({ robo, programa: { vars: [], funcs: [], main: [] }, pista: grande }).pista.malha, 'projeto: tamanho que não combina com o mapa não passa');
// no simulador
const sim = new Sim(robo, proj.pista, { vars: [], funcs: [], main: [] }, { livre: true });
ok(Math.abs(sim.x - P.cenario.partida.x) < 1e-9 && sim.obstaculos.length === ob.length, 'simulador: nasce na partida do cenário e conhece os obstáculos do mapa');
sim.x = 80; sim.y = 20; sim.th = Math.PI / 2; sim.step(0.01);
ok(sim.z > 0.5 && sim.incl > 12 && sim.incl < 28, 'simulador: de frente para a rampa o robô sobe e a inclinação aparece', sim.z.toFixed(2) + ' ' + sim.incl.toFixed(1));
sim.x = 20; sim.y = 70; sim.step(0.01);
ok(Math.abs(sim.z) < 0.3 && Math.abs(sim.incl) < 3, 'simulador: no plano não há altura nem inclinação');
sim.x = 50; sim.y = 45; sim.th = 0; sim.programaFim = true;
const sensor = Object.values(sim.g.cor)[0];
ok(sim.corSensor({ x: 0, y: 0 }) === 'preto', 'simulador: o centro do robô sobre a fita lê preto');
// andar contra a parede para na colisão
const prog = { vars: [], funcs: [], main: [] };
const s2 = new Sim(robo, proj.pista, prog, { livre: true });
s2.x = 40; s2.y = 20; s2.th = -Math.PI / 2;             // virado para o oeste, a parede fica em X 10-12
s2.vl = s2.vr = 30; s2.al = s2.ar = 100;
for (let k = 0; k < 600 && !s2.colisoes; k++) { s2.vl = s2.vr = 30; s2.step(0.01); }
ok(s2.colisoes >= 1 && s2.x > 12, 'simulador: o robô bate na parede escaneada e não atravessa', s2.colisoes + ' x=' + s2.x.toFixed(1));

// ---------- limiar de cor e erros ----------
const rast = I.rasterizar({ v: I.orientar(cp, { cima: 'z' }).v, i: cp.i, c: cp.c, uv: null, textura: null }, {});
const escuro = I.montarPista(rast, { limiarPreto: 0.05 }).resumo.preto, claro = I.montarPista(rast, { limiarPreto: 0.6 }).resumo.preto;
ok(claro >= escuro && I.classificarCor(10, 10, 10) === 1 && I.classificarCor(250, 250, 250) === 0 && I.classificarCor(20, 170, 80) === 2 && I.classificarCor(220, 40, 30) === 3, 'cor: limiar do preto muda o resultado e o verde e o vermelho são reconhecidos');
const semCor = I.converterPista({ v: I.orientar(I.lerMalha('p.stl', M.stlBinario(M.caixa(0, 0, 0, 120, 90, 1))), { cima: 'z' }).v, i: Uint32Array.from({ length: 36 }, (_, k) => k), c: null, uv: null, textura: null });
ok(/não tem cor/.test(semCor.avisos.join(' ')) && semCor.resumo.preto === 0 && !semCor.resumo.comCor, 'pista sem cor: avisa que só o relevo vale');
ok(/máximo/.test(erro(() => I.converterPista({ v: I.orientar(I.lerMalha('p.stl', M.stlBinario(M.caixa(0, 0, 0, 500, 90, 1))), { cima: 'z' }).v, i: Uint32Array.from({ length: 36 }, (_, k) => k), c: null, uv: null }))), 'pista maior que 420 cm: recusa e explica');
ok(/tem só/.test(erro(() => I.converterPista({ v: I.orientar(I.lerMalha('p.stl', M.stlBinario(M.caixa(0, 0, 0, 15, 15, 1))), { cima: 'z' }).v, i: Uint32Array.from({ length: 36 }, (_, k) => k), c: null, uv: null }))), 'pista menor que 30 cm: recusa e pede conferir a unidade');
// textura: piso de 2 triângulos pintado com a mesma linha e o mesmo verde
const W = 240, Hh = 180, px = new Uint8Array(W * Hh * 4);
for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const c = M.corDe(x / 2 + 0.25, y / 2 + 0.25); px.set([...c, 255], (y * W + x) * 4); }
const quadV = [[0, 0, 0], [1.2, 0, 0], [1.2, 0, -0.9], [0, 0, -0.9]], quadUV = [[0, 1], [1, 1], [1, 0], [0, 0]];
// canto (0,0) da pista é o NW; no GLB, norte é -Z; a imagem tem o norte em cima (v = 0)
const gm = I.lerMalha('t.glb', M.glb({ v: quadV.map(([x, y, z]) => [x, y, z]), f: [0, 1, 2, 0, 2, 3], uv: [[0, 1], [1, 1], [1, 0], [0, 0]], imagemPng: M.png(W, Hh, px) }));
const dec = M.lerPNG(gm.imagem.bytes);
ok(dec.w === 240 && dec.h === 180, 'textura: o PNG embutido volta com o tamanho certo');
const o2 = I.orientar(gm, { cima: 'y', unidade: 'm' });
const rt = I.converterPista({ v: o2.v, i: gm.i, c: null, uv: gm.uv, textura: dec });
ok(rt.resumo.comCor && I.corEm(rt.pista, 50, 45) === 'preto' && I.corEm(rt.pista, 64, 54) === 'verde' && I.corEm(rt.pista, 50, 20) === 'branco', 'textura: a cor vem da imagem e cai no lugar certo da pista', [I.corEm(rt.pista, 50, 45), I.corEm(rt.pista, 64, 54), I.corEm(rt.pista, 50, 20)].join());

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTodos os testes de importação passaram.');
process.exit(falhas ? 1 : 0);
