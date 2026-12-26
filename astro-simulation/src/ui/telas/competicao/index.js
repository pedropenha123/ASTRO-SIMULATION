/* ===== Tela Competição: provas completas com pontuação. ===== */
import { REGRAS_PRESETS, normalizarRegras, totalDasRodadas } from '../../../dominio/configuracao/regras.js';
import { REFERENCIA_TEXTO, REGULAMENTO, SITUACAO, conferir, resumoConferencia } from '../../../dominio/configuracao/regulamento.js';
import { PISTAS } from '../../../dominio/pista/pistas.js';
import { clonar } from '../../../nucleo/matematica.js';
import { Registro } from '../../../servicos/analise/armazenamento.js';
import { semente } from '../../../servicos/analise/ensaios.js';
import { problemasDe, quebraPontos } from '../../../servicos/analise/problemas.js';
import { criarRegistro } from '../../../servicos/analise/registro.js';
import { Sim } from '../../../simulacao/sim.js';
import { NO_CLAUDE, baixar, nomeArquivo } from '../../app/arquivos.js';
import { FONTES, NOME_FONTE, avisar, avisoFonteVazia, estado, fonteVazia, opcoesSim, programaAtual, salvarLocal } from '../../app/estado.js';
import { abaAtual } from '../../app/navegacao.js';
import { MODULOS, TELAS } from '../../app/telas.js';
import { desenharRobo, pintarArena } from '../../base/arena.js';
import { campoL, cartao, kpi, numero, opcoes, resultadoTexto, selo, tabela, topoMod } from '../../base/componentes.js';
import { $, el } from '../../base/dom.js';
import { fmt, mmss } from '../../base/formato.js';
import { Graf, ajustarArena } from '../../base/graficos.js';

const totalRodadas = (regs, regras) => totalDasRodadas(regs.map(r => r.resultado.pontos), regras);

function relatorioTexto(regs, regras) {
  const L = [], r1 = regs[0];
  L.push('RELATÓRIO DE PROVA SIMULADA (todos os números vêm do simulador)');
  L.push('Robô: ' + r1.robo.nome + ' | Pista: ' + r1.pista.nome + ' | Programa: ' + r1.programa.nome);
  L.push('Regras: ' + regras.nome + ' | tempo ' + regras.tempoMax + ' s | física ' + r1.fisica.modo + ' | ruído ' + (r1.ruido ? 'ligado' : 'desligado'));
  L.push('Regulamento de referência: ' + REFERENCIA_TEXTO + ' (itens diferentes do manual: ' + resumoConferencia(conferir(regras)).diferente + ')');
  L.push('');
  regs.forEach((r, i) => {
    const q = quebraPontos(r);
    L.push(`Rodada ${i + 1}: ${resultadoTexto(r)} | ${r.resultado.pontos} pontos | ${r.resultado.tempo.toFixed(1)} s | falhas ${r.resultado.falhas} | reposições ${r.resultado.reposicoes} | colisões ${r.resultado.colisoes}`);
    L.push(`  pontos: ladrilhos ${q.ladrilhos}, chegada ${q.chegada}, vítimas ${q.vitimas}, descontos ${q.penalidades}`);
    problemasDe(r).filter(p => p.nivel !== 'info').forEach(p => L.push('  - ' + p.texto));
  });
  L.push('');
  L.push((regras.descartarMenor && regs.length >= 3 ? 'Total descartando a menor rodada: ' : 'Total: ') + totalRodadas(regs, regras) + ' pontos | melhor rodada: ' + Math.max(...regs.map(r => r.resultado.pontos)) + ' pontos');
  return L.join('\n');
}

const Competicao = (() => {
  const CAMPOS = [
    ['rodadas', 'Rodadas', 1, 5, 1], ['tempoMax', 'Tempo da prova (s)', 30, 1800, 10], ['bonusChegada', 'Bônus de chegada', 0, 500, 5], ['penalFalha', 'Desconto por falha', 0, 100, 1],
    ['reposicoes', 'Reposições permitidas', 0, 20, 1], ['penalReposicao', 'Desconto por reposição', 0, 100, 1], ['penalColisao', 'Desconto por colisão', 0, 100, 1],
    ['bonusTempo', 'Bônus por segundo restante', 0, 5, 0.1], ['vitimaViva', 'Vítima viva (pontos)', 0, 200, 1], ['vitimaMorta', 'Vítima morta (pontos)', 0, 200, 1],
  ];
  const CAMPOS_MULT = [['multViva', 'Multiplicador de vítima viva'], ['multMorta', 'Multiplicador de vítima morta']];
  const CAIXAS = [['checkpoints', 'Pontos de checkpoint (5, 3, 1, 0)'], ['multResgate', 'Resgate por multiplicadores'], ['descartarMenor', 'Descartar a menor rodada']];
  const st = { prova: 'atual', ruido: true, vel: 4 };
  let sim = null, rodando = false, rapido = false, rodada = 0, resultados = [], anterior = 0, resto = 0, cv = null, cx = null, ultimaRodada = null;
  const DT = 0.005;
  const raiz = () => $('#v-competicao');
  const regras = () => estado.regras;

  function provas() {
    const l = Object.entries(PISTAS).map(([k, p]) => ['p:' + k, p.nome]);
    if (estado.minha) l.push(['minha', 'Minha pista']);
    l.push(['atual', 'Pista aberta no momento: ' + estado.pista.nome]);
    if (TELAS.desafios) for (const d of TELAS.desafios.lista()) l.push(['d:' + d.id, 'Desafio: ' + d.nome]);
    return l;
  }
  function provaAtual() {
    const v = st.prova;
    if (v.startsWith('p:')) return clonar(PISTAS[v.slice(2)]);
    if (v === 'minha' && estado.minha) return clonar(estado.minha);
    if (v.startsWith('d:')) { const d = TELAS.desafios.lista().find(q => q.id === v.slice(2)); if (d) return clonar(d.pista); }
    return clonar(estado.pista);
  }

  function montar() {
    const R = raiz();
    R.textContent = '';
    const campos = el('div', { class: 'campos-l' });
    if (!provas().some(([v]) => v === st.prova)) st.prova = 'atual'; /* prova que não existe mais (desafio apagado, pista própria removida) */
    const ps = opcoes(provas(), st.prova, v => escolher(v), 'comp-prova');
    const preset = opcoes([['padrao', 'Padrão do simulador'], ['obr2026', 'OBR 2026 (Regional/Estadual)'], ['resgate', 'Sala de resgate (exemplo)'], ['treino', 'Treino livre'], ['custom', 'Personalizado']],
      Object.keys(REGRAS_PRESETS).find(k => JSON.stringify(REGRAS_PRESETS[k]) === JSON.stringify(regras())) || 'custom',
      v => { if (v !== 'custom') { /* confirma antes um campo ainda em edição, para o evento de saída dele não desfazer o preset */ if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); estado.regras = normalizarRegras(REGRAS_PRESETS[v]); salvarLocal(); montar(); } }, 'comp-regras');
    const fonte = opcoes(FONTES, estado.fonteProg, v => { estado.fonteProg = v; salvarLocal(); }, 'comp-fonte');
    const fis = opcoes([['basica', 'Básica'], ['realista', 'Realista (massa, tração, inércia)']], estado.fisica.modo, v => { estado.fisica.modo = v; salvarLocal(); }, 'comp-fisica');
    const col = opcoes([['falha', 'Falha de progresso'], ['registrar', 'Só registrar e quicar']], regras().colisao, v => { estado.regras.colisao = v; salvarLocal(); }, 'comp-colisao');
    const ruido = el('input', { type: 'checkbox', id: 'comp-ruido' }); ruido.checked = st.ruido; ruido.addEventListener('change', () => { st.ruido = ruido.checked; });
    const vel = opcoes([['1', '1× (tempo real)'], ['2', '2×'], ['4', '4×'], ['8', '8×']], String(st.vel), v => { st.vel = +v; }, 'comp-vel');
    campos.append(campoL('Prova', ps), campoL('Regras', preset), campoL('Programa', fonte), campoL('Física', fis), campoL('Colisão com obstáculo', col),
      ...CAMPOS.map(([k, rot, mn, mx, pa]) => campoL(rot, numero(regras()[k], mn, mx, pa, v => { estado.regras[k] = v; estado.regras.nome = 'Personalizado'; salvarLocal(); preset.value = 'custom'; pintarConferencia(); }, 'comp-' + k))),
      ...CAMPOS_MULT.map(([k, rot]) => campoL(rot, numero(regras()[k], 1, 3, 0.1, v => { estado.regras[k] = v; estado.regras.nome = 'Personalizado'; salvarLocal(); preset.value = 'custom'; pintarConferencia(); }, 'comp-' + k))),
      campoL('Velocidade da prova', vel), el('label', { class: 'marca-caixa' }, ruido, ' Ruído nos sensores'),
      ...CAIXAS.map(([k, rot]) => {
        const c = el('input', { type: 'checkbox', id: 'comp-' + k }); c.checked = !!regras()[k];
        c.addEventListener('change', () => { estado.regras[k] = c.checked; estado.regras.nome = 'Personalizado'; salvarLocal(); preset.value = 'custom'; pintarConferencia(); });
        return el('label', { class: 'marca-caixa' }, c, ' ' + rot);
      }));
    const botoes = el('div', { class: 'linha-botoes' },
      el('button', { class: 'principal', id: 'comp-iniciar', onclick: () => iniciar(false) }, '▶ Iniciar prova'),
      el('button', { id: 'comp-rapida', onclick: () => iniciar(true) }, '⏩ Simular completa'),
      el('button', { id: 'comp-parar', onclick: parar, disabled: 'disabled' }, '⏹ Parar'));
    cv = el('canvas', { class: 'arena-mod', id: 'comp-arena', 'aria-label': 'Arena da prova' });
    cx = cv.getContext('2d');
    const hud = el('div', { id: 'comp-hud', class: 'kpis' });
    R.append(el('div', { class: 'mod-pag' },
      topoMod('Simulador de competição', 'Rode uma prova completa com cronômetro, pontuação, penalidades e várias rodadas. Os valores das regras são configuráveis. As regras "' + REGULAMENTO.edicao + '" seguem o manual de ' + REGULAMENTO.modalidade.toLowerCase() + ', fase ' + REGULAMENTO.fase.toLowerCase() + ' (veja a conferência abaixo).'),
      el('div', { class: 'grade' },
        cartao('Configuração da prova', [campos, botoes, el('p', { class: 'nota' }, 'Quando o robô falha, ele é reposto no último ladrilho com o desconto das regras, até o limite de reposições.')]),
        cartao('Prova', [hud, el('div', { class: 'barra-prog' }, el('i', { id: 'comp-barra' })), el('div', { class: 'arena-quadro' }, cv), el('pre', { id: 'comp-log', class: 'monitor-mini' })], { dir: [selo('simulação', 'sim')] })),
      cartao('Conferência com o regulamento ' + REGULAMENTO.edicao, [el('div', { id: 'comp-confere' })], { dir: [selo('manual ' + REGULAMENTO.edicao, 'info')] }),
      el('div', { id: 'comp-relatorio' })));
    pintar(); hudAtual(); pintarConferencia();
  }

  /* compara as regras configuradas com o manual, item por item */
  function pintarConferencia() {
    const alvo = $('#comp-confere'); if (!alvo) return;
    const itens = conferir(regras()), q = resumoConferencia(itens);
    const classe = { igual: 'ok', diferente: 'aviso', nao: 'info', confirmar: 'info' };
    alvo.textContent = '';
    alvo.append(
      el('p', { class: 'nota' }, 'Referência: ' + REFERENCIA_TEXTO + '. Consultado em ' + REGULAMENTO.consultado + ' em ' + REGULAMENTO.url + '. Os valores foram lidos do PDF por extração de texto: confira no manual os itens marcados "a confirmar". Só o manual Regional/Estadual foi lido.'),
      el('div', { class: 'kpis' }, kpi('Iguais ao manual', String(q.igual)), kpi('Diferentes do manual', String(q.diferente), 'configuráveis'), kpi('Não simulados', String(q.nao)), kpi('A confirmar', String(q.confirmar))),
      tabela(['Item', 'Manual', 'Simulador (configuração atual)', 'Situação'],
        itens.map(i => ({ c: [el('b', null, i.tema), i.manual, el('span', null, i.simulador, i.nota ? el('small', null, i.nota) : null), selo(SITUACAO[i.situacao], classe[i.situacao])] })), { empilha: true }));
  }

  function pintar() {
    if (!cv) return;
    const pista = sim ? sim.pista : provaAtual();
    const k = ajustarArena(cv, pista, 560);
    cx.setTransform(k, 0, 0, k, 0, 0);
    if (sim) { pintarArena(cx, pista, sim); desenharRobo(cx, sim); } else pintarArena(cx, pista, null);
  }

  function hudAtual() {
    const h = $('#comp-hud'); if (!h) return;
    const rg = regras();
    h.textContent = '';
    h.append(kpi('Cronômetro', mmss(Math.max(0, rg.tempoMax - (sim ? sim.t : 0)))), kpi('Pontos', sim ? sim.pontos + ' / ' + sim.pontosMax : '—'), kpi('Rodada', rodada ? rodada + ' / ' + rg.rodadas : '—'),
      kpi('Falhas', sim ? String(sim.falhas) : '—'), kpi('Reposições', sim ? sim.reposicoes + ' / ' + rg.reposicoes : '—'), kpi('Colisões', sim ? String(sim.colisoes) : '—'));
    const b = $('#comp-barra'); if (b && sim) b.style.width = Math.min(100, sim.t / rg.tempoMax * 100) + '%';
    const lg = $('#comp-log'); if (lg && sim) { lg.textContent = sim.logs.slice(-6).join('\n'); }
  }

  function iniciar(rap) {
    if (rodando) return;
    const pista = provaAtual();
    const teste = new Sim(estado.robo, pista, programaAtual(), opcoesSim());
    if (!teste.g.anda) return avisar('O robô não anda: coloque um motor de cada lado.');
    if (!teste.rota.passos.length && !teste.cenario) return avisar('Essa pista não tem ladrilho de partida.');
    if (fonteVazia()) return avisar(avisoFonteVazia());
    TELAS.pista.parar();
    resultados = []; rodada = 0; rapido = rap; rodando = true;
    $('#comp-iniciar').disabled = true; $('#comp-rapida').disabled = true; $('#comp-parar').disabled = false;
    $('#comp-relatorio').textContent = '';
    novaRodada();
  }
  function novaRodada() {
    rodada++;
    sim = new Sim(estado.robo, provaAtual(), programaAtual(), opcoesSim({ ruido: st.ruido, rand: semente(rodada + Date.now() % 997) }));
    if (sim.erroPrograma) { avisar(sim.erroPrograma); return parar(); }
    anterior = performance.now(); resto = 0;
    requestAnimationFrame(quadro);
  }
  function passo() {
    sim.step(DT);
    if (sim.erroPrograma && !sim.falha) { sim.falhar('erro no programa: ' + sim.erroPrograma); return; }
    if (sim.falha && !sim.erroPrograma && !sim.falhaRampa && sim.reposicoes < regras().reposicoes && sim.rota.passos.length) {
      const pen = regras().penalReposicao;
      sim.voltarAoLadrilho();
      if (pen) { sim.somar(-pen); sim.penalidades += pen; sim.evento('penalidade', 'Desconto de ' + pen + ' pontos pela reposição', { pts: -pen }); }
    }
  }
  const acabou = () => sim.fim || sim.falha;
  function quadro(agora) {
    if (!rodando) return;
    if (rapido) {
      let n = 0;
      while (!acabou() && n < 8000) { passo(); n++; }
    } else {
      resto += Math.min(0.05, Math.max(0, (agora - anterior) / 1000)) * st.vel; anterior = agora;
      while (resto >= DT && !acabou()) { passo(); resto -= DT; }
    }
    pintar(); hudAtual();
    if (acabou()) return fimRodada();
    if (rapido) setTimeout(() => requestAnimationFrame(quadro), 0); else requestAnimationFrame(quadro);
  }
  function fimRodada() {
    const rec = criarRegistro(sim, { contexto: 'competicao', rotulo: 'Rodada ' + rodada + '/' + regras().rodadas + ' · ' + regras().nome, programaNome: NOME_FONTE[estado.fonteProg] });
    Registro.adicionar(rec); resultados.push(rec);
    if (TELAS.desempenho) TELAS.desempenho.avisarNovo();
    if (rodada < regras().rodadas) return setTimeout(novaRodada, rapido ? 0 : 600);
    rodando = false;
    $('#comp-iniciar').disabled = false; $('#comp-rapida').disabled = false; $('#comp-parar').disabled = true;
    relatorio();
  }
  function parar() {
    rodando = false;
    const i = $('#comp-iniciar'); if (i) { i.disabled = false; $('#comp-rapida').disabled = false; $('#comp-parar').disabled = true; }
    if (resultados.length) relatorio();
  }

  function relatorio() {
    const R = $('#comp-relatorio'); if (!R || !resultados.length) return;
    const rg = regras(), total = totalRodadas(resultados, rg), melhor = resultados.reduce((a, b) => b.resultado.pontos > a.resultado.pontos ? b : a);
    const q = quebraPontos(melhor);
    const probs = [];
    resultados.forEach((r, i) => problemasDe(r).filter(p => p.nivel !== 'info').forEach(p => probs.push({ i, p })));
    R.textContent = '';
    R.append(cartao('Relatório da prova', [
      el('div', { class: 'kpis' }, kpi(rg.descartarMenor && resultados.length >= 3 ? 'Total (sem a menor)' : 'Total das rodadas', total + ' pts'), kpi('Melhor rodada', melhor.resultado.pontos + ' pts', 'rodada ' + (resultados.indexOf(melhor) + 1)),
        kpi('Tempo da melhor', fmt(melhor.resultado.tempo, 1) + ' s'), kpi('Concluídas', resultados.filter(r => r.resultado.fim === 'chegada' || r.resultado.fim === 'resgate').length + ' / ' + resultados.length)),
      tabela(['Rodada', 'Resultado', { t: 'Pontos', num: true }, { t: 'Tempo (s)', num: true }, { t: 'Falhas', num: true }, { t: 'Repos.', num: true }, { t: 'Colisões', num: true }, ''],
        resultados.map((r, i) => ({ id: r.id, c: [String(i + 1), resultadoTexto(r), String(r.resultado.pontos), fmt(r.resultado.tempo, 1), String(r.resultado.falhas), String(r.resultado.reposicoes), String(r.resultado.colisoes),
          el('button', { onclick: e => { e.stopPropagation(); TELAS.replay.abrirExecucao(r.id); } }, 'Replay')] }))),
      el('h2', null, 'De onde vieram os pontos da melhor rodada'),
      Graf.barras({ itens: [{ rotulo: 'ladrilhos', valor: q.ladrilhos, cor: 'var(--s1)' }, { rotulo: 'chegada', valor: q.chegada, cor: 'var(--s3)' }, { rotulo: 'vítimas', valor: q.vitimas, cor: 'var(--s4)' }, ...(q.checkpoints ? [{ rotulo: 'checkpoints', valor: q.checkpoints, cor: 'var(--s2)' }] : []), ...(q.multiplicadores ? [{ rotulo: 'multiplicadores', valor: q.multiplicadores, cor: 'var(--s5)' }] : []), { rotulo: 'descontos', valor: q.penalidades, cor: 'var(--bad)' }], larg: 420, alt: 170, yTitulo: 'pontos', rotulo: 'Pontos por origem' }),
      probs.length ? el('ul', { class: 'diag' }, ...probs.slice(0, 12).map(({ i, p }) => el('li', null, selo(p.nivel, p.nivel), el('span', null, 'Rodada ' + (i + 1) + ': ' + p.texto), p.dica ? el('small', null, p.dica) : null))) : el('p', { class: 'nota' }, 'Nenhum problema de navegação foi detectado nas rodadas.'),
      el('div', { class: 'linha-botoes' },
        el('button', { class: 'principal', onclick: () => TELAS.replay.abrirExecucao(melhor.id) }, 'Ver replay da melhor rodada'),
        el('button', { id: 'comp-exp-csv', onclick: () => baixar('prova_' + nomeArquivo() + '.csv', Registro.paraCSV(resultados)) }, 'Exportar CSV'),
        el('button', { id: 'comp-exp-txt', onclick: () => baixar('relatorio_' + nomeArquivo() + (NO_CLAUDE ? '.txt' : '.txt'), relatorioTexto(resultados, rg)) }, 'Exportar relatório (texto)'))
    ], { dir: [selo('simulação', 'sim')] }));
  }

  /* escolhe a prova; um desafio do editor traz as próprias regras, ruído e física */
  function escolher(v) {
    st.prova = v;
    if (v.startsWith('d:')) {
      const d = TELAS.desafios.lista().find(q => q.id === v.slice(2));
      if (d) { estado.regras = normalizarRegras(d.regras); st.ruido = !!d.ruido; estado.fisica.modo = d.fisica; salvarLocal(); avisar('Desafio "' + d.nome + '": regras, ruído e física ajustados.'); }
    }
    montar();
  }
  MODULOS.competicao = {
    escolher,
    iniciar() { montar(); }, abrir() { if (!rodando) montar(); }, atualizar() { if (!rodando && abaAtual === 'competicao') { sim = null; montar(); } },
    fechar() { if (rodando) parar(); }, ultimo: () => resultados,
  };
  return MODULOS.competicao;
})();

TELAS.competicao = Competicao;
