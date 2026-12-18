/* ===== Tela Diagnóstico e física. ===== */
import { normalizarFisica } from '../../../dominio/configuracao/fisica.js';
import { clonar } from '../../../nucleo/matematica.js';
import { Registro } from '../../../servicos/analise/armazenamento.js';
import { ARENA_ENSAIO, Diag, progDe } from '../../../servicos/analise/ensaios.js';
import { problemasDe } from '../../../servicos/analise/problemas.js';
import { Sim } from '../../../simulacao/sim.js';
import { baixar, nomeArquivo } from '../../app/arquivos.js';
import { avisar, estado, opcoesSim, programaAtual, salvarLocal } from '../../app/estado.js';
import { aoMudar } from '../../app/navegacao.js';
import { MODULOS, TELAS } from '../../app/telas.js';
import { campoL, cartao, kpi, numero, opcoes, resultadoTexto, selo, tabela, topoMod } from '../../base/componentes.js';
import { $, el } from '../../base/dom.js';
import { corSerie, fmt, quando } from '../../base/formato.js';
import { Graf } from '../../base/graficos.js';

const Diagnostico = (() => {
  const PARAMS = [
    // chave, rótulo, mínimo, máximo, passo, unidade, dica, só no modo realista?
    ['massa', 'Massa do robô', 0.2, 5, 0.05, 'kg', 'Sobe a inércia: acelera e freia mais devagar. Só no modo realista.', true],
    ['atritoPiso', 'Atrito do pneu com o piso', 0.1, 1.5, 0.05, '', 'Limita a força que as rodas conseguem passar ao chão. Acima disso, a roda patina. Só no modo realista.', true],
    ['atritoRolamento', 'Resistência ao rolamento', 0, 0.2, 0.005, '', 'Freia o robô aos poucos quando os motores soltam. Só no modo realista.', true],
    ['forcaMotor', 'Força máxima dos motores', 0.3, 10, 0.1, 'N', 'Força total das duas rodas. Só no modo realista.', true],
    ['tau', 'Constante de tempo do motor', 0.01, 0.5, 0.01, 's', 'Tempo para o motor chegar a 63% da velocidade pedida. Vale nos dois modos.', false],
    ['restituicao', 'Quique em colisões', 0, 0.9, 0.05, '', '0 = para ao bater; 0,9 = quica quase todo.', false],
    ['difMotores', 'Diferença entre os motores', -20, 20, 1, '%', 'Positivo: o motor direito é mais forte. Faz o robô puxar para um lado.', false],
    ['ruidoLinha', 'Ruído dos sensores de linha', 0, 40, 1, '', 'Desvio da leitura de luz (escala 0 a 100), com o ruído ligado.', false],
    ['ruidoUltra', 'Ruído do ultrassônico', 0, 5, 0.1, 'cm', 'Desvio padrão da distância, com o ruído ligado.', false],
    ['derivaGiro', 'Deriva do giroscópio', -30, 30, 0.5, '°/min', 'Erro de ângulo que cresce com o tempo.', false],
    ['ruidoGiro', 'Ruído do giroscópio', 0, 3, 0.05, '°', 'Ruído aleatório no ângulo.', false],
  ];
  const resultados = {};           // ensaios feitos nesta sessão
  let loteRegs = [], loteRodando = false, loteCancelar = false, focoRec = null;
  const raiz = () => $('#v-diagnostico');
  const sinal = (nivel) => selo({ ok: 'dentro do esperado', aviso: 'atenção', erro: 'problema' }[nivel], nivel);
  const nivel = (v, okMax, avisoMax) => Math.abs(v) <= okMax ? 'ok' : Math.abs(v) <= avisoMax ? 'aviso' : 'erro';
  const fisica = () => estado.fisica;
  const roboTeste = () => clonar(estado.robo);

  /* ---------- ensaios ---------- */
  const ENSAIOS = {
    motores() {
      const r = Diag.motores(roboTeste(), fisica());
      const nv = r.pct >= 95 ? 'ok' : r.pct >= 80 ? 'aviso' : 'erro';
      return { nivel: nv, dados: r, resumo: `Chegou a ${fmt(r.pct, 0)}% da velocidade teórica (${fmt(r.vmaxMedida)} de ${fmt(r.vmaxTeorica)} cm/s) em 3 s; 90% em ${r.t90 === null ? 'mais de 3 s' : fmt(r.t90, 2) + ' s'}; aceleração de pico ${fmt(r.aPico, 0)} cm/s².` };
    },
    reta() {
      const r = Diag.reta(roboTeste(), fisica(), 100);
      return { nivel: nivel(r.erro, 1, 3) === 'ok' && Math.abs(r.desvioLateral) <= 1.5 ? 'ok' : nivel(r.erro, 3, 6), dados: r, resumo: `Pediu 100 cm, andou ${fmt(r.real)} cm (erro ${fmt(r.erro, 2)} cm) e desviou ${fmt(r.desvioLateral, 2)} cm para o lado; curvou ${fmt(r.curvaGraus, 1)}°.` };
    },
    curvas() {
      const r = Diag.curvas(roboTeste(), fisica());
      const pior = Math.max(...r.map(q => Math.abs(q.erro)));
      return { nivel: nivel(pior, 2, 6), dados: r, resumo: `Pior erro de ângulo: ${fmt(pior, 1)}° (45°, 90°, 180° e 360° pedidos).` };
    },
    linha() {
      const r = Diag.sensoresLinha(roboTeste(), fisica());
      const nv = !r.sensores.length ? 'erro' : r.cego.length ? 'erro' : r.folgaMax > r.larguraLinha ? 'aviso' : 'ok';
      return { nivel: nv, dados: r, resumo: !r.sensores.length ? 'O robô não tem sensor de linha.' : r.cego.length ? `Há ${r.cego.length} faixa(s) em que a linha passa e nenhum sensor a vê.` : `Nenhuma zona cega. Maior distância entre sensores: ${fmt(r.folgaMax)} cm (a linha tem ${fmt(r.larguraLinha)} cm).` };
    },
    ultra() {
      const r = Diag.ultrassom(roboTeste(), fisica());
      if (!r) return { nivel: 'aviso', dados: null, resumo: 'O robô não tem sensor ultrassônico.' };
      const pior = Math.max(...r.map(q => Math.abs(q.erro) + q.desvio));
      return { nivel: nivel(pior, 1, 3), dados: r, resumo: `Maior erro somado ao desvio: ${fmt(pior, 2)} cm entre 5 e 150 cm.` };
    },
    cor() {
      const r = Diag.sensoresCor(roboTeste(), fisica());
      const ks = Object.keys(r);
      if (!ks.length) return { nivel: 'aviso', dados: r, resumo: 'O robô não tem sensor de cor.' };
      const nv = ks.every(k => r[k].centrado) ? 'ok' : ks.some(k => r[k].janela) ? 'aviso' : 'erro';
      return { nivel: nv, dados: r, resumo: ks.map(k => `${k === 'ce' ? 'Esquerdo' : 'Direito'}: ${r[k].janela ? 'vê o verde de ' + fmt(r[k].janela[0]) + ' a ' + fmt(r[k].janela[1]) + ' cm do centro' : 'não vê o marcador verde'}`).join(' · ') };
    },
  };
  const NOMES_ENSAIO = { motores: 'Motores e aceleração', reta: 'Reta de 100 cm', curvas: 'Precisão de curvas', linha: 'Sensores de linha', ultra: 'Ultrassônico', cor: 'Sensores de cor' };
  const DICAS_ENSAIO = {
    motores: { aviso: 'O robô não chega à velocidade máxima no tempo do ensaio. No modo realista isso vem de massa alta ou pouca força; confira também a derrapagem.', erro: 'A velocidade fica muito abaixo da teórica: revise massa, força do motor e atrito do pneu.' },
    reta: { aviso: 'O robô desvia ou não anda a distância pedida. Compare os motores e a bitola.', erro: 'Erro grande de distância ou de direção. Veja a diferença entre motores e o diâmetro das rodas.' },
    curvas: { aviso: 'As curvas passam de 2° de erro. Em programas, use o giroscópio em vez da contagem de graus nas rodas.', erro: 'Erro grande nas curvas: a bitola ou a inércia estão fora do que o programa espera.' },
    linha: { aviso: 'A distância entre sensores é maior que a largura da linha: ela pode passar entre dois sensores.', erro: 'Existem posições em que a linha passa sem ser vista. Aproxime os sensores ou acrescente um.' },
    ultra: { aviso: 'A leitura tem erro ou espalhamento acima de 1 cm.', erro: 'Leituras com erro grande.' },
    cor: { aviso: 'O sensor só vê o verde de um lado do centro: o marcador pode ser perdido.', erro: 'O sensor de cor não vê o marcador verde nessa posição.' },
  };

  function desenharResultado(k) {
    const R = resultados[k];
    if (!R) return null;
    const d = R.dados, corpo = [el('p', null, R.resumo)];
    if (k === 'motores' && d) {
      corpo.push(el('div', { class: 'kpis' }, kpi('Velocidade teórica', fmt(d.vmaxTeorica) + ' cm/s'), kpi('Velocidade medida', fmt(d.vmaxMedida) + ' cm/s'), kpi('Tempo até 90%', d.t90 === null ? '—' : fmt(d.t90, 2) + ' s'), kpi('Aceleração de pico', fmt(d.aPico, 0) + ' cm/s²'), kpi('Rodas patinando', fmt(d.derrapando, 2) + ' s'), kpi('Motor no limite', fmt(d.saturado, 2) + ' s')));
      corpo.push(Graf.linhas({ series: [{ nome: 'velocidade medida', dados: d.curva }], larg: 560, alt: 190, xTitulo: 'tempo (s)', yTitulo: 'cm/s', yMin: 0, yMax: Math.max(d.vmaxTeorica * 1.1, 1), faixas: [{ y0: d.vmaxTeorica * 0.95, y1: d.vmaxTeorica * 1.05, cor: 'var(--s3)', opacidade: 0.18 }], rotulo: 'Resposta do motor' }), el('p', { class: 'nota' }, 'Faixa verde: ±5% da velocidade teórica.'));
    } else if (k === 'reta' && d) {
      corpo.push(tabela(['Medida', { t: 'Valor', num: true }], [{ c: ['Distância pedida', '100 cm'] }, { c: ['Distância medida pelo odômetro', fmt(d.odometro) + ' cm'] }, { c: ['Distância real percorrida', fmt(d.real) + ' cm'] }, { c: ['Erro', fmt(d.erro, 2) + ' cm'] }, { c: ['Desvio lateral', fmt(d.desvioLateral, 2) + ' cm'] }, { c: ['Giro acumulado', fmt(d.curvaGraus, 1) + '°'] }, { c: ['Tempo', fmt(d.tempo, 2) + ' s'] }]));
    } else if (k === 'curvas' && d) {
      corpo.push(tabela(['Pedido', { t: 'Medido (°)', num: true }, { t: 'Erro (°)', num: true }, { t: 'Tempo (s)', num: true }], d.map(q => ({ c: [q.alvo + '°', fmt(q.medido, 1), fmt(q.erro, 1), fmt(q.tempo, 2)] }))));
    } else if (k === 'linha' && d && d.sensores.length) {
      const series = d.sensores.map((s, i) => ({ nome: s.toUpperCase() + ' (x=' + fmt(d.xs[i]) + ')', dados: d.perfil.map(p => [p.off, p.luz[s]]), cor: corSerie(i) }));
      const lim = Math.max(...d.xs.map(Math.abs)) + 3;
      corpo.push(Graf.linhas({ series, larg: 560, alt: 200, xTitulo: 'posição da linha em relação ao centro do robô (cm)', yTitulo: 'luz', xMin: -lim, xMax: lim, yMin: 0, yMax: 100, faixasX: d.cego.map(c => ({ x0: c[0] - 0.1, x1: c[1] + 0.1, cor: 'var(--bad)', opacidade: 0.18 })), rotulo: 'Perfil dos sensores de linha' }));
      corpo.push(d.cego.length ? el('p', { class: 'nota ruim' }, 'Zonas cegas (linha entre sensores): ' + d.cego.map(c => fmt(c[0]) + ' a ' + fmt(c[1]) + ' cm').join('; ')) : el('p', { class: 'nota ok' }, 'Sem zonas cegas dentro do alcance dos sensores.'));
      corpo.push(el('p', { class: 'nota' }, 'Luz 0 = preto, 100 = branco. Faixas vermelhas: a linha passa e nenhum sensor a vê. Um sensor "vê" a linha quando passa de 50 para baixo. Distâncias entre sensores vizinhos: ' + (d.folgas.length ? d.folgas.map(f => fmt(f)).join(', ') + ' cm' : '—') + '.'));
    } else if (k === 'ultra' && d) {
      corpo.push(tabela([{ t: 'Distância real (cm)', num: true }, { t: 'Média lida (cm)', num: true }, { t: 'Erro (cm)', num: true }, { t: 'Desvio (cm)', num: true }], d.map(q => ({ c: [String(q.real), fmt(q.media, 2), fmt(q.erro, 2), fmt(q.desvio, 2)] }))));
      corpo.push(el('p', { class: 'nota' }, 'Cada linha é a média de 40 leituras com o ruído ligado. O parâmetro "Ruído do ultrassônico" muda esses desvios.'));
    } else if (k === 'cor' && d) {
      corpo.push(tabela(['Sensor', { t: 'Posição x (cm)', num: true }, 'Vê o verde entre', 'Centrado?'], Object.keys(d).map(s => ({ c: [s === 'ce' ? 'esquerdo' : 'direito', fmt(d[s].x), d[s].janela ? fmt(d[s].janela[0]) + ' e ' + fmt(d[s].janela[1]) + ' cm' : '—', d[s].centrado ? 'sim' : 'não'] }))));
    }
    if (R.nivel !== 'ok' && DICAS_ENSAIO[k][R.nivel]) corpo.push(el('p', { class: 'nota' }, 'O que fazer: ' + DICAS_ENSAIO[k][R.nivel]));
    return cartao(NOMES_ENSAIO[k], corpo, { dir: [sinal(R.nivel), selo('simulação', 'sim')] });
  }

  function rodarEnsaio(k) {
    try { resultados[k] = ENSAIOS[k](); }
    catch (e) { resultados[k] = { nivel: 'erro', dados: null, resumo: 'O ensaio não pôde rodar: ' + e.message }; }
  }

  function relatorioDiagnostico() {
    const L = ['RELATÓRIO DE DIAGNÓSTICO (SIMULAÇÃO)', 'Robô: ' + estado.robo.nome + ' | física: ' + fisica().modo, ''];
    for (const k in resultados) L.push(NOMES_ENSAIO[k] + ' [' + resultados[k].nivel + ']: ' + resultados[k].resumo);
    if (loteRegs.length) { const r = Diag.resumoLote(loteRegs); L.push('', `Lote de ${r.n} execuções: sucesso ${fmt(r.taxa, 0)}%, tempo ${fmt(r.tempoMedio, 1)} ± ${fmt(r.tempoDesvio, 1)} s, pontos ${fmt(r.pontosMedio, 0)} (mín. ${r.pontosMin}, máx. ${r.pontosMax}), erro de linha RMS ${fmt(r.erroRMS, 2)} cm, fora da linha ${fmt(r.pctForaLinha, 1)}%`); }
    return L.join('\n');
  }

  /* ---------- lote de execuções ---------- */
  function iniciarLote() {
    if (loteRodando) return;
    const n = Math.max(2, Math.min(30, +$('#dg-n').value || 8)), ruido = $('#dg-ruido').checked;
    const prog = programaAtual();
    const teste = new Sim(estado.robo, estado.pista, prog, opcoesSim());
    if (!teste.g.anda) return avisar('O robô não anda: coloque um motor de cada lado.');
    if (estado.fonteProg === 'blocos' && !estado.programa.main.length) return avisar('O programa em blocos está vazio.');
    loteRodando = true; loteCancelar = false; loteRegs = [];
    $('#dg-lote-ir').disabled = true; $('#dg-lote-parar').disabled = false;
    const barra = $('#dg-barra'), txt = $('#dg-prog');
    const passo = i => {
      if (loteCancelar || i >= n) {
        loteRodando = false; $('#dg-lote-ir').disabled = false; $('#dg-lote-parar').disabled = true;
        if (loteRegs.length) { loteRegs.forEach(r => Registro.adicionar(r)); TELAS.desempenho.avisarNovo(); }
        resumoLote(); return navegacao();
      }
      try { loteRegs.push(Diag.um(clonar(estado.robo), clonar(estado.pista), prog, i, { fisica: estado.fisica, regras: estado.regras, ruido, rotulo: 'lote ' + (i + 1) + '/' + n })); }
      catch (e) { loteRodando = false; $('#dg-lote-ir').disabled = false; $('#dg-lote-parar').disabled = true; return avisar('Erro no programa: ' + e.message); }
      barra.style.width = ((i + 1) / n * 100) + '%'; txt.textContent = (i + 1) + ' de ' + n + ' execuções';
      setTimeout(() => passo(i + 1), 0);
    };
    barra.style.width = '0'; txt.textContent = 'Rodando…';
    setTimeout(() => passo(0), 20);
  }

  function resumoLote() {
    const alvo = $('#dg-lote-res'); if (!alvo) return;
    alvo.textContent = '';
    if (!loteRegs.length) return;
    const r = Diag.resumoLote(loteRegs), msgs = [];
    if (r.taxa < 100) msgs.push(['aviso', `Só ${fmt(r.taxa, 0)}% das execuções terminaram sem falha. Veja as causas abaixo e abra uma execução que falhou no Replay.`]);
    if (r.tempoDesvio > 3) msgs.push(['aviso', `O tempo varia ${fmt(r.tempoDesvio, 1)} s entre execuções: o programa é sensível ao ruído dos sensores.`]);
    if (r.oscilacoes > 3) msgs.push(['aviso', `O robô corrige ${fmt(r.oscilacoes, 1)} vezes por segundo, em média: o controle está balançando.`]);
    if (r.pctForaLinha > 15) msgs.push(['aviso', `O sensor da frente passa ${fmt(r.pctForaLinha, 0)}% do tempo fora da linha.`]);
    if (!msgs.length) msgs.push(['ok', 'Resultado estável nas execuções simuladas.']);
    alvo.append(...[
      el('div', { class: 'kpis' }, kpi('Execuções', String(r.n)), kpi('Sem falha', fmt(r.taxa, 0) + '%'), kpi('Tempo médio', fmt(r.tempoMedio, 1) + ' s', '± ' + fmt(r.tempoDesvio, 2)), kpi('Pontos', fmt(r.pontosMedio, 0), 'mín. ' + r.pontosMin + ' · máx. ' + r.pontosMax), kpi('Erro de linha RMS', fmt(r.erroRMS, 2) + ' cm'), kpi('Vel. média', fmt(r.velMedia, 1) + ' cm/s')),
      Graf.barras({ itens: loteRegs.map((q, i) => ({ rotulo: String(i + 1), valor: q.resultado.tempo, cor: q.resultado.falha ? 'var(--bad)' : 'var(--s1)' })), larg: 560, alt: 170, yTitulo: 'tempo (s)', rotulo: 'Tempo de cada execução' }),
      el('p', { class: 'nota' }, 'Barras vermelhas: execuções que falharam.'),
      Object.keys(r.falhas).length ? tabela(['Causa das falhas', { t: 'Vezes', num: true }], Object.entries(r.falhas).map(([k, v]) => ({ c: [k, String(v)] }))) : null,
      el('ul', { class: 'diag' }, ...msgs.map(([n, t]) => el('li', null, selo(n === 'ok' ? 'ok' : 'atenção', n), el('span', null, t)))),
      el('p', { class: 'nota' }, 'As execuções foram guardadas no histórico (aba Desempenho). Ruído e física seguem a configuração acima.')].filter(Boolean));
  }

  /* ---------- problemas de navegação na última execução ---------- */
  function navegacao() {
    const lista = Registro.carregar().filter(r => r.origem !== 'real' && r.amostras && r.amostras.length > 3);
    const alvo = $('#dg-nav'); alvo.textContent = '';
    if (!lista.length) return alvo.append(el('p', { class: 'nota' }, 'Rode o robô na aba Pista ou na Competição para analisar o comportamento dele aqui.'));
    if (!focoRec || !lista.some(r => r.id === focoRec)) focoRec = lista[lista.length - 1].id;
    const rec = lista.find(r => r.id === focoRec), M = rec.metricas, P = problemasDe(rec);
    alvo.append(el('div', { class: 'campos-l' }, campoL('Execução analisada', opcoes(lista.slice().reverse().map(r => [r.id, `${quando(r.quando)} · ${r.pista.nome} · ${resultadoTexto(r)}`]), focoRec, v => { focoRec = v; navegacao(); }, 'dg-nav-sel'))),
      el('div', { class: 'kpis' }, kpi('Velocidade média', fmt(M.velMedia, 1) + ' cm/s'), kpi('Velocidade máxima', fmt(M.velMax, 1) + ' cm/s'), kpi('Tempo parado', fmt(M.tempoParado, 1) + ' s'), kpi('Fora da linha', fmt(M.pctForaLinha, 1) + '%'), kpi('Erro RMS', fmt(M.erroRMS, 2) + ' cm'), kpi('Correções por s', fmt(M.oscilacoes, 2)), kpi('Giro total', fmt(M.giroTotal, 0) + '°'), kpi('Distância', fmt(M.distancia, 0) + ' cm')),
      el('ul', { class: 'diag' }, ...P.map(p => el('li', { class: p.t !== null && p.t !== undefined ? 'clic' : '', onclick: p.t !== null && p.t !== undefined ? () => TELAS.replay.abrirExecucao(rec.id, p.t) : null }, selo(p.nivel === 'info' ? 'info' : p.nivel, p.nivel), el('span', null, (p.t !== null && p.t !== undefined ? fmt(p.t, 1) + ' s · ' : '') + p.texto), p.dica ? el('small', null, p.dica) : null))),
      el('div', { class: 'linha-botoes' }, el('button', { onclick: () => TELAS.replay.abrirExecucao(rec.id) }, 'Abrir no Replay')),
      el('p', { class: 'nota' }, 'Clique em um problema com horário para abrir o Replay naquele instante.'));
  }

  /* ---------- tela ---------- */
  function montar() {
    const R = raiz();
    R.textContent = '';
    const f = fisica();
    const modo = opcoes([['basica', 'Básica: igual às versões anteriores'], ['realista', 'Realista: massa, tração, inércia e gravidade']], f.modo, v => { f.modo = v; salvarLocal(); aoMudar('fisica'); montar(); }, 'dg-modo');
    const campos = el('div', { class: 'campos-l' }, campoL('Modo da física', modo, f.modo === 'basica' ? 'No modo básico só valem a constante de tempo, o quique, a diferença entre motores e os ruídos.' : 'Os parâmetros de massa, atrito e força dos motores agora valem.'),
      ...PARAMS.map(([k, rot, mn, mx, pa, un, dica, soReal]) => {
        const c = campoL(rot + (un ? ' (' + un + ')' : ''), numero(f[k], mn, mx, pa, v => { f[k] = v; salvarLocal(); aoMudar('fisica'); }, 'dg-f-' + k), dica);
        if (soReal && f.modo === 'basica') c.style.opacity = '.55';
        return c;
      }));
    const botoesEns = el('div', { class: 'linha-botoes' }, ...Object.keys(ENSAIOS).map(k => el('button', { id: 'dg-e-' + k, onclick: () => { rodarEnsaio(k); montarEnsaios(); } }, NOMES_ENSAIO[k])),
      el('button', { class: 'principal', id: 'dg-e-todos', onclick: () => { Object.keys(ENSAIOS).forEach(rodarEnsaio); montarEnsaios(); } }, 'Rodar todos os ensaios'),
      el('button', { id: 'dg-e-rel', onclick: () => baixar('diagnostico_' + nomeArquivo() + '.txt', relatorioDiagnostico()) }, 'Exportar relatório (texto)'));
    const lote = el('div', { class: 'campos-l' }, campoL('Execuções', numero(8, 2, 30, 1, () => { }, 'dg-n')), el('label', { class: 'marca-caixa' }, el('input', { type: 'checkbox', id: 'dg-ruido', checked: 'checked' }), ' Ruído nos sensores'));
    const g = new Sim(estado.robo, ARENA_ENSAIO, progDe(), { fisica: f }).g;
    R.append(el('div', { class: 'mod-pag' },
      topoMod('Diagnóstico e física', 'Mede o robô montado na aba Montar com o motor de física configurado abaixo. Todos os números vêm da simulação; só mostram o robô real se os parâmetros forem calibrados com medidas dele.'),
      el('div', { class: 'grade' },
        cartao('Motor de física', [campos, el('div', { class: 'linha-botoes' }, el('button', { id: 'dg-padrao', onclick: () => { estado.fisica = normalizarFisica({ modo: f.modo }); salvarLocal(); aoMudar('fisica'); montar(); } }, 'Restaurar valores padrão')),
          el('p', { class: 'nota' }, 'Robô em teste: ' + estado.robo.nome + ' · velocidade máxima ' + fmt(g.vmax) + ' cm/s · bitola ' + fmt(g.bitola) + ' cm · rodas de ' + fmt(g.diam) + ' cm.')], { dir: [selo('simulação', 'sim')] }),
        cartao('Ensaios do robô', [botoesEns, el('p', { class: 'nota' }, 'Cada ensaio roda o simulador sem tela, numa arena vazia, com o robô e a física atuais. O semáforo compara com limites de referência do simulador, não com uma norma.')], { dir: [selo('simulação', 'sim')] })),
      el('div', { id: 'dg-ensaios', class: 'grade' }),
      cartao('Eficiência do algoritmo', [el('p', null, 'Roda o programa atual na pista atual várias vezes, com ruído e sementes diferentes, para medir sucesso, tempo e estabilidade.'), lote,
        el('div', { class: 'linha-botoes' }, el('button', { class: 'principal', id: 'dg-lote-ir', onclick: iniciarLote }, 'Rodar lote'), el('button', { id: 'dg-lote-parar', disabled: 'disabled', onclick: () => { loteCancelar = true; } }, 'Parar'), el('span', { id: 'dg-prog', class: 'nota' }, '')),
        el('div', { class: 'barra-prog' }, el('i', { id: 'dg-barra' })), el('div', { id: 'dg-lote-res', class: 'corpo-c' })], { dir: [selo('simulação', 'sim')] }),
      cartao('Problemas de navegação e comportamento', [el('div', { id: 'dg-nav' })])));
    montarEnsaios(); resumoLote(); navegacao();
  }
  function montarEnsaios() {
    const a = $('#dg-ensaios'); if (!a) return;
    a.textContent = '';
    for (const k of Object.keys(ENSAIOS)) { const c = desenharResultado(k); if (c) a.append(c); }
  }

  MODULOS.diagnostico = {
    iniciar() { montar(); },
    abrir() { montar(); },
    fechar() { loteCancelar = true; },
    atualizar(oque) { if (oque === 'robo') { for (const k in resultados) delete resultados[k]; } },
    projetoAberto() { for (const k in resultados) delete resultados[k]; loteRegs = []; focoRec = null; },
  };
  return { ensaios: ENSAIOS, rodarEnsaio, resultados: () => resultados };
})();

TELAS.diagnostico = Diagnostico;
