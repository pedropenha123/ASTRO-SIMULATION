/* ===== Tela Replay: reprodução de execuções gravadas. ===== */
import { clonar } from '../../../nucleo/matematica.js';
import { Registro } from '../../../servicos/analise/armazenamento.js';
import { problemasDe } from '../../../servicos/analise/problemas.js';
import { colunas } from '../../../servicos/analise/registro.js';
import { Sim } from '../../../simulacao/sim.js';
import { baixar } from '../../app/arquivos.js';
import { abrirAba } from '../../app/navegacao.js';
import { MODULOS, TELAS } from '../../app/telas.js';
import { desenharRobo, pintarArena } from '../../base/arena.js';
import { campoL, cartao, kpi, opcoes, resultadoTexto, selo, seloOrigem, tabela, topoMod } from '../../base/componentes.js';
import { $, el } from '../../base/dom.js';
import { corSerie, fmt, quando } from '../../base/formato.js';
import { Graf, ajustarArena, caminhoDe, serieDe } from '../../base/graficos.js';

const Replay = (() => {
  const CANAIS_GRAF = [
    ['vel', 'Velocidade das rodas (cm/s)', ['vl', 'vr']],
    ['erro', 'Distância do sensor à linha (cm)', ['erro']],
    ['luz', 'Sensores de linha (0 a 100)', null],
    ['dist', 'Ultrassônico (cm)', null],
    ['incl', 'Inclinação (°) e altura (cm)', ['incl', 'z']],
    ['yaw', 'Giroscópio: ângulo (°)', ['yaw']],
    ['enc', 'Encoders (graus)', ['encE', 'encD']],
  ];
  const NOMES = { vl: 'roda esquerda', vr: 'roda direita', erro: 'erro', incl: 'inclinação', z: 'altura', yaw: 'yaw', encE: 'encoder E', encD: 'encoder D' };
  const NOMES_SENSOR = { ee: 'extrema esq.', e: 'esquerdo', m: 'meio', d: 'direito', dd: 'extrema dir.', ce: 'cor esq.', cd: 'cor dir.' };
  const COR_TXT = ['preto', 'branco', 'verde', 'vermelho'];
  const st = { id: null, t: 0, tocando: false, vel: 1, graf: 'vel' };
  let rec = null, rs = null, C = null, tmax = 0, passo = 0.1, cv = null, cx = null, ultimo = 0, trilha = [], grafEl = null, eventosVit = [];
  const raiz = () => $('#v-replay');
  const temTraco = r => r && r.amostras && r.amostras.length > 3 && r.canais.length;

  /* amostra interpolada no tempo T: devolve {i, f} para ler as linhas vizinhas */
  function posicao(T) {
    const A = rec.amostras;
    let lo = 0, hi = A.length - 1;
    while (lo < hi - 1) { const m = (lo + hi) >> 1; if (A[m][C.t] <= T) lo = m; else hi = m; }
    const a = A[lo], b = A[Math.min(lo + 1, A.length - 1)], d = b[C.t] - a[C.t];
    return { i: lo, a, b, f: d > 1e-9 ? Math.min(1, Math.max(0, (T - a[C.t]) / d)) : 0 };
  }
  const lerp = (p, c) => p.a[c] + (p.b[c] - p.a[c]) * p.f;
  function lerpAng(p) {
    let d = p.b[C.th] - p.a[C.th];
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return p.a[C.th] + d * p.f;
  }

  /* o robô do replay é um Sim de verdade, montado com o robô e a pista guardados na execução */
  function montarSim() {
    rs = new Sim(clonar(rec.robo.snap), clonar(rec.pista.snap), { vars: [], funcs: [], main: [] }, { fisica: rec.fisica, regras: rec.regras, livre: true, gravar: false });
    eventosVit = rec.eventos.filter(e => e.v !== undefined && e.acao);
  }
  function vitimasEm(T) {
    if (!rs || !rs.vitimas) return false;
    let garra = false;
    rs.vitimas.forEach(v => { const o = rec.pista.snap.cenario && rec.pista.snap.cenario.vitimas[rs.vitimas.indexOf(v)]; if (o) { v.x = o.x; v.y = o.y; v.st = 'livre'; } });
    for (const e of eventosVit) {
      if (e.t > T) break;
      const v = rs.vitimas[e.v]; if (!v) continue;
      if (e.acao === 'pegou') { v.st = 'presa'; garra = true; }
      else { v.x = e.vx; v.y = e.vy; v.st = e.tipo === 'resgate' ? 'resgatada' : 'livre'; garra = false; }
    }
    return garra;
  }

  function quadroAtual() {
    if (!rec || !rs) return;
    const T = Math.min(tmax, Math.max(0, st.t)), p = posicao(T);
    rs.x = lerp(p, C.x); rs.y = lerp(p, C.y); rs.th = lerpAng(p); rs.t = T;
    const garraFechada = vitimasEm(T);
    rs.garraAberta = !garraFechada;
    rs.segurando = null;
    if (garraFechada && rs.garraPt) {
      const v = rs.vitimas.find(q => q.st === 'presa'), q = rs.mundo(rs.garraPt[0], rs.garraPt[1]);
      if (v) { v.x = q[0]; v.y = q[1]; }
    }
    const k = ajustarArena(cv, rec.pista.snap, 680);
    cx.setTransform(k, 0, 0, k, 0, 0);
    const ate = p.i + 1;
    pintarArena(cx, rec.pista.snap, rs, { rastros: [{ pts: trilha, cor: 'rgba(120,130,140,.45)', largura: 0.5 }, { pts: trilha.slice(0, ate + 1).concat([[rs.x, rs.y]]), cor: 'rgba(232,100,12,.85)', largura: 0.9 }] });
    desenharRobo(cx, rs);
    leituras(p, T);
    if (grafEl) grafEl.moverCursor(T);
    const dl = $('#rp-slider'); if (dl && document.activeElement !== dl) dl.value = String(T);
    $('#rp-tempo').textContent = fmt(T, 1) + ' / ' + fmt(tmax, 1) + ' s';
  }

  function leituras(p, T) {
    const L = $('#rp-leit'); if (!L) return;
    const v = c => C[c] === undefined ? null : lerp(p, C[c]), at = c => C[c] === undefined ? null : p.a[C[c]];
    const bl = at('bl');
    const linhas = [];
    linhas.push(['Posição', `x ${fmt(v('x'))}  y ${fmt(v('y'))} cm`]);
    linhas.push(['Direção', fmt(((lerpAng(p) * 180 / Math.PI) % 360 + 360) % 360, 0) + '°']);
    linhas.push(['Motores', `E ${fmt(v('vl'))}  D ${fmt(v('vr'))} cm/s`]);
    linhas.push(['Giroscópio', fmt(v('yaw')) + '°']);
    if (C.incl !== undefined) linhas.push(['Inclinação / altura', `${fmt(v('incl'), 0)}° / ${fmt(v('z'))} cm`]);
    if (C.erro !== undefined) linhas.push(['Erro de linha', fmt(v('erro'), 2) + ' cm']);
    linhas.push(['Encoders', `E ${fmt(v('encE'), 0)}°  D ${fmt(v('encD'), 0)}°`]);
    for (const c of rec.canais) {
      if (c.startsWith('luz_')) linhas.push(['Linha ' + (NOMES_SENSOR[c.slice(4)] || c.slice(4)), fmt(at(c), 0)]);
      else if (c.startsWith('cor_')) linhas.push(['Cor ' + (NOMES_SENSOR[c.slice(4)] || c.slice(4)), COR_TXT[at(c)] || '—']);
      else if (c.startsWith('dist_')) linhas.push(['Ultrassônico ' + c.slice(5), at(c) >= 400 ? 'sem eco' : fmt(at(c)) + ' cm']);
    }
    L.textContent = '';
    for (const [a, b] of linhas) L.append(el('tr', null, el('td', null, a), el('td', { class: 'num' }, b)));
    const dec = $('#rp-decisao');
    dec.textContent = rec.programa.tipo === 'javascript' ? 'Programa em JavaScript: a execução não marca blocos. Veja os eventos ao lado.' : (bl >= 0 && rec.blocos[bl] ? rec.blocos[bl] : 'Nenhum bloco em execução');
    const seq = [];
    if (C.bl !== undefined) for (let i = p.i; i >= 0 && seq.length < 5; i--) { const b = rec.amostras[i][C.bl]; if (b >= 0 && rec.blocos[b] && rec.blocos[b] !== seq[seq.length - 1]) seq.push(rec.blocos[b]); }
    $('#rp-seq').textContent = seq.length > 1 ? 'Antes: ' + seq.slice(1).join(' ← ') : '';
    const ev = rec.eventos.filter(e => e.t <= T).slice(-1)[0];
    $('#rp-ultimo').textContent = ev ? `Último evento (${fmt(ev.t, 1)} s): ${ev.texto}` : 'Nenhum evento até aqui.';
  }

  /* gráfico do canal escolhido, com o cursor andando junto com o replay */
  function montarGrafico() {
    const alvo = $('#rp-graf'); if (!alvo) return;
    alvo.textContent = '';
    const def = CANAIS_GRAF.find(c => c[0] === st.graf);
    let canais = def[2];
    if (st.graf === 'luz') canais = rec.canais.filter(c => c.startsWith('luz_'));
    if (st.graf === 'dist') canais = rec.canais.filter(c => c.startsWith('dist_'));
    canais = (canais || []).filter(c => C[c] !== undefined);
    if (!canais.length) { alvo.append(el('p', { class: 'nota' }, 'Esta execução não tem esse sensor.')); grafEl = null; return; }
    const series = canais.map((c, i) => ({ nome: NOMES[c] || (c.startsWith('luz_') ? 'linha ' + (NOMES_SENSOR[c.slice(4)] || c.slice(4)) : c.startsWith('dist_') ? 'ultra ' + c.slice(5) : c), dados: serieDe(rec, c, null).map(q => [q[0], c.startsWith('dist_') ? Math.min(150, q[1]) : q[1]]), cor: corSerie(i) }));
    const marcas = problemasDe(rec).filter(q => q.nivel !== 'info' && q.t !== undefined).map(q => ({ x: q.t, cor: 'var(--bad)' }));
    grafEl = Graf.linhas({ series, larg: 680, alt: 200, xTitulo: 'tempo (s)', xMin: 0, xMax: Math.max(tmax, 1), marcas, rotulo: def[1] });
    alvo.append(grafEl);
    if (marcas.length) alvo.append(el('p', { class: 'nota' }, 'Linhas tracejadas vermelhas marcam os problemas encontrados na execução.'));
  }

  function listaEventos() {
    const alvo = $('#rp-eventos'); alvo.textContent = '';
    const probs = problemasDe(rec);
    if (probs.length) alvo.append(el('ul', { class: 'diag' }, ...probs.map(q => el('li', { class: 'clic', onclick: () => ir(q.t) }, selo(q.nivel, q.nivel), el('span', null, (q.t !== undefined ? fmt(q.t, 1) + ' s · ' : '') + q.texto), q.dica ? el('small', null, q.dica) : null))));
    else alvo.append(el('p', { class: 'nota' }, 'Nenhum problema de navegação nesta execução.'));
    const ev = rec.eventos;
    alvo.append(el('h4', null, 'Eventos (' + ev.length + ')'),
      tabela([{ t: 't (s)', num: true }, 'Tipo', 'O que aconteceu'], ev.map((e, i) => ({ id: String(i), c: [fmt(e.t, 1), e.tipo, e.texto] })), { aoClicar: i => ir(ev[+i].t) }));
  }

  function ir(T) { st.t = Math.min(tmax, Math.max(0, T)); pausar(); quadroAtual(); }
  function tocar() {
    if (!rec) return;
    if (st.t >= tmax - 1e-6) st.t = 0;
    st.tocando = true; ultimo = performance.now();
    $('#rp-play').textContent = '⏸ Pausar';
    requestAnimationFrame(laco);
  }
  function pausar() { st.tocando = false; const b = $('#rp-play'); if (b) b.textContent = '▶ Reproduzir'; }
  function laco(agora) {
    if (!st.tocando) return;
    st.t += Math.min(0.1, (agora - ultimo) / 1000) * st.vel; ultimo = agora;
    if (st.t >= tmax) { st.t = tmax; pausar(); }
    quadroAtual();
    if (st.tocando) requestAnimationFrame(laco);
  }

  function carregar(id) {
    pausar();
    const r = Registro.obter(id);
    st.id = id; rec = r; rs = null;
    montar();
  }

  function montar() {
    const R = raiz();
    R.textContent = '';
    const lista = Registro.carregar();
    const sel = opcoes([['', lista.length ? 'Escolha uma execução…' : 'Nenhuma execução gravada ainda']].concat(lista.map(r => [r.id, `${quando(r.quando)} · ${r.pista.nome} · ${r.resultado.pontos} pts · ${fmt(r.resultado.tempo, 1)} s${temTraco(r) ? '' : ' (sem trilha)'}`])), st.id || '', v => { if (v) carregar(v); }, 'rp-sel');
    const topo = topoMod('Replay de execuções', 'Reproduz o que o robô fez na simulação, usando as amostras gravadas a cada 0,1 s: posição, motores, sensores, bloco em execução e eventos. Execuções feitas no robô de verdade não têm trilha.');
    if (!rec || !temTraco(rec)) {
      R.append(el('div', { class: 'mod-pag' }, topo, cartao('Execução', [el('div', { class: 'campos-l' }, campoL('Execução gravada', sel)),
        el('p', { class: 'nota' }, !lista.length ? 'Rode uma prova na aba Competição, ou rode o robô na aba Pista. Cada execução fica guardada aqui.' : (rec && !temTraco(rec) ? 'Essa execução não tem trilha gravada. Só as 6 execuções mais recentes guardam a trilha completa, para não encher o armazenamento do navegador.' : 'Escolha uma execução na lista.'))])));
      return;
    }
    C = colunas(rec); passo = rec.passo || 0.1; tmax = rec.amostras[rec.amostras.length - 1][C.t];
    trilha = caminhoDe(rec); st.t = Math.min(st.t, tmax);
    montarSim();
    cv = el('canvas', { class: 'arena-mod', id: 'rp-arena', 'aria-label': 'Replay na arena' }); cx = cv.getContext('2d');
    const rr = rec.resultado;
    const controles = el('div', { class: 'linha-botoes' },
      el('button', { class: 'principal', id: 'rp-play', onclick: () => st.tocando ? pausar() : tocar() }, '▶ Reproduzir'),
      el('button', { id: 'rp-ini', onclick: () => ir(0) }, '⏮ Início'),
      el('button', { id: 'rp-menos', onclick: () => ir(st.t - passo) }, '◀ −0,1 s'),
      el('button', { id: 'rp-mais', onclick: () => ir(st.t + passo) }, '+0,1 s ▶'),
      campoL('Velocidade', opcoes([['0.25', '0,25×'], ['0.5', '0,5×'], ['1', '1×'], ['2', '2×'], ['4', '4×'], ['8', '8×']], String(st.vel), v => { st.vel = +v; }, 'rp-vel')),
      el('span', { id: 'rp-tempo', class: 'relogio' }, ''));
    const slider = el('input', { type: 'range', id: 'rp-slider', min: '0', max: String(tmax), step: String(passo / 2), value: String(st.t), 'aria-label': 'Tempo do replay' });
    slider.addEventListener('input', () => { pausar(); st.t = +slider.value; quadroAtual(); });
    const gsel = opcoes(CANAIS_GRAF.map(c => [c[0], c[1]]), st.graf, v => { st.graf = v; montarGrafico(); quadroAtual(); }, 'rp-gsel');
    R.append(el('div', { class: 'mod-pag' }, topo,
      el('div', { class: 'grade' },
        cartao('Execução', [el('div', { class: 'campos-l' }, campoL('Execução gravada', sel)),
          el('div', { class: 'kpis' }, kpi('Origem', rec.origem === 'real' ? 'real' : 'simulado'), kpi('Resultado', resultadoTexto(rec)), kpi('Pontos', rr.pontos + (rr.pontosMax ? ' / ' + rr.pontosMax : '')), kpi('Tempo', fmt(rr.tempo, 1) + ' s'), kpi('Robô', rec.robo.nome), kpi('Física', rec.fisica.modo + (rec.ruido ? ' + ruído' : ''))),
          el('p', { class: 'nota' }, 'Pista: ' + rec.pista.nome + ' · Programa: ' + rec.programa.nome + ' · ' + quando(rec.quando)),
          el('div', { class: 'arena-quadro' }, cv), slider, controles], { dir: [seloOrigem(rec)] }),
        cartao('Estado no instante', [
          el('h4', null, 'Decisão do programa'), el('div', { id: 'rp-decisao', class: 'decisao' }), el('p', { id: 'rp-seq', class: 'nota' }), el('p', { id: 'rp-ultimo', class: 'nota' }),
          el('table', { class: 'tab compacta' }, el('tbody', { id: 'rp-leit' })),
          el('div', { class: 'linha-botoes' }, el('button', { id: 'rp-json', onclick: () => baixar('execucao_' + rec.id + '.json', JSON.stringify(rec)) }, 'Exportar esta execução (JSON)'))])),
      cartao('Gráfico no tempo', [el('div', { class: 'campos-l' }, campoL('Canal', gsel)), el('div', { id: 'rp-graf' })]),
      cartao('Problemas e eventos', [el('div', { id: 'rp-eventos' })])));
    montarGrafico(); listaEventos(); quadroAtual();
  }

  MODULOS.replay = {
    iniciar() { montar(); },
    abrir() { montar(); },
    fechar() { pausar(); },
    atualizar() { },
    projetoAberto() { st.id = null; rec = null; },
  };
  return {
    abrirExecucao(id, t) { st.id = id; rec = Registro.obter(id); st.t = 0; abrirAba('replay'); if (t) ir(t); },
    simAtual: () => rs, estado: () => st,
  };
})();

TELAS.replay = Replay;
