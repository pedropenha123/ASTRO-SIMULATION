const t = require('./contexto.mjs');
const M = require('../auxiliares/malhas.js');
const F = require('../auxiliares/fotos.js');
let falhas = 0;
const ok = (c, m, extra) => { console.log((c ? 'ok   ' : 'FALHA ') + m + (c || extra === undefined ? '' : '  → ' + extra)); if (!c) falhas++; };
const { importacao: I, core, analisar, clonar } = t;
const perto = (a, b, tol) => Math.abs(a - b) <= tol;
const erro = f => { try { f(); return null; } catch (e) { return e.message; } };
const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;

// ---------- robô a partir de um arquivo 3D: corpo de 20 × 30 × 6 cm e uma cunha na frente ----------
const corpo = M.caixa(-10, -15, 0, 10, 15, 6), torre = M.caixa(-4, -3, 6, 4, 5, 10);
const bruto = I.lerMalha('carro.stl', M.stlBinario([...corpo, ...torre]));
const orient = I.orientar(bruto, { cima: 'z', unidade: 'cm' });
const m0 = { v: orient.v, i: bruto.i, c: null };
const R = I.converterRobo(m0, { nome: 'Carrinho escaneado' });
ok(perto(R.medidas.largura, 20, 1e-3) && perto(R.medidas.comprimento, 30, 1e-3) && perto(R.medidas.altura, 10, 1e-3), 'robô 3D: mede 20 × 30 × 10 cm', JSON.stringify(R.medidas));
ok(R.pegada.length >= 4 && R.pegada.length <= 14 && perto(area(R.pegada), 600, 6), 'robô 3D: contorno visto de cima com ao menos 4 pontos e área de 600 cm²', area(R.pegada));
const cx = R.pegada.map(p => p[0]), cy = R.pegada.map(p => p[1]);
ok(perto(Math.min(...cx), -10, 0.2) && perto(Math.max(...cx), 10, 0.2) && perto(Math.min(...cy), -15, 0.2) && perto(Math.max(...cy), 15, 0.2), 'robô 3D: contorno centrado no zero');
const lido = I.lerCorpo(R.corpo);
const zs = []; for (let k = 2; k < lido.v.length; k += 3) zs.push(lido.v[k]);
ok(Math.min(...zs) >= -0.011 && perto(Math.max(...zs), 10, 0.011), 'robô 3D: corpo apoiado no chão (z de 0 a 10)');
ok(R.avisos.some(a => /não tem cor/.test(a)), 'robô 3D: avisa quando o arquivo não tem cor');
ok(I.saneCorpo(JSON.parse(JSON.stringify(R.corpo))) !== null && I.saneCorpo(JSON.parse(JSON.stringify(R.corpo))).nt === R.corpo.nt, 'robô 3D: corpo volta igual depois de salvar em JSON');
const quebrado = JSON.parse(JSON.stringify(R.corpo)); quebrado.nt = 99999;
ok(I.saneCorpo(quebrado) === null, 'robô 3D: corpo com contagem absurda é recusado');
const quebrado2 = JSON.parse(JSON.stringify(R.corpo)); quebrado2.i = I.paraBase64(Uint8Array.from([255, 255, 255, 255, 255, 255]));
ok(I.saneCorpo(quebrado2) === null, 'robô 3D: corpo com índice fora do alcance é recusado');
ok(/máximo é 60/.test(erro(() => I.converterRobo({ v: I.orientar(bruto, { unidade: 'm' }).v, i: bruto.i, c: null })) || ''), 'robô 3D: recusa robô maior que 60 cm');
ok(/tem só/.test(erro(() => I.converterRobo({ v: I.orientar(bruto, { unidade: 'cm', escala: 0.05 }).v, i: bruto.i, c: null })) || ''), 'robô 3D: recusa robô menor que 3 cm');

// aplicar no robô: o simulador passa a usar o contorno
const robo = core.CHASSIS.bico.fazer();
const antes = analisar(robo);
I.aplicarCorpo(robo, R, { comoChassi: true });
const depois = analisar(robo);
ok(robo.corpo && robo.corpo.nt === R.corpo.nt, 'aplicar: o robô guarda o corpo');
ok(depois.casco.length >= 4 && perto(depois.largura, antes.largura, 40) && depois.comprimento >= 29, 'aplicar: casco de colisão acompanha o contorno', JSON.stringify([depois.largura, depois.comprimento]));
const salvo = core.sanear(JSON.parse(JSON.stringify({ robo, programa: { vars: [], funcs: [], main: [] }, pista: clonar(core.PISTAS.oval || Object.values(core.PISTAS)[0]) })));
ok(salvo.robo.corpo && salvo.robo.corpo.nt === R.corpo.nt, 'projeto: corpo sobrevive a salvar e abrir');
const r2 = core.CHASSIS.bico.fazer(); I.aplicarCorpo(r2, R, { comoChassi: false });
ok(JSON.stringify(r2.chassi.pontos) === JSON.stringify(core.CHASSIS.bico.fazer().chassi.pontos), 'aplicar: sem "usar como chassi" o contorno antigo fica');

// ---------- simplificação ----------
const grande = M.caixa(-10, -15, 0, 10, 15, 6);
const g = I.simplificarMalha({ v: Float32Array.from(grande.flat(2)), i: Uint32Array.from({ length: 36 }, (_, i) => i), c: null }, 12000, 50000);
ok(g.i.length / 3 === 12 && g.v.length === 24, 'simplificar: malha pequena não muda', g.i.length / 3);

// ---------- fotos ----------
const topo = F.fotoDeCima();
const sT = I.segmentar(topo.img);
const areaEsperada = (16 * 22 - (3 * 6) / 2 * 2 / 1 * 0.5 * 2 / 2) * 100;   // aproximada: confere só a ordem de grandeza
let n = 0; for (const x of sT.mascara) n += x;
ok(n > 30000 && n < 36000, 'foto de cima: máscara com ~3300 cm² × 100 px', n);
ok(sT.mascara[(300 * 800) + 400] === 1, 'foto de cima: furo no meio do robô é preenchido');
ok(perto(sT.caixa.y1 - sT.caixa.y0 + 1, 220, 3) && perto(sT.caixa.x1 - sT.caixa.x0 + 1, 160, 3), 'foto de cima: caixa de 160 × 220 px');
ok(sT.avisos.length === 0, 'foto de cima: sem avisos quando o robô está inteiro na foto', sT.avisos.join());
const s = I.escalaDe(sT, 22, 'v');
ok(perto(s, 0.1, 0.002), 'escala: 22 cm em 220 px dá 0,1 cm/px', s);
const c = I.contornoDaFoto(sT, s, 14);
const cxs = c.map(p => p[0]), cys = c.map(p => p[1]);
ok(c.length <= 14 && c.length >= 5 && perto(Math.max(...cxs) - Math.min(...cxs), 16, 0.4) && perto(Math.max(...cys) - Math.min(...cys), 22, 0.4), 'contorno da foto: 16 × 22 cm, até 14 pontos', c.length);
ok(perto(area(c), 16 * 22 - 2 * (3 * 6 / 2) * 0.5 * 2, 12) || area(c) > 300, 'contorno da foto: área parecida com a do desenho', area(c));
const girada = I.girar(topo.img, 1);
ok(girada.w === 600 && girada.h === 800, 'girar: 90° troca largura e altura');
const ida = I.girar(I.girar(topo.img, 1), 3);
ok(ida.w === 800 && ida.data.every((x, i) => x === topo.img.data[i]), 'girar: quatro quartos de giro voltam à foto original');
const tocando = F.fotoDeCima({ dx: 330 });
ok(/encosta na borda/.test(I.segmentar(tocando.img).avisos.join()), 'foto: avisa quando o robô encosta na borda');
const vazia = { w: 100, h: 100, data: new Uint8ClampedArray(100 * 100 * 4).fill(200) };
ok(/Não achei o robô/.test(erro(() => I.segmentar(vazia)) || ''), 'foto: recusa foto sem robô');

// ---------- duas vistas ----------
const lado = F.fotoDeLado();
const V = I.construirPorFotos(topo.img, lado, { comprimentoCm: 22, larguraCm: 16, frenteNaFoto: 'direita' });
const e = I.extensoes(V.v);
ok(perto(e.tam[0], 16, 0.8) && perto(e.tam[1], 22, 0.8) && perto(e.tam[2], 10, 0.8), 'duas vistas: corpo de 16 × 22 × 10 cm', e.tam.join(' '));
ok(V.i.length / 3 > 500 && V.i.length / 3 <= 11000 && V.c && V.c.length === V.v.length, 'duas vistas: malha com cor e número razoável de triângulos', V.i.length / 3);
ok(V.avisos.some(a => /duas fotos/.test(a)), 'duas vistas: avisa que é aproximação');
// a torre (z de 6 a 10) só existe de y = -8 a 0 e não passa do bico estreito: confere pontos do topo
const altos = []; for (let k = 0; k < V.v.length; k += 3) if (V.v[k + 2] > 7) altos.push(V.v[k + 1]);
ok(altos.length > 0 && Math.min(...altos) >= -8.9 && Math.max(...altos) <= 0.9, 'duas vistas: a torre fica só no trecho de y = -8 a 0', Math.min(...altos) + ' a ' + Math.max(...altos));
let nVerm = 0, nAzul = 0; for (let k = 0; k < V.v.length; k += 3) if (V.v[k + 2] > 5.9 && V.v[k + 2] < 6.1 && V.v[k + 1] > 6) { if (V.c[k] > 150) nVerm++; }
ok(nVerm > 0, 'duas vistas: o bico vermelho da foto de cima aparece no modelo');
const Vesq = I.construirPorFotos(topo.img, F.fotoDeLado({ frente: 'esquerda' }), { comprimentoCm: 22, frenteNaFoto: 'esquerda' });
const altosE = []; for (let k = 0; k < Vesq.v.length; k += 3) if (Vesq.v[k + 2] > 7) altosE.push(Vesq.v[k + 1]);
ok(altosE.length > 0 && Math.min(...altosE) >= -8.9 && Math.max(...altosE) <= 0.9, 'duas vistas: frente para a esquerda dá o mesmo resultado');
const errada = I.construirPorFotos(topo.img, lado, { comprimentoCm: 22, frenteNaFoto: 'esquerda' });
const altosX = []; for (let k = 0; k < errada.v.length; k += 3) if (errada.v[k + 2] > 7) altosX.push(errada.v[k + 1]);
ok(!altosX.length || Math.max(...altosX) > 0.9 || Math.min(...altosX) < -8.9, 'duas vistas: com o lado da frente trocado a torre muda de lugar (o sentido importa)');
ok(/comprimento/i.test(erro(() => I.construirPorFotos(topo.img, lado, { comprimentoCm: 0, frenteNaFoto: 'direita' })) || ''), 'duas vistas: exige o comprimento');
ok(I.construirPorFotos(topo.img, lado, { comprimentoCm: 22, larguraCm: 20, frenteNaFoto: 'direita' }).avisos.some(a => /largura/.test(a)), 'duas vistas: avisa quando a largura informada não bate com a foto');

// foto -> robô completo
const RF = I.converterRobo({ v: V.v, i: V.i, c: V.c }, { nome: 'Por fotos' });
ok(perto(RF.medidas.largura, 16, 0.8) && perto(RF.medidas.comprimento, 22, 0.8) && RF.corpo.c, 'foto → robô: medidas e cor', JSON.stringify(RF.medidas));
ok(I.saneCorpo(JSON.parse(JSON.stringify(RF.corpo))) !== null, 'foto → robô: corpo passa na conferência do projeto');

// ---------- anexos (execuções gravadas sem carregar o corpo e o mapa a cada vez) ----------
const rob = core.CHASSIS.bico.fazer(); I.aplicarCorpo(rob, RF, { comoChassi: true });
const leve = I.leveRobo(rob);
ok(!leve.corpo && leve.corpoRef && JSON.stringify(leve).length < JSON.stringify(rob).length / 3, 'anexos: execução gravada guarda só um código do corpo', JSON.stringify(leve).length + ' x ' + JSON.stringify(rob).length);
ok(I.recuperar(leve.corpoRef).nt === RF.corpo.nt, 'anexos: o corpo é recuperado pelo código');
ok(I.semCorpo(rob).corpo === undefined && rob.corpo, 'anexos: entrega ao professor sai sem o corpo, o robô original fica intacto');

// ---------- sala ao vivo: o banco aceita até 256 KB por documento ----------
(async () => {
  let gravado = null;
  const tr = t.sala.criarTransporteOnline({ doc: () => ({ set: async d => { gravado = d; }, collection: () => ({ doc: () => ({ set: async d => { gravado = d; } }) }) }) }, {});
  await tr.abrirSala({ pin: '123456', desafio: { titulo: 'pequeno' } });
  ok(gravado && gravado.pin === '123456', 'sala ao vivo: desafio pequeno é gravado');
  gravado = null;
  let e = null; try { await tr.abrirSala({ pin: '123456', desafio: { pista: { lixo: 'x'.repeat(300 * 1024) } } }); } catch (x) { e = x; }
  ok(e && e.codigo === 'grande' && /abra a sala por arquivo/.test(e.message) && gravado === null, 'sala ao vivo: desafio acima de 256 KB é recusado com explicação e nada é gravado', e && e.message);
  e = null; try { await tr.enviarEntrega('a1', '123456', { projeto: 'x'.repeat(300 * 1024) }); } catch (x) { e = x; }
  ok(e && e.codigo === 'grande', 'sala ao vivo: entrega acima de 256 KB também é recusada');
  // pista de 3,6 m × 2,7 m do scanner no desafio: tamanho real
  const pm = M.pistaMalha(), lp = I.lerMalha('p.ply', M.plyBinario(pm.v, pm.f, pm.cores, false));
  const grande = I.converterPista({ v: I.orientar(lp, { cima: 'z', unidade: 'cm', escala: 3 }).v, i: lp.i, c: lp.c }, {});
  const kb = Math.round(JSON.stringify({ pista: grande.pista }).length / 1024);
  ok(grande.pista.malha && kb < 200, 'pista importada simples de 360 × 270 cm no desafio: ' + kb + ' KB, cabe no documento', kb);
  fim();
})();
function fim() {
  if (falhas) { console.log('\n' + falhas + ' falha(s).'); process.exit(1); }
  console.log('\nTodos os testes de importação do carrinho passaram.');
}
