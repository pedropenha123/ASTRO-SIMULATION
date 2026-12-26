const t = require('./contexto.mjs');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { spawnSync } = require('node:child_process');
let falhas = 0;
const ok = (c, m, extra) => { console.log((c ? 'ok   ' : 'FALHA ') + m + (c || extra === undefined ? '' : '  → ' + extra)); if (!c) falhas++; };
const { core, Sim, clonar, criarRegistro, PDF, larguraTexto, relatorioDesempenhoPDF, relatorioComparacaoPDF } = t;
const bin = b => Buffer.from(b).toString('latin1');
/* texto de todas as chamadas "(...) Tj" do PDF, com os escapes desfeitos, em uma linha só (as frases quebradas em várias linhas se juntam) */
const txt = b => (bin(b).match(/\((?:\\.|[^\\)])*\) Tj/g) || []).map(m => m.slice(1, -4).replace(/\\([0-7]{3})/g, (_, o) => String.fromCharCode(parseInt(o, 8))).replace(/\\(.)/g, '$1')).join(' ').replace(/\s+/g, ' ');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'astro-pdf-'));

// 1) medidas de texto das fontes padrão (Helvetica): H e l o = 722 + 556 + 222 + 222 + 556
ok(Math.abs(larguraTexto('Hello', 10) - 22.78) < 1e-9, 'largura de "Hello" em Helvetica 10 pt = 22,78');
ok(Math.abs(larguraTexto('Hello', 10, 'B') - (722 + 556 + 278 + 278 + 611) / 100) < 1e-9, 'largura em negrito');
ok(Math.abs(larguraTexto('1234', 10, 'M') - 24) < 1e-9, 'Courier tem 600 por caractere');
ok(Math.abs(larguraTexto('ação', 10) - larguraTexto('acao', 10)) < 1e-9, 'letra acentuada mede como a letra base');

// 2) estrutura do arquivo: cabeçalho, tabela xref com os deslocamentos certos, fim
const p = new PDF({ titulo: 'Teste ção', autor: 'Eu', criador: 'Astro', data: new Date(2026, 11, 20, 10, 30, 5) });
p.novaPagina();
p.texto(50, 60, 'Acentuação (ç ã é õ), parênteses \\ barra • – “aspas” − ≥', { tam: 12 });
p.linha(10, 10, 100, 100); p.retangulo(20, 20, 40, 30, { fundo: '#ff0000', borda: '#000000' }); p.polilinha([[0, 0], [10, 20], [30, 10]]);
p.novaPagina(); p.texto(50, 60, 'Segunda página');
const bytes = p.bytes((i, n, q) => q.texto(300, 800, 'Página ' + i + ' de ' + n, { tam: 8, alinhar: 'c' }));
const s = bin(bytes);
ok(bytes instanceof Uint8Array && s.startsWith('%PDF-1.4\n') && s.trimEnd().endsWith('%%EOF'), 'cabeçalho %PDF-1.4 e terminador %%EOF');
const sx = +/startxref\n(\d+)\n/.exec(s)[1];
ok(s.slice(sx, sx + 4) === 'xref', 'startxref aponta para a tabela xref');
const lin = s.slice(sx).split('\n').slice(2).filter(l => /^\d{10} \d{5} [nf] $/.test(l));
ok(lin.length >= 8, 'tabela xref com ' + lin.length + ' entradas');
let desl = true;
lin.slice(1).forEach((l, i) => { const o = +l.slice(0, 10); if (!s.slice(o).startsWith((i + 1) + ' 0 obj')) desl = false; });
ok(desl, 'cada deslocamento da xref cai no início do objeto certo');
ok(/\/Count 2/.test(s) && (s.match(/\/Type \/Page /g) || []).length === 2, 'duas páginas');
ok(/ão|Acentua\\347\\343o/.test(s) && s.includes('Acentua\\347\\343o'), 'ç e ã vão em octal (WinAnsi)');
ok(s.includes('par\\352nteses \\\\ barra') && s.includes('\\(\\347 \\343 \\351 \\365\\)'), 'ê vira \\352, e parênteses e barra do texto ganham barra de escape', s.slice(s.indexOf('Acentua'), s.indexOf('Acentua') + 120));
ok(txt(bytes).includes('Acentuação (ç ã é õ), parênteses \\ barra'), 'o texto decodificado volta igual ao original');
ok(s.includes('\\225') && s.includes('\\226') && s.includes('\\223aspas\\224'), '•, – e aspas curvas usam os códigos WinAnsi');
ok(s.includes('>= ') || s.includes('>='), '≥ vira ">=" (fora da codificação)');
ok(s.includes('Página 1 de 2'.replace('á', '\\341')) && s.includes('P\\341gina 2 de 2'), 'rodapé "Página i de n" em todas as páginas');
ok(/\/Title \(Teste \\347\\343o\)/.test(s) && s.includes('D:20261220103005'), 'título e data de criação nos metadados');
ok(!/[^\x00-\x7e\n]/.test(s.slice(16)), 'o resto do arquivo é ASCII puro (os offsets são em bytes)');

// 3) quebra de linhas
const lq = p.quebrar('uma frase um pouco longa para caber em pouco espaço horizontal', 90, 10);
ok(lq.length > 3 && lq.every(l => larguraTexto(l, 10) <= 90 + 1e-9), 'quebrar: nenhuma linha passa da largura', lq.map(l => larguraTexto(l, 10).toFixed(0)).join(','));
const lp = p.quebrar('supercalifragilisticexpialidocious', 60, 10);
ok(lp.length > 1 && lp.every(l => larguraTexto(l, 10) <= 60 + 1e-9) && lp.join('') === 'supercalifragilisticexpialidocious', 'quebrar: palavra maior que a linha é cortada sem perder letras');
ok(p.quebrar('a\nb', 100, 10).length === 2, 'quebrar: respeita a quebra de linha do texto');

// 4) relatórios com execuções de verdade
function gravar(chassi, pista, ex, opc = {}, maxT = 60) {
  const robo = core.CHASSIS[chassi].fazer(), prog = core.exemplo(ex, robo);
  const sim = new Sim(robo, clonar(core.PISTAS[pista]), prog, Object.assign({ gravar: true }, opc));
  while (!sim.fim && !sim.falha && sim.t < maxT) sim.step(0.005);
  return criarRegistro(sim, { contexto: 'competicao', programaNome: ex });
}
const r1 = gravar('resgate', 'curvas', 'obr', {}, 60), r2 = gravar('resgate', 'curvas', 'simples', {}, 30), r3 = gravar('resgate', 'obr', 'obr', {}, 90);
const real = { id: 'x1', quando: new Date(2026, 11, 12, 15).toISOString(), origem: 'real', contexto: 'real', rotulo: 'Treino na mesa', nota: 'bateria baixa', robo: { nome: 'Robô real' }, pista: { nome: 'Treino na mesa' }, programa: { tipo: 'real', nome: 'Programa real' }, resultado: { pontos: 150, tempo: 95.2, falhas: 1, fim: null }, eventos: [], amostras: [], canais: [] };
const cheio = relatorioDesempenhoPDF({ lista: [r1, r2, r3, real], filtros: ['Origem: todas'], destaque: r1 });
const sc = bin(cheio);
const tc = txt(cheio);
ok(sc.startsWith('%PDF') && tc.includes('Dados simulados') && tc.includes('Provas reais') && tc.includes('Execução em destaque'), 'relatório de desempenho tem as seções simulado, real e destaque');
ok(/\/Count (\d+)/.exec(sc)[1] >= 3, 'relatório de desempenho tem várias páginas: ' + /\/Count (\d+)/.exec(sc)[1]);
ok(tc.includes('Treino na mesa') && tc.includes('bateria baixa'), 'resultado real aparece com a observação');
ok(tc.includes('nunca são misturados') && tc.includes('Passar na simulação não garante'), 'o aviso de simulado × real está no documento');
const mesmoNome = clonar(r2); mesmoNome.programa.nome = r1.programa.nome;
const tv = txt(relatorioDesempenhoPDF({ lista: [r1, mesmoNome, r3] }));
ok(tv.includes(r1.programa.nome + ' (versão 1)') && tv.includes(r1.programa.nome + ' (versão 2)'), 'mesmo nome com conteúdo diferente vira versão 1 e versão 2');
const tsv = txt(relatorioDesempenhoPDF({ lista: [r1, clonar(r1)] }));
ok(!tsv.includes('(versão'), 'mesmo nome e mesmo conteúdo não viram versões');
const soSim = txt(relatorioDesempenhoPDF({ lista: [r1, r2] }));
ok(soSim.includes('Nenhum resultado real') && !soSim.includes('Treino na mesa'), 'sem dados reais a seção diz isso');
const soReal = txt(relatorioDesempenhoPDF({ lista: [real] }));
ok(soReal.includes('Nenhuma execução simulada') && soReal.includes('Treino na mesa'), 'só dados reais: a seção simulada diz que não há execuções');
const semDestaque = txt(relatorioDesempenhoPDF({ lista: [r1, real], destaque: real }));
ok(!semDestaque.includes('em destaque'), 'destaque que é dado real é ignorado (não tem trilha)');
const muitas = []; for (let i = 0; i < 60; i++) { const c = clonar(r1); c.id = 'm' + i; c.quando = new Date(2026, 11, 1, 8, i).toISOString(); c.amostras = []; muitas.push(c); }
const longo = txt(relatorioDesempenhoPDF({ lista: muitas }));
ok(longo.includes('Mostradas as 40 execuções mais recentes de 60'), 'histórico longo é cortado em 40 linhas e avisa');
const rep = txt(relatorioComparacaoPDF(r1, r2));
ok(rep.includes('O que mudou entre as duas') && rep.includes('Medidas') && rep.includes('Trajetórias sobrepostas'), 'relatório de comparação tem diferenças, medidas e trajetórias sobrepostas');
ok(rep.includes('Pista e regras são as mesmas') && rep.includes('Separam-se em'), 'comparação diz se é comparável e onde separa');
const rep2 = txt(relatorioComparacaoPDF(r1, r3));
ok(rep2.includes('não aponta qual execução é melhor') && !rep2.includes('Trajetórias sobrepostas'), 'pistas diferentes: não julga e não sobrepõe');

// 5) validação com ferramentas externas, quando existem
const temQpdf = spawnSync('qpdf', ['--version']).status === 0, temTexto = spawnSync('pdftotext', ['-v']).status === 0;
const arqs = { desempenho: cheio, comparacao: relatorioComparacaoPDF(r1, r2), longo: relatorioDesempenhoPDF({ lista: muitas }) };
for (const [nome, b] of Object.entries(arqs)) {
  const f = path.join(tmp, nome + '.pdf'); fs.writeFileSync(f, b);
  if (temQpdf) { const r = spawnSync('qpdf', ['--check', f], { encoding: 'utf8' }); ok(r.status === 0 && /No syntax or stream encoding errors/.test(r.stdout), 'qpdf aceita ' + nome + '.pdf', (r.stdout + r.stderr).slice(0, 200)); }
  if (temTexto) {
    const r = spawnSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8' });
    const esperado = nome === 'comparacao' ? 'Comparação de duas execuções' : 'Relatório de desempenho';
    ok(r.status === 0 && r.stdout.includes(esperado) && r.stdout.includes('Astrogenius Robotics Team') && /Página 1 de \d+/.test(r.stdout), 'pdftotext lê o texto acentuado de ' + nome + '.pdf');
  }
}
if (!temQpdf) console.log('(qpdf não encontrado: validação externa pulada)');
fs.rmSync(tmp, { recursive: true, force: true });
console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nrelatorio-pdf: tudo certo.');
process.exit(falhas ? 1 : 0);
