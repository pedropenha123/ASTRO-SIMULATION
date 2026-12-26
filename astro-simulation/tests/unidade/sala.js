const t = require('./contexto.mjs');
require('../auxiliares/banco-falso.js');
const { BancoFalso } = globalThis;
let falhas = 0;
const ok = (c, m, extra) => { console.log((c ? 'ok   ' : 'FALHA ') + m + (c || extra === undefined ? '' : '  → ' + extra)); if (!c) falhas++; };
const { sala: S, core, Sim, clonar, criarRegistro } = t;

(async () => {
  // ---------- PIN ----------
  let seq = [0, 899999, 123456, 4294967295];
  const pins = seq.map(n => S.novoPin(() => n));
  ok(pins.every(p => /^[1-9]\d{5}$/.test(p)), 'PIN: 6 dígitos, nunca começa com zero', pins.join(','));
  ok(pins[0] === '100000' && pins[1] === '999999', 'PIN: vai de 100000 a 999999', pins.join(','));
  ok(S.pinValido('123 456') && !S.pinValido('12345') && !S.pinValido('abc') && S.normalizarPin(' 12-34 56 ') === '123456', 'PIN: aceita espaço, recusa curto');
  ok(S.formatarPin('123456') === '123 456', 'PIN: formata em dois grupos');
  const pr = new Set(Array.from({ length: 500 }, () => S.novoPin())); ok(pr.size > 450, 'PIN: sorteio real varia', pr.size);

  // ---------- desafio ----------
  const desafioBruto = (extra = {}) => Object.assign({ titulo: 'Volta completa', descricao: 'Faça a volta sem sair da linha.', prazoMin: 40, rodadaS: 120, pista: clonar(core.PISTAS.volta), regras: clonar(t.REGRAS_PRESETS.obr2026), fisica: 'basica' }, extra);
  let r = S.normalizarDesafio(desafioBruto());
  ok(r.desafio && r.desafio.pista.nome === 'Sala: Volta completa', 'desafio: a pista recebe o nome do desafio', r.desafio && r.desafio.pista.nome);
  ok(r.desafio.regras.tempoMax === 120 && r.desafio.regras.checkpoints === true, 'desafio: a duração da rodada vira o tempo máximo das regras');
  ok(r.desafio.prazoMin === 40 && r.desafio.vistoria.modo === 'avisar', 'desafio: prazo e modo padrão da vistoria');
  const lim = S.normalizarDesafio(desafioBruto({ prazoMin: 99999, rodadaS: 1, titulo: '   ' })).desafio;
  ok(lim.prazoMin === 480 && lim.rodadaS === 30 && lim.titulo === 'Desafio da turma', 'desafio: limites e título padrão');
  ok(S.normalizarDesafio({ titulo: 'x' }).erro, 'desafio: sem pista é recusado');
  const itensPadrao = S.normalizarDesafio(desafioBruto({ vistoria: { itens: { alca: 'desligado', botao: 'lixo', pontos: 'obrigatorio' }, modo: 'bloquear', largMaxCm: 5, pontosMin: 50 } })).desafio.vistoria;
  ok(itensPadrao.itens.alca === 'desligado' && itensPadrao.itens.botao === 'obrigatorio' && itensPadrao.itens.pontos === 'obrigatorio', 'vistoria: nível válido vale, inválido volta ao padrão');
  ok(itensPadrao.modo === 'bloquear' && itensPadrao.largMaxCm === 8 && itensPadrao.pontosMin === 50, 'vistoria: modo, largura mínima de 8 cm e pontos mínimos');
  ok(S.ITENS_VISTORIA.length === new Set(S.ITENS_VISTORIA.map(i => i.id)).size && S.ITENS_VISTORIA.every(i => i.rotulo && i.dica && i.ref), 'itens: ids únicos, todos com rótulo, dica e referência');
  ok(S.ITENS_VISTORIA.filter(i => i.grupo === 'manual').every(i => i.ref.startsWith('Manual OBR 2026')), 'itens do manual citam o manual');

  // ---------- vistoria ----------
  const desafio = S.normalizarDesafio(desafioBruto()).desafio;
  const robo = core.CHASSIS.resgate.fazer(), prog = core.exemplo('prop', robo);
  const gravar = (rb, pg, des = desafio, maxT = 40) => {
    const sim = new Sim(rb, clonar(des.pista), pg, { gravar: true, regras: des.regras });
    while (!sim.fim && !sim.falha && sim.t < maxT) sim.step(0.005);
    return criarRegistro(sim, { contexto: 'pista', programaNome: 'Programa em blocos' });
  };
  const rec = gravar(robo, prog);
  const teste = S.resumoDoTeste(rec);
  ok(teste.pista === desafio.pista.nome && /^[0-9a-f]{8}$/.test(teste.assinaturaPrograma) && teste.assinaturaRobo === S.assinaturaDoRobo(robo), 'teste: resumo traz pista e assinaturas do robô e do programa');
  ok(teste.assinaturaPrograma === S.assinaturaDoPrograma(prog), 'a assinatura do programa na vistoria é a mesma do registro');
  const dossie = (extra = {}) => Object.assign({ robo, programa: prog, fonteProg: 'blocos', academia: { js: '', py: '' }, testes: [teste], declaracoes: {} }, extra);
  const decl = {}; for (const i of S.ITENS_VISTORIA) if (i.tipo === 'declaracao') decl[i.id] = true;
  let v = S.vistoriar(dossie({ declaracoes: decl }), desafio);
  ok(v.aprovado && v.faltamObrigatorios === 0, 'vistoria completa: aprovada', JSON.stringify(v.itens.filter(i => i.status === 'falta').map(i => i.id)));
  ok(v.testesAtuais === 1 && v.melhorPontos === teste.pontos, 'vistoria: conta os testes atuais e o melhor');
  ok(v.itens.find(i => i.id === 'laser').status !== 'falta', 'laser: vale declaração ou não se aplica');
  v = S.vistoriar(dossie(), desafio);
  const faltando = v.itens.filter(i => i.status === 'falta' && i.nivel === 'obrigatorio').map(i => i.id).sort();
  ok(!v.aprovado && ['autonomo', 'botao', 'protecao', 'semfio', 'semkit'].every(i => faltando.includes(i)), 'sem declarações: faltam os itens que só o aluno pode declarar', faltando.join(','));
  ok(S.resumoFaltas(v).includes('itens obrigatórios faltando'), 'frase do aviso: ' + S.resumoFaltas(v));
  // o robô sem alça
  const semAlca = clonar(robo); semAlca.pecas = semAlca.pecas.filter(p => p.tipo !== 'alca');
  v = S.vistoriar(dossie({ robo: semAlca, declaracoes: decl, testes: [] }), desafio);
  const faltas = v.itens.filter(i => i.status === 'falta').map(i => i.id);
  ok(faltas.includes('alca') && faltas.includes('teste'), 'sem alça e sem teste atual: os dois aparecem', faltas.join(','));
  ok(S.vistoriar(dossie({ robo: semAlca, declaracoes: decl }), desafio).itens.find(i => i.id === 'teste').status === 'falta', 'mudar o robô invalida o teste anterior');
  const progMudado = clonar(prog); progMudado.main.pop();
  ok(S.vistoriar(dossie({ programa: progMudado, declaracoes: decl }), desafio).itens.find(i => i.id === 'teste').status === 'falta', 'mudar o programa invalida o teste anterior');
  ok(S.vistoriar(dossie({ programa: { vars: [], funcs: [], main: [] }, declaracoes: decl }), desafio).itens.find(i => i.id === 'programa').status === 'falta', 'programa vazio é detectado');
  const outroDesafio = S.normalizarDesafio(desafioBruto({ titulo: 'Outro' })).desafio;
  ok(S.vistoriar(dossie({ declaracoes: decl }), outroDesafio).itens.find(i => i.id === 'teste').status === 'falta', 'teste em outra pista não vale');
  ok(S.vistoriar(dossie({ programa: { vars: [], funcs: [], main: [], js: '  ' }, fonteProg: 'js' }), desafio).itens.find(i => i.id === 'programa').status === 'falta', 'JavaScript em branco é programa vazio');
  const joga = S.vistoriar(dossie({ declaracoes: decl }), S.normalizarDesafio(desafioBruto({ vistoria: { itens: { alca: 'desligado', hub: 'desligado' }, pontosMin: 100000, largMaxCm: 8 } })).desafio);
  ok(!joga.itens.some(i => i.id === 'alca' || i.id === 'hub'), 'item desligado não aparece na vistoria');
  const larg = joga.itens.find(i => i.id === 'largura');
  ok(larg && larg.status === 'falta' && /8 cm/.test(larg.rotulo), 'limite de largura do professor vale', JSON.stringify(larg));
  const pt = S.vistoriar(dossie({ declaracoes: decl }), S.normalizarDesafio(desafioBruto({ vistoria: { itens: { pontos: 'obrigatorio' }, pontosMin: 100000 } })).desafio).itens.find(i => i.id === 'pontos');
  ok(pt && pt.status === 'falta', 'pontuação mínima não atingida falta');
  const comTracer = clonar(robo); comTracer.pecas.push(core.CHASSIS.resgate.fazer().pecas[0] && t.peca('tracer', 0, 6));
  ok(S.vistoriar(dossie({ robo: comTracer, declaracoes: decl }), desafio).itens.find(i => i.id === 'tracer').status === 'falta', 'Line Tracer pede confirmação (recomendado)');
  const comLaser = clonar(robo); if (!comLaser.pecas.some(p => p.tipo === 'ultra' && p.modelo === 'matrix')) comLaser.pecas.push(t.peca('ultra', 0, 6));
  const semDeclLaser = Object.assign({}, decl); delete semDeclLaser.laser;
  ok(S.vistoriar(dossie({ robo: comLaser, declaracoes: semDeclLaser }), desafio).itens.find(i => i.id === 'laser').status === 'falta', 'com laser MATRIX, falta declarar a classe do laser');

  // ---------- código do desafio ----------
  const codigo = await S.gerarCodigo({ pin: '123456', desafio });
  ok(/^ASTRO[01]\.[\w-]+$/.test(codigo) && codigo.length < 6000, 'código: texto curto e sem caracteres estranhos', codigo.length + ' caracteres');
  let lido = await S.lerCodigo(codigo.replace(/(.{40})/g, '$1\n  '));
  ok(lido.pin === '123456' && lido.desafio.titulo === desafio.titulo && lido.desafio.pista.nome === desafio.pista.nome, 'código: ida e volta, mesmo com quebras de linha');
  ok(JSON.stringify(lido.desafio.pista.celulas) === JSON.stringify(desafio.pista.celulas), 'código: a pista chega igual');
  ok((await S.lerCodigo(codigo.slice(0, -9))).erro, 'código cortado: erro claro');
  ok((await S.lerCodigo('olá')).erro && (await S.lerCodigo('')).erro, 'texto qualquer: erro claro');
  lido = await S.lerCodigo(JSON.stringify({ formato: 'astro-sala', versao: 1, pin: '654321', desafio }));
  ok(lido.pin === '654321', 'arquivo .astro-sala (JSON) também vale');
  ok((await S.lerCodigo(JSON.stringify({ formato: 'astro-sala', pin: '12', desafio }))).erro, 'PIN inválido no arquivo: erro');

  // ---------- relógio ----------
  ok(S.formatarRestante(0) === '0:00' && S.formatarRestante(65000) === '1:05' && S.formatarRestante(3725000) === '1:02:05' && S.formatarRestante(999) === '0:01', 'contagem regressiva: formato');
  ok(S.restanteMs(10000, 500, () => 9000) === 500 && S.restanteMs(10000, 0, () => 20000) === 0, 'restante nunca fica negativo');
  const resp = (date) => async () => ({ headers: { get: () => date } });
  let agora = Date.parse('2026-12-22T12:00:00Z');
  ok(await S.deslocamentoDoRelogio(resp('Tue, 22 Dec 2026 12:05:00 GMT'), () => agora) > 290000, 'relógio adiantado/atrasado em minutos é corrigido');
  ok(await S.deslocamentoDoRelogio(resp('Tue, 22 Dec 2026 12:00:00 GMT'), () => agora) === 0, 'diferença de menos de 1,5 s é ignorada');
  ok(await S.deslocamentoDoRelogio(async () => { throw new Error('sem rede'); }, () => agora) === 0 && await S.deslocamentoDoRelogio(null) === 0, 'sem rede: sem correção');

  // ---------- entrega ----------
  const entrega = S.montarEntrega({ pin: '123456', desafio, aluno: ' Ana ', dossie: dossie({ declaracoes: decl }), vistoria: S.vistoriar(dossie({ declaracoes: decl }), desafio), iniciouEm: 1000000, quando: 1000000 + 25 * 60000 });
  ok(entrega.aluno === 'Ana' && entrega.tempoGastoS === 1500 && entrega.vistoria.aprovado && entrega.testes.length === 1, 'entrega: nome, tempo gasto, vistoria e testes');
  ok(JSON.stringify(entrega).length < 120000, 'entrega: tamanho razoável', JSON.stringify(entrega).length);
  let le = S.lerEntrega(JSON.parse(JSON.stringify(entrega)));
  ok(le.entrega && le.selado === true, 'entrega: o selo confere');
  const adulterada = JSON.parse(JSON.stringify(entrega)); adulterada.testes[0].pontos += 100;
  ok(S.lerEntrega(adulterada).selado === false, 'entrega: edição depois de selada é percebida (só detecta erro, não é antifraude)');
  ok(S.lerEntrega({ formato: 'outra' }).erro && S.lerEntrega(null).erro && S.lerEntrega(Object.assign({}, entrega, { pin: '1' })).erro && S.lerEntrega(Object.assign({}, entrega, { aluno: ' ' })).erro, 'entrega inválida: erros claros');
  const proj = S.projetoDaEntrega(entrega, desafio);
  ok(proj.robo.pecas.length === robo.pecas.length && proj.pista.nome === desafio.pista.nome && proj.regras.tempoMax === 120, 'projeto da entrega abre como projeto normal, com a pista do desafio');
  ok(S.dossieDaEntrega(entrega).robo.pecas.length === robo.pecas.length, 'dossiê da entrega traz o robô');
  const entJs = S.montarEntrega({ pin: '123456', desafio, aluno: 'Bia', dossie: dossie({ programa: { vars: [], funcs: [], main: [], js: 'x' }, fonteProg: 'js', academia: { js: 'x', py: '', exercicios: { a: 'grande' } } }), vistoria: { faltamObrigatorios: 1, faltamRecomendados: 0, aprovado: false } });
  ok(entJs.projeto.academia.js === 'x' && !('exercicios' in entJs.projeto.academia), 'entrega leva só o código da Academia, sem exercícios');
  ok(S.dossieDaEntrega(entJs).programa.js === 'x', 'dossiê de entrega em JavaScript');

  // ---------- sala ao vivo: professor e aluno ----------
  const armazem = BancoFalso.armazemEmMemoria();
  const cl = (nivel, uid) => BancoFalso.criarBancoFalso(armazem, { nivel, uid });
  const memoria = () => { const m = {}; return { ler: k => m[k] === undefined ? null : JSON.parse(JSON.stringify(m[k])), gravar: (k, v) => { m[k] = JSON.parse(JSON.stringify(v)); }, apagar: k => { delete m[k]; }, _m: m }; };
  let relogio = 1_800_000_000_000;
  const agoraF = () => relogio;
  const espera = (ms = 5) => new Promise(r => setTimeout(r, ms));
  const profC = cl('admin', 'prof'), alunoC = cl('interact', 'u_ana'), alunoB = cl('interact', 'u_bia'), visitante = cl('view', 'u_x');
  const tProf = S.criarTransporteOnline(profC.db, profC.user);
  const prof = new S.SalaProfessor({ transporte: tProf, armazenar: memoria(), agora: agoraF, sorteio: () => 5 });
  let salaP = await prof.abrir(desafioBruto());
  ok(salaP.pin === '100005' && salaP.estado === 'espera', 'professor abre a sala com PIN e estado de espera', salaP.pin);
  ok(!!armazem.ler()['turma/100005'], 'a sala fica em turma/<PIN>');
  // PIN repetido: sorteio fixo → a segunda sala precisa de outro PIN
  let n = 0; const prof2 = new S.SalaProfessor({ transporte: tProf, armazenar: memoria(), agora: agoraF, sorteio: () => (n++ < 3 ? 5 : 77) });
  const sala2 = await prof2.abrir(desafioBruto({ titulo: 'Outra' }));
  ok(sala2.pin === '100077', 'PIN já usado por sala aberta: sorteia outro', sala2.pin);
  prof2.fechar();
  const aplicados = []; const restaurados = [];
  const montarAluno = (cliente, nome, mem = memoria(), pistaTeste) => {
    const tr = S.criarTransporteOnline(cliente.db, cliente.user);
    return new S.SalaAluno({ transporte: tr, armazenar: mem, agora: agoraF, aoMudar() {}, lerDossie: d => dossie({ declaracoes: d, testes: [pistaTeste ? Object.assign({}, teste, { pista: pistaTeste }) : teste] }), aplicar: d => { aplicados.push(nome + ':' + d.titulo); return { pista: 'antiga-' + nome }; }, restaurar: a => restaurados.push(a.pista) });
  };
  const ana = montarAluno(alunoC, 'Ana'), bia = montarAluno(alunoB, 'Bia');
  const rejeita = async (f) => { try { await f(); return null; } catch (e) { return e; } };
  ok((await rejeita(() => ana.entrarOnline('12', 'Ana'))).codigo === 'pin', 'aluno: PIN curto recusado');
  ok((await rejeita(() => ana.entrarOnline('100005', ' '))).codigo === 'nome', 'aluno: nome obrigatório');
  ok((await rejeita(() => ana.entrarOnline('999999', 'Ana'))).codigo === 'sem_sala', 'aluno: sala inexistente');
  await ana.entrarOnline('100 005', 'Ana'); await bia.entrarOnline('100005', 'Bia');
  await espera();
  let tab = prof.tabela();
  ok(tab.length === 2 && tab[0].nome === 'Ana' && tab[0].situacao === 'espera' && tab[1].nome === 'Bia', 'professor vê os dois alunos na espera, em ordem alfabética', JSON.stringify(tab.map(l => l.nome + ':' + l.situacao)));
  ok(!ana.ativo && ana.s.estadoSala === 'espera' && aplicados.length === 0, 'aluno espera: o desafio ainda não foi aplicado');
  ok((await rejeita(() => ana.entregar())).codigo === 'inativa', 'aluno não entrega antes do início');
  // isolamento: um aluno não lê o outro, nem escreve na turma
  const bruto = BancoFalso.criarBancoFalso(armazem, { nivel: 'interact', uid: 'u_ana' });
  ok((await bruto.db.doc('alunos/u_bia').get()).exists === false, 'regras: aluno não lê o documento de outro aluno');
  ok((await rejeita(() => bruto.db.doc('alunos/u_bia').set({ pin: '100005', nome: 'falso' }))).code === 'invalid_argument', 'regras: aluno não escreve no documento de outro');
  ok((await rejeita(() => bruto.db.doc('turma/100005').update({ estado: 'encerrada' }))).code === 'invalid_argument', 'regras: aluno não muda a sala');
  const eVis = await rejeita(() => S.criarTransporteOnline(visitante.db, visitante.user).entrar('u_x', { pin: '100005', nome: 'v' }));
  ok(eVis && eVis.codigo === 'sem_permissao', 'visitante só de leitura: mensagem pede acesso de Colaborador', eVis && eVis.message);
  const semId = { db: alunoC.db, user: { id: async () => null } };
  ok((await rejeita(() => new S.SalaAluno({ transporte: S.criarTransporteOnline(semId.db, semId.user), armazenar: memoria(), lerDossie() {}, aplicar() {}, restaurar() {} }).entrarOnline('100005', 'Z'))).codigo === 'sem_identidade', 'sem conta: mensagem manda usar o modo por arquivo');

  await prof.iniciar(); await espera();
  ok(prof.sala.estado === 'andamento' && prof.sala.fimPrevisto === relogio + 40 * 60000, 'início: estado, hora e fim previsto de 40 min');
  ok(ana.ativo && bia.ativo && aplicados.join() === 'Ana:Volta completa,Bia:Volta completa', 'início chega aos dois alunos e o desafio é aplicado uma vez', aplicados.join());
  ok(ana.restanteMs() === 40 * 60000, 'aluno vê 40 minutos', ana.restanteMs());
  await espera(); tab = prof.tabela();
  ok(tab.every(l => l.situacao === 'fazendo'), 'professor vê os dois fazendo', JSON.stringify(tab.map(l => l.situacao)));
  // entrega com pendência: aviso, sem enviar
  relogio += 10 * 60000;
  let res = await ana.entregar();
  ok(res.status === 'pendencias' && res.vistoria.faltamObrigatorios >= 5 && !ana.s.entrega, 'entrega com itens faltando: aviso e nada é enviado', res.status);
  ok(!armazem.ler()['alunos/u_ana/entregas/100005'], 'nada foi gravado no banco');
  for (const i of Object.keys(decl)) ana.declarar(i, true);
  res = await ana.entregar();
  ok(res.status === 'entregue' && res.vistoria.aprovado, 'depois de declarar tudo: entregue');
  await espera(20); tab = prof.tabela();
  const linhaAna = tab.find(l => l.nome === 'Ana');
  ok(linhaAna.situacao === 'entregue' && linhaAna.vistoria && linhaAna.vistoria.aprovado && linhaAna.tempoGastoS === 600 && linhaAna.noPrazo === true && linhaAna.selado === true, 'professor vê a entrega, refaz a vistoria e confere o selo', JSON.stringify(linhaAna));
  ok(linhaAna.melhorPontos === teste.pontos && linhaAna.testes === 1, 'professor vê o melhor teste (simulado)');
  // entrega forçada com pendência
  res = await bia.entregar(); ok(res.status === 'pendencias', 'Bia: aviso de pendências');
  res = await bia.entregar({ forcar: true });
  await espera(20);
  const linhaBia = prof.tabela().find(l => l.nome === 'Bia');
  ok(res.status === 'entregue' && linhaBia.vistoria && !linhaBia.vistoria.aprovado && linhaBia.vistoria.faltamObrigatorios >= 5, 'entregar mesmo assim: professor vê as pendências', linhaBia.vistoria && linhaBia.vistoria.faltamObrigatorios);
  ok(prof.csv().split('\n').length === 3 && prof.csv().includes('Ana,entregue') && /Bia,entregue,[^,]*,sim,600,nao,/.test(prof.csv()), 'CSV da turma: uma linha por aluno', prof.csv().split('\n')[2]);
  // modo bloquear
  const profB = new S.SalaProfessor({ transporte: tProf, armazenar: memoria(), agora: agoraF, sorteio: () => 9 });
  await profB.abrir(desafioBruto({ titulo: 'Rígido', vistoria: { modo: 'bloquear' } }));
  const cat = montarAluno(cl('interact', 'u_cat'), 'Cat'); await cat.entrarOnline('100009', 'Cat'); await profB.iniciar(); await espera();
  res = await cat.entregar(); ok(res.status === 'bloqueado', 'modo bloquear: não deixa entregar com item obrigatório faltando');
  ok((await cat.entregar({ forcar: true })).status === 'bloqueado', 'modo bloquear: "entregar mesmo assim" também não passa');
  // fim do prazo: entrega automática uma única vez
  relogio = profB.sala.fimPrevisto - 1500; ok((await cat.tick()) === 1500 && !cat.s.entrega, 'antes do fim: nada acontece');
  relogio = profB.sala.fimPrevisto + 10;
  await cat.tick(); await cat.tick(); await espera(20);
  ok(cat.s.entrega && cat.s.entrega.automatica && cat.s.entrega.pendencias >= 5, 'no fim do prazo entrega o que há, marcada como automática');
  const lc = profB.tabela().find(l => l.nome === 'Cat');
  ok(lc && lc.automatica && lc.vistoria && !lc.vistoria.aprovado && lc.noPrazo === true && lc.tempoGastoS === 2400, 'professor vê a entrega automática, feita no fim do prazo', JSON.stringify({ a: lc.automatica, p: lc.noPrazo, t: lc.tempoGastoS }));
  // quem entra depois do início já recebe o desafio; entregar 1 min depois do fim fica marcado como atrasado
  const edu = montarAluno(cl('interact', 'u_edu'), 'Edu', memoria(), 'Sala: Rígido'); await edu.entrarOnline('100009', 'Edu'); await espera();
  ok(edu.ativo && edu.restanteMs() === 0, 'quem entra com o prazo já vencido vê o tempo zerado');
  for (const i of Object.keys(decl)) edu.declarar(i, true);
  relogio = profB.sala.fimPrevisto + 60000; edu.autoTentada = true;
  ok((await edu.entregar()).status === 'entregue', 'entrega atrasada ainda é aceita enquanto a sala não encerrou'); await espera(20);
  const le2 = profB.tabela().find(l => l.nome === 'Edu');
  ok(le2.noPrazo === false && le2.vistoria.aprovado, 'professor vê a entrega atrasada', JSON.stringify({ p: le2.noPrazo }));
  // encerrar
  await profB.encerrar(); await espera();
  ok(cat.s.encerrada && /encerrou/.test(cat.s.motivo) && !cat.ativo, 'professor encerra: o aluno vê e não entrega mais');
  ok((await rejeita(() => cl('interact', 'u_dan') && montarAluno(cl('interact', 'u_dan'), 'Dan').entrarOnline('100009', 'Dan'))).codigo === 'encerrada', 'não entra em sala encerrada');
  // sair restaura
  ana.sair(); ok(restaurados.join() === 'antiga-Ana' && !ana.naSala, 'aluno que sai recupera a pista e as regras de antes');
  // retomar depois de recarregar
  const memB = memoria(); const bia2 = montarAluno(cl('interact', 'u_bia'), 'Bia2', memB);
  ok(bia2.retomar() === false, 'sem sessão guardada nada é retomado');
  const memAna = memoria(); const anaX = montarAluno(alunoC, 'AnaX', memAna); await anaX.entrarOnline('100005', 'Ana');
  const anaY = montarAluno(alunoC, 'AnaY', memAna); ok(anaY.retomar() && anaY.s.nome === 'Ana' && anaY.s.pin === '100005', 'recarregar a página volta à sala');
  // professor retoma
  const profR = new S.SalaProfessor({ transporte: tProf, armazenar: prof.armazenar, agora: agoraF });
  ok(await profR.retomar() && profR.sala.pin === '100005', 'professor retoma a sala depois de recarregar');
  prof.fechar(); ok(!prof.sala && prof.armazenar.ler('astro-simulation-sala-professor-v1') === null, 'fechar a tela limpa o guardado local');

  // ---------- sala por arquivo ----------
  const tArq = S.criarTransporteArquivo();
  const memProf = memoria();
  const profA = new S.SalaProfessor({ transporte: tArq, armazenar: memProf, agora: agoraF, sorteio: () => 42 });
  const salaA = await profA.abrir(desafioBruto({ titulo: 'Por arquivo' }));
  ok(salaA.pin === '100042' && salaA.estado === 'arquivo', 'sala por arquivo: PIN e estado');
  ok((await rejeita(() => profA.iniciar())).codigo === 'modo', 'por arquivo não há início central');
  const cod = await profA.codigo();
  const alunoArq = new S.SalaAluno({ transporte: null, armazenar: memoria(), agora: agoraF, aoMudar() {}, lerDossie: d => dossie({ declaracoes: d, testes: [Object.assign({}, teste, { pista: 'Sala: Por arquivo' })] }), aplicar() { return { pista: 'x' }; }, restaurar() {} });
  ok((await rejeita(() => alunoArq.entrarPorCodigo('lixo', 'Eva'))).codigo === 'codigo', 'aluno por arquivo: código ruim dá erro claro');
  await alunoArq.entrarPorCodigo(cod, 'Eva');
  ok(alunoArq.s.pin === '100042' && !alunoArq.ativo, 'aluno entra com o código, mas só começa ao clicar em começar');
  relogio += 1000; alunoArq.comecar();
  ok(alunoArq.ativo && alunoArq.restanteMs() === 40 * 60000, 'cada aluno começa o próprio prazo');
  relogio += 5 * 60000;
  for (const i of Object.keys(decl)) alunoArq.declarar(i, true);
  res = await alunoArq.entregar();
  ok(res.status === 'entregue' && typeof alunoArq.s.entrega.texto === 'string', 'por arquivo: a entrega vira texto para baixar');
  const imp = profA.importarEntrega(alunoArq.s.entrega.texto);
  ok(imp.aluno === 'Eva' && !imp.substituiu && imp.selado === true, 'professor importa o arquivo', JSON.stringify(imp));
  await espera(20);
  const ta = profA.tabela();
  ok(ta.length === 1 && ta[0].nome === 'Eva' && ta[0].vistoria && ta[0].vistoria.aprovado && ta[0].tempoGastoS === 300, 'tabela por arquivo com vistoria refeita', JSON.stringify(ta[0]));
  ok(profA.importarEntrega(alunoArq.s.entrega.texto).substituiu === true || profA.importarEntrega(alunoArq.s.entrega.texto).ignorada === false, 'reimportar a mesma entrega não duplica');
  ok(profA.tabela().length === 1, 'continua uma linha por aluno');
  ok(profA.importarEntrega('não é json').erro && profA.importarEntrega(JSON.stringify(Object.assign({}, JSON.parse(alunoArq.s.entrega.texto), { pin: '999999' }))).erro.includes('outra sala'), 'importação ruim ou de outra sala: erro claro');
  const velha = JSON.parse(alunoArq.s.entrega.texto); velha.entregueEm = '2020-01-01T00:00:00.000Z';
  ok(profA.importarEntrega(JSON.stringify(velha)).ignorada === true, 'entrega mais antiga do mesmo aluno é ignorada');
  const profA2 = new S.SalaProfessor({ transporte: S.criarTransporteArquivo(), armazenar: memProf, agora: agoraF });
  ok(await profA2.retomar() && profA2.tabela().length === 1, 'por arquivo: as entregas importadas sobrevivem ao recarregar');
  profA2.removerEntrega(profA2.tabela()[0].id); ok(profA2.tabela().length === 0, 'professor pode remover uma entrega importada');
  // entrega ilegível
  ok(S.erroDoBanco({ code: 'revoked' }).codigo === 'sem_conexao' && S.erroDoBanco({ code: 'quota_exceeded' }).codigo === 'limite' && S.erroDoBanco(new Error('x')).codigo === 'erro', 'erros do banco viram frases');
  ok(S.REGRAS_DB.some(r => r.path === 'alunos/{self}' && r.write === 'interact') && S.REGRAS_DB.find(r => r.path === 'turma').write === 'admin', 'regras do banco: aluno escreve só o próprio, professor a turma');

  console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTodos os testes da sala passaram.');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.log('FALHOU com exceção:', e.stack || e); process.exit(1); });
