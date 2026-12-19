/* ===== Tela Sensores: laboratório de sensores. ===== */
import { mapa } from '../../../dominio/pista/pistas.js';
import { LADRILHO } from '../../../nucleo/constantes.js';
import { Est, clonar } from '../../../nucleo/matematica.js';
import { COD_COR } from '../../../simulacao/programa-js.js';
import { Sim } from '../../../simulacao/sim.js';
import { avisar, estado, opcoesSim, programaAtual } from '../../app/estado.js';
import { abaAtual } from '../../app/navegacao.js';
import { MODULOS, TELAS } from '../../app/telas.js';
import { desenharRobo, pintarArena } from '../../base/arena.js';
import { campoL, cartao, kpi, numero, opcoes, selo, tabela, topoMod } from '../../base/componentes.js';
import { $, el } from '../../base/dom.js';
import { corSerie, fmt } from '../../base/formato.js';
import { Graf, ajustarArena } from '../../base/graficos.js';

const Sensores = (() => {
  const BANCADA = { nome: 'Bancada de sensores', cols: 5, rows: 3, angulo: 20,
    celulas: mapa([[0, 1, 'reta', 1], [1, 1, 'verdeD', 1], [2, 1, 'reta', 1], [3, 1, 'rampaSobe', 1], [4, 1, 'planalto', 1]]),
    cenario: { partida: { x: 14, y: 45, graus: 90 }, paredes: true, obstaculos: [{ x: 84, y: 66, w: 7, h: 20 }], vitimas: [], zona: null } };
  const POSES = [['linha', 'Início da linha', { x: 14, y: 45, g: 90 }], ['verde', 'Antes do marcador verde', { x: 36, y: 45, g: 90 }], ['obst', 'Diante do obstáculo', { x: 30, y: 76, g: 90 }], ['rampa', 'Antes da rampa', { x: 96, y: 45, g: 90 }]];
  const DT = 0.005, HZ = 20, JAN = 12;
  const NOME_COR = ['preto', 'branco', 'verde', 'vermelho'];
  const NOMES = { ee: 'extrema esquerda', e: 'esquerdo', m: 'meio', d: 'direito', dd: 'extrema direita', ce: 'cor esquerdo', cd: 'cor direito', frente: 'frente', tras: 'trás', esq: 'esquerda', dir: 'direita' };
  const st = { fonte: 'manual', vel: 1, ruido: true, pot: 50 };
  let sim = null, rodando = false, ultimo = 0, resto = 0, acum = 0, ultimoGraf = 0, buf = [], cv = null, cx = null, arrasto = false;
  const teclas = new Set(); const pad = { f: 0, g: 0 };
  const raiz = () => $('#v-sensores');

  function criar() {
    buf = []; resto = 0; acum = 0;
    if (st.fonte === 'programa') sim = new Sim(estado.robo, estado.pista, programaAtual(), opcoesSim({ ruido: st.ruido, gravar: false }));
    else sim = new Sim(clonar(estado.robo), clonar(BANCADA), { vars: [], funcs: [], main: [] }, { fisica: estado.fisica, regras: { tempoMax: 1800 }, ruido: st.ruido, livre: true });
    amostrar();
  }

  function amostrar() {
    const g = sim.g, v = { t: sim.t, vl: sim.vl, vr: sim.vr, incl: sim.incl, encE: sim.enc[0], encD: sim.enc[1] };
    for (const k in g.linha) v['luz_' + k] = sim.luz(k);
    for (const k in g.cor) v['cor_' + k] = COD_COR[sim.cor(k)];
    for (const k in g.ultra) {
      v['dist_' + k] = Math.min(150, sim.dist(k));
      const r = sim.ruido; sim.ruido = false; v['distReal_' + k] = Math.min(150, sim.dist(k)); sim.ruido = r;
    }
    const gy = sim.gyro(); v.yaw = gy.yaw; v.yawReal = sim.th * 180 / Math.PI;
    buf.push(v);
    while (buf.length && buf[0].t < sim.t - JAN - 0.5) buf.shift();
  }
  const serie = (k) => buf.filter(b => b[k] !== undefined).map(b => [b.t, b[k]]);

  function comandoManual() {
    let f = pad.f, gi = pad.g;
    if (teclas.has('ArrowUp') || teclas.has('w')) f += 1;
    if (teclas.has('ArrowDown') || teclas.has('s')) f -= 1;
    if (teclas.has('ArrowRight') || teclas.has('d')) gi += 1;
    if (teclas.has('ArrowLeft') || teclas.has('a')) gi -= 1;
    const p = st.pot;
    return [Math.max(-100, Math.min(100, p * (f + gi))), Math.max(-100, Math.min(100, p * (f - gi)))];
  }

  function laco(agora) {
    if (!rodando) return;
    resto += Math.min(0.05, Math.max(0, (agora - ultimo) / 1000)) * st.vel; ultimo = agora;
    while (resto >= DT) {
      if (st.fonte === 'manual') { const [e, d] = comandoManual(); sim.motores(e, d); }
      sim.step(DT); resto -= DT; acum += DT;
      if (acum >= 1 / HZ) { acum -= 1 / HZ; amostrar(); }
      if (sim.fim || sim.falha) break;
    }
    if (sim.fim === 'tempo' && st.fonte === 'manual') { criar(); }
    pintar();
    if (agora - ultimoGraf > 110) { ultimoGraf = agora; graficos(); }
    if (sim.fim || sim.falha) { parar(); avisar('O programa terminou: ' + (sim.falha ? sim.falha : 'fim da prova') + '.'); return graficos(); }
    requestAnimationFrame(laco);
  }
  function iniciar() {
    if (rodando) return;
    if (!sim || sim.fim || sim.falha) criar();
    rodando = true; ultimo = performance.now();
    $('#sn-play').textContent = '⏸ Pausar';
    requestAnimationFrame(laco);
  }
  function parar() { rodando = false; const b = $('#sn-play'); if (b) b.textContent = '▶ Iniciar'; }

  function pintar() {
    if (!cv || !sim) return;
    const k = ajustarArena(cv, sim.pista, 560);
    cx.setTransform(k, 0, 0, k, 0, 0);
    pintarArena(cx, sim.pista, sim); desenharRobo(cx, sim);
  }
  const posicaoDe = e => { const r = cv.getBoundingClientRect(), k = sim.pista.cols * LADRILHO / r.width; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };

  function posicionar(x, y, graus) {
    sim.x = x; sim.y = y; sim.th = graus * Math.PI / 180; sim.rastro = []; sim.al = sim.ar = 0; sim.vl = sim.vr = 0; sim.enc = [0, 0]; sim.yawErro = 0; buf = []; amostrar(); pintar(); graficos();
  }

  /* ---------- painéis ---------- */
  function cartaoSensor(titulo, nota, corpo, tem) {
    return cartao(titulo, tem ? corpo : [el('p', { class: 'nota' }, 'O robô montado não tem esse sensor. Adicione-o na aba Montar.')], { dir: [selo('simulação', 'sim')] });
  }
  function valoresLinha(ks, f, c) { return el('div', { class: 'kpis' }, ...ks.map(k => kpi(NOMES[k] || k, f(k)))); }

  function graficos() {
    const A = $('#sn-paineis'); if (!A || !sim) return;
    const g = sim.g, t = sim.t, xMin = Math.max(0, t - JAN), xMax = Math.max(JAN, t);
    const ult = buf[buf.length - 1] || {}, sc = (ks, pre) => ks.map((k, i) => ({ nome: NOMES[k] || k, dados: serie(pre + k), cor: corSerie(i) }));
    const L = Object.keys(g.linha), C = Object.keys(g.cor), U = Object.keys(g.ultra);
    A.textContent = '';
    A.append(
      cartaoSensor('Sensores de linha (refletância)', '', [
        valoresLinha(L, k => fmt(ult['luz_' + k], 0)),
        Graf.linhas({ series: sc(L, 'luz_'), larg: 560, alt: 190, xMin, xMax, yMin: 0, yMax: 100, xTitulo: 'tempo (s)', yTitulo: 'luz (0 = preto, 100 = branco)', faixas: [{ y0: 0, y1: 50, cor: 'var(--ink)', opacidade: 0.06 }], rotulo: 'Leitura dos sensores de linha' }),
        el('p', { class: 'nota' }, 'Os sensores de linha por refletância usam luz infravermelha; é isso que este painel simula. O robô não tem um sensor infravermelho de proximidade separado. Faixa cinza: abaixo de 50 o sensor considera "preto".')], L.length),
      cartaoSensor('Sensores de cor', '', [
        el('div', { class: 'kpis' }, ...C.map(k => { const c = NOME_COR[ult['cor_' + k]]; return kpi(NOMES[k], c || '—'); })),
        Graf.linhas({ series: sc(C, 'cor_').map(s => Object.assign(s, { passo: true })), larg: 560, alt: 150, xMin, xMax, yMin: -0.2, yMax: 3.2, xTitulo: 'tempo (s)', yTitulo: '0 preto · 1 branco · 2 verde · 3 vermelho', rotulo: 'Cor lida' })], C.length),
      cartaoSensor('Ultrassônico', '', [
        el('div', { class: 'kpis' }, ...U.map(k => kpi(NOMES[k] || k, ult['dist_' + k] >= 150 ? 'sem eco' : fmt(ult['dist_' + k]) + ' cm', 'real ' + (ult['distReal_' + k] >= 150 ? '—' : fmt(ult['distReal_' + k]) + ' cm')))),
        Graf.linhas({ series: U.flatMap((k, i) => [{ nome: 'lido ' + (NOMES[k] || k), dados: serie('dist_' + k), cor: corSerie(i) }, { nome: 'real ' + (NOMES[k] || k), dados: serie('distReal_' + k), cor: corSerie(i + 2), tracejado: true }]), larg: 560, alt: 190, xMin, xMax, yMin: 0, yMax: 150, xTitulo: 'tempo (s)', yTitulo: 'cm (150 = sem eco)', rotulo: 'Distância lida e real' }),
        el('p', { class: 'nota' }, st.ruido ? 'Ruído ligado: a diferença entre as linhas é o erro do sensor.' : 'Ruído desligado: lido e real coincidem.')], U.length),
      cartao('Giroscópio', [
        el('div', { class: 'kpis' }, kpi('Ângulo lido', fmt(ult.yaw) + '°'), kpi('Ângulo real', fmt(ult.yawReal) + '°'), kpi('Erro', fmt((ult.yaw || 0) - (ult.yawReal || 0), 2) + '°'), kpi('Inclinação', fmt(ult.incl, 0) + '°')),
        Graf.linhas({ series: [{ nome: 'lido', dados: serie('yaw'), cor: 'var(--s1)' }, { nome: 'real', dados: serie('yawReal'), cor: 'var(--s3)', tracejado: true }], larg: 560, alt: 180, xMin, xMax, xTitulo: 'tempo (s)', yTitulo: 'graus', rotulo: 'Ângulo do giroscópio' }),
        el('p', { class: 'nota' }, 'Deriva e ruído do giroscópio ficam na aba Diagnóstico e física.')], { dir: [selo('simulação', 'sim')] }),
      cartao('Encoders e motores', [
        el('div', { class: 'kpis' }, kpi('Encoder E', fmt(ult.encE, 0) + '°'), kpi('Encoder D', fmt(ult.encD, 0) + '°'), kpi('Roda E', fmt(ult.vl) + ' cm/s'), kpi('Roda D', fmt(ult.vr) + ' cm/s')),
        Graf.linhas({ series: [{ nome: 'encoder E', dados: serie('encE'), cor: 'var(--s1)' }, { nome: 'encoder D', dados: serie('encD'), cor: 'var(--s2)' }], larg: 560, alt: 160, xMin, xMax, xTitulo: 'tempo (s)', yTitulo: 'graus', rotulo: 'Encoders' }),
        Graf.linhas({ series: [{ nome: 'roda E', dados: serie('vl'), cor: 'var(--s1)' }, { nome: 'roda D', dados: serie('vr'), cor: 'var(--s2)' }], larg: 560, alt: 150, xMin, xMax, xTitulo: 'tempo (s)', yTitulo: 'cm/s', rotulo: 'Velocidade das rodas' })], { dir: [selo('simulação', 'sim')] }));
    estatistica();
  }

  /* estatísticas dos últimos 12 s: valor atual, mínimo, máximo, média, desvio e limiar sugerido para a luz */
  function estatistica() {
    const T = $('#sn-estat'); if (!T) return;
    const chaves = Object.keys(buf[buf.length - 1] || {}).filter(k => k !== 't' && !k.startsWith('distReal_') && k !== 'yawReal');
    const rot = k => k.startsWith('luz_') ? 'Linha ' + (NOMES[k.slice(4)] || k.slice(4)) : k.startsWith('cor_') ? 'Cor ' + NOMES[k.slice(4)] : k.startsWith('dist_') ? 'Ultrassônico ' + (NOMES[k.slice(5)] || k.slice(5)) : { vl: 'Roda esquerda (cm/s)', vr: 'Roda direita (cm/s)', incl: 'Inclinação (°)', encE: 'Encoder E (°)', encD: 'Encoder D (°)', yaw: 'Giroscópio (°)' }[k] || k;
    const linhas = chaves.filter(k => !k.startsWith('cor_')).map(k => {
      const v = buf.map(b => b[k]).filter(x => x !== undefined);
      const mn = Est.min(v), mx = Est.max(v);
      return { c: [rot(k), fmt(v[v.length - 1], 1), fmt(mn, 1), fmt(mx, 1), fmt(Est.media(v), 1), fmt(Est.desvio(v), 2), k.startsWith('luz_') ? (mx - mn > 25 ? fmt((mn + mx) / 2, 0) : 'passe pela linha') : ''] };
    });
    T.textContent = '';
    T.append(tabela(['Canal', { t: 'Agora', num: true }, { t: 'Mín.', num: true }, { t: 'Máx.', num: true }, { t: 'Média', num: true }, { t: 'Desvio', num: true }, { t: 'Limiar sugerido', num: true }], linhas), el('p', { class: 'nota' }, 'Janela dos últimos ' + JAN + ' s. O limiar sugerido de cada sensor de linha é o ponto médio entre o menor e o maior valor lido: passe o sensor pela linha e pelo branco para calibrar.'));
  }

  function montar() {
    const R = raiz();
    R.textContent = '';
    const temP = estado.fonteProg === 'js' ? true : estado.programa.main.length > 0;
    const fonte = opcoes([['manual', 'Direção manual na bancada'], ['programa', 'Programa atual na pista atual']], st.fonte, v => { st.fonte = v; parar(); criar(); pintar(); graficos(); montarControles(); }, 'sn-fonte');
    cv = el('canvas', { class: 'arena-mod', id: 'sn-arena', 'aria-label': 'Bancada de sensores' }); cx = cv.getContext('2d');
    cv.addEventListener('pointerdown', e => {
      if (st.fonte !== 'manual' || !sim) return;
      const [x, y] = posicaoDe(e);
      if (Math.hypot(x - sim.x, y - sim.y) < 12) { arrasto = true; cv.setPointerCapture(e.pointerId); }
    });
    cv.addEventListener('pointermove', e => { if (!arrasto) return; const [x, y] = posicaoDe(e); sim.x = Math.max(3, Math.min(sim.pista.cols * LADRILHO - 3, x)); sim.y = Math.max(3, Math.min(sim.pista.rows * LADRILHO - 3, y)); if (!rodando) { buf = []; amostrar(); pintar(); graficos(); } });
    cv.addEventListener('pointerup', () => { arrasto = false; });
    const botao = (rot, f, g, id) => { const b = el('button', { id, 'aria-label': rot }, rot); const liga = () => { pad.f = f; pad.g = g; }, desliga = () => { pad.f = 0; pad.g = 0; }; b.addEventListener('pointerdown', e => { e.preventDefault(); liga(); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, desliga)); return b; };
    const manual = el('div', { id: 'sn-manual', class: 'corpo-c', style: 'padding:0' },
      el('div', { class: 'linha-botoes' }, botao('▲', 1, 0, 'sn-f'), botao('◀', 0, -1, 'sn-e'), botao('▶', 0, 1, 'sn-d'), botao('▼', -1, 0, 'sn-t')),
      el('div', { class: 'campos-l' }, campoL('Potência (%)', numero(st.pot, 10, 100, 5, v => { st.pot = v; }, 'sn-pot'), 'Teclado: setas ou W A S D.')),
      el('div', { class: 'linha-botoes' }, ...POSES.map(([k, rot, p]) => el('button', { id: 'sn-pose-' + k, onclick: () => posicionar(p.x, p.y, p.g) }, rot)), el('button', { id: 'sn-gira', onclick: () => posicionar(sim.x, sim.y, sim.th * 180 / Math.PI + 15) }, 'Girar 15°')));
    const ruido = el('input', { type: 'checkbox', id: 'sn-ruido' }); ruido.checked = st.ruido;
    ruido.addEventListener('change', () => { st.ruido = ruido.checked; if (sim) sim.ruido = st.ruido; });
    const controles = el('div', { class: 'campos-l' }, campoL('Controle do robô', fonte), campoL('Velocidade', opcoes([['0.5', '0,5×'], ['1', '1×'], ['2', '2×']], String(st.vel), v => { st.vel = +v; }, 'sn-vel')), el('label', { class: 'marca-caixa' }, ruido, ' Ruído nos sensores'));
    R.append(el('div', { class: 'mod-pag' },
      topoMod('Laboratório de sensores', 'Coloque o robô numa bancada e veja o que cada sensor lê, em tempo real. Os valores vêm do simulador, com o robô e a física atuais; com o ruído ligado, eles variam como num sensor de verdade.'),
      el('div', { class: 'grade' },
        cartao('Bancada', [el('div', { class: 'arena-quadro' }, cv), controles,
          el('div', { class: 'linha-botoes' }, el('button', { class: 'principal', id: 'sn-play', onclick: () => rodando ? parar() : iniciar() }, '▶ Iniciar'), el('button', { id: 'sn-reset', onclick: () => { parar(); criar(); pintar(); graficos(); } }, '↺ Reiniciar')),
          manual, el('p', { class: 'nota', id: 'sn-nota' }, '')], { dir: [selo('simulação', 'sim')] }),
        cartao('Estatísticas', [el('div', { id: 'sn-estat' })], { dir: [selo('simulação', 'sim')] })),
      el('div', { id: 'sn-paineis', class: 'grade' })));
    montarControles();
    if (!sim) criar();
    pintar(); graficos();
    if (st.fonte === 'programa' && !temP) $('#sn-nota').textContent = 'O programa atual está vazio: o robô não vai se mover.';
  }
  function montarControles() {
    const m = $('#sn-manual'); if (m) m.hidden = st.fonte !== 'manual';
    const n = $('#sn-nota'); if (n) n.textContent = st.fonte === 'manual' ? 'Arraste o robô na bancada com o mouse ou o dedo. A bancada tem linha preta, marcador verde, rampa e um obstáculo.' : 'Roda o programa atual na pista atual (aba Pista) e mostra os sensores enquanto ele dirige.';
  }

  document.addEventListener('keydown', e => {
    if (abaAtual !== 'sensores' || e.target.matches('input,select,textarea')) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].includes(k)) { teclas.add(k); e.preventDefault(); }
  });
  document.addEventListener('keyup', e => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; teclas.delete(k); });
  window.addEventListener('blur', () => teclas.clear());

  MODULOS.sensores = {
    iniciar() { montar(); },
    abrir() { parar(); criar(); montar(); },
    fechar() { parar(); teclas.clear(); },
    atualizar(oque) { if (oque === 'robo' || oque === 'fisica') { parar(); criar(); pintar(); graficos(); } },
    projetoAberto() { parar(); criar(); },
  };
  return { sim: () => sim, iniciar, parar, estado: st };
})();

TELAS.sensores = Sensores;
