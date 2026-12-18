/* ===== Tela Editor de desafios. ===== */
import { PISTAS } from '../../../dominio/pista/pistas.js';
import { avisosPista, tracarRota } from '../../../dominio/pista/rota.js';
import { saneDesafios } from '../../../dominio/projeto.js';
import { LADRILHO } from '../../../nucleo/constantes.js';
import { novoId } from '../../../nucleo/ids.js';
import { clonar } from '../../../nucleo/matematica.js';
import { Registro } from '../../../servicos/analise/armazenamento.js';
import { DESAFIOS, avaliarDesafio } from '../../../servicos/ensino/desafios.js';
import { Sim } from '../../../simulacao/sim.js';
import { baixar, nomeArquivo } from '../../app/arquivos.js';
import { avisar, estado, programaAtual, salvarLocal } from '../../app/estado.js';
import { abrirAba } from '../../app/navegacao.js';
import { MODULOS, TELAS } from '../../app/telas.js';
import { pintarArena } from '../../base/arena.js';
import { campoL, cartao, kpi, listaAvisos, numero, opcoes, selo, tabela, topoMod } from '../../base/componentes.js';
import { $, el } from '../../base/dom.js';
import { ajustarArena } from '../../base/graficos.js';

const NIVEIS = { basico: 'básico', intermediario: 'intermediário', avancado: 'avançado' };

const NIVEL_PRESET = {
  basico: { ruido: false, fisica: 'basica', colisao: 'registrar' },
  intermediario: { ruido: true, fisica: 'basica', colisao: 'falha' },
  avancado: { ruido: true, fisica: 'realista', colisao: 'falha' },
};

const Desafios = (() => {
  const st = { sel: null, ferramenta: 'sel', obj: null, apagar: false, resultado: {}, base: 'vazia', modelo: 'curvas' };
  const raiz = () => $('#v-desafios');
  const lista_ = () => estado.desafios || (estado.desafios = []);
  const atual = () => lista_().find(d => d.id === st.sel) || null;
  const guardar = () => salvarLocal();
  const NIVEL_ID = { 'básico': 'basico', 'intermediário': 'intermediario', 'avançado': 'avancado' };
  const FERRAMENTAS = [['sel', 'Selecionar e mover'], ['obst', 'Obstáculo'], ['viva', 'Vítima viva'], ['morta', 'Vítima morta'], ['zona', 'Área de resgate'], ['partida', 'Partida'], ['apagar', 'Apagar']];
  let cv = null, cx = null, arrasto = null, previa = null;

  /* ---------- conversões ---------- */
  function criteriosDe(c) {
    const k = c.criterios, L = [];
    if (k.chegou) L.push(['chegou', 'Chegar ao fim da pista']);
    if (k.resgatadas > 0) L.push(['resgatadas', 'Levar pelo menos ' + k.resgatadas + ' vítima(s) à área de resgate', k.resgatadas]);
    if (k.pontos) L.push(['pontos', 'Fazer todos os pontos possíveis', 'max']);
    if (k.semFalha) L.push(['semFalha', 'Sem falhas de progresso']);
    if (k.semColisao) L.push(['semColisao', 'Sem colisões']);
    if (k.tempo > 0) L.push(['tempo', 'Terminar em até ' + k.tempo + ' s', k.tempo]);
    if (!L.length) L.push(['semErro', 'Programa sem erro de execução']);
    return L;
  }
  /* o mesmo desafio no formato que a Academia e a Competição usam */
  function pronto(c) {
    return { id: c.id, titulo: c.nome, nivel: NIVEIS[c.nivel], pista: () => clonar(c.pista), tempoMax: c.tempoMax, propria: true, ruido: c.ruido, fisica: c.fisica,
      regras: { nome: 'Desafio: ' + c.nome, tempoMax: c.tempoMax, vitimaViva: c.vitimaViva, vitimaMorta: c.vitimaMorta, bonusChegada: 0, colisao: c.colisao },
      objetivo: c.objetivo || 'Desafio criado no editor.', criterios: criteriosDe(c), dica: 'Desafio criado por você: edite os critérios e o cenário no Editor de desafios.' };
  }
  function deModelo(d) {
    const cr = { chegou: false, semFalha: false, semColisao: false, pontos: false, resgatadas: 0, tempo: 0 };
    for (const [k, , alvo] of d.criterios) { if (k === 'resgatadas' || k === 'tempo') cr[k] = alvo; else if (k in cr) cr[k] = true; }
    const r = d.regras || {};
    const pista = d.pista();
    if (!pista.cenario) pista.cenario = { partida: { x: 20, y: 45, graus: 90 }, paredes: false, obstaculos: [], vitimas: [], zona: null };
    return { id: novoId(), nome: d.titulo.slice(0, 30), objetivo: d.objetivo, nivel: NIVEL_ID[d.nivel] || 'basico', pista, tempoMax: d.tempoMax, ruido: false, fisica: 'basica',
      colisao: r.colisao || 'falha', vitimaViva: r.vitimaViva !== undefined ? r.vitimaViva : 30, vitimaMorta: r.vitimaMorta !== undefined ? r.vitimaMorta : 20, criterios: cr };
  }
  function vazio() {
    return { id: novoId(), nome: 'Novo desafio', objetivo: '', nivel: 'basico', tempoMax: 120, ruido: false, fisica: 'basica', colisao: 'registrar', vitimaViva: 30, vitimaMorta: 20,
      pista: { nome: 'Novo desafio', cols: 5, rows: 4, angulo: 20, celulas: {}, cenario: { partida: { x: 20, y: 60, graus: 90 }, paredes: true, obstaculos: [], vitimas: [], zona: null } },
      criterios: { chegou: false, semFalha: false, semColisao: false, pontos: false, resgatadas: 0, tempo: 0 } };
  }
  const garantirCenario = c => { if (!c.pista.cenario) c.pista.cenario = { partida: { x: 20, y: 60, graus: 90 }, paredes: false, obstaculos: [], vitimas: [], zona: null }; return c.pista.cenario; };
  const temLadrilhos = c => Object.keys(c.pista.celulas).length > 0;
  const ladrilhoPartida = c => Object.values(c.pista.celulas).some(q => q.t === 'partida');

  /* ---------- verificação do desafio ---------- */
  function verificar(c) {
    const V = [], add = (nivel, texto, dica) => V.push({ nivel, texto, dica: dica || '' }), cen = garantirCenario(c), p = c.pista;
    const W = p.cols * LADRILHO, H = p.rows * LADRILHO;
    if (temLadrilhos(c)) {
      if (!ladrilhoPartida(c)) add('erro', 'A pista de ladrilhos não tem ladrilho de partida.', 'Abra a aba Pista, monte o percurso e use "Pista aberta" como base, ou escolha outra base.');
      else { try { avisosPista(tracarRota(p)).forEach(t => add('aviso', t)); } catch (e) { /* ignora */ } }
    } else {
      if (cen.partida.x < 0 || cen.partida.x > W || cen.partida.y < 0 || cen.partida.y > H) add('erro', 'A partida está fora da arena.');
      if (cen.obstaculos.some(o => cen.partida.x >= o.x && cen.partida.x <= o.x + o.w && cen.partida.y >= o.y && cen.partida.y <= o.y + o.h)) add('erro', 'A partida está dentro de um obstáculo.');
    }
    cen.vitimas.forEach((v, i) => {
      if (v.x < 0 || v.x > W || v.y < 0 || v.y > H) add('erro', 'A vítima ' + (i + 1) + ' está fora da arena.');
      else if (cen.obstaculos.some(o => v.x >= o.x - 2.5 && v.x <= o.x + o.w + 2.5 && v.y >= o.y - 2.5 && v.y <= o.y + o.h + 2.5)) add('aviso', 'A vítima ' + (i + 1) + ' está encostada em um obstáculo: o robô pode não alcançá-la.');
      if (cen.zona && v.x >= cen.zona.x && v.x <= cen.zona.x + cen.zona.w && v.y >= cen.zona.y && v.y <= cen.zona.y + cen.zona.h) add('aviso', 'A vítima ' + (i + 1) + ' já começa dentro da área de resgate.');
    });
    const k = c.criterios;
    if (k.chegou && !Object.values(p.celulas).some(q => q.t === 'chegada')) add('erro', 'O critério "chegar ao fim" precisa de um ladrilho de chegada na pista.');
    if (k.resgatadas > 0 && !cen.zona) add('erro', 'O critério de resgate precisa de uma área de resgate.');
    if (k.resgatadas > cen.vitimas.length) add('erro', 'O critério pede ' + k.resgatadas + ' vítima(s), mas o cenário tem ' + cen.vitimas.length + '.');
    if (cen.vitimas.length && !cen.zona) add('aviso', 'Há vítimas, mas não há área de resgate.');
    if (k.pontos && !pontosMax(c)) add('erro', 'O critério "todos os pontos" não faz sentido: este cenário não tem pontos possíveis.', 'Acrescente vítimas e área de resgate, ou ladrilhos de pontuação.');
    if (k.tempo > c.tempoMax) add('aviso', 'O critério de tempo (' + k.tempo + ' s) passa do tempo máximo da prova (' + c.tempoMax + ' s).');
    if (!criteriosAtivos(c)) add('info', 'Nenhum critério marcado: o desafio só exige que o programa rode sem erro.');
    if (cen.vitimas.length > 0 && !temGarra()) add('aviso', 'O robô atual não tem garra (aba Montar): ele não consegue pegar as vítimas.');
    return V;
  }
  const criteriosAtivos = c => { const k = c.criterios; return k.chegou || k.semFalha || k.semColisao || k.pontos || k.resgatadas > 0 || k.tempo > 0; };
  const temGarra = () => estado.robo.pecas.some(p => p.tipo === 'garra');
  function pontosMax(c) {
    try { return new Sim(clonar(estado.robo), clonar(c.pista), { vars: [], funcs: [], main: [] }, { regras: pronto(c).regras }).pontosMax; } catch (e) { return 0; }
  }

  /* ---------- arena interativa ---------- */
  const W = c => c.pista.cols * LADRILHO, H = c => c.pista.rows * LADRILHO;
  const pos = (e, c) => { const r = cv.getBoundingClientRect(), k = W(c) / r.width; return [Math.max(0, Math.min(W(c), Math.round((e.clientX - r.left) * k))), Math.max(0, Math.min(H(c), Math.round((e.clientY - r.top) * k)))]; };
  const dentro = (o, x, y, m = 0) => x >= o.x - m && x <= o.x + o.w + m && y >= o.y - m && y <= o.y + o.h + m;
  function acharObjeto(c, x, y) {
    const cen = garantirCenario(c);
    for (let i = cen.vitimas.length - 1; i >= 0; i--) if (Math.hypot(cen.vitimas[i].x - x, cen.vitimas[i].y - y) <= 4.5) return { tipo: 'vitima', i };
    if (!temLadrilhos(c) && Math.hypot(cen.partida.x - x, cen.partida.y - y) <= 6) return { tipo: 'partida' };
    for (let i = cen.obstaculos.length - 1; i >= 0; i--) if (dentro(cen.obstaculos[i], x, y, 1)) return { tipo: 'obst', i };
    if (cen.zona && dentro(cen.zona, x, y)) return { tipo: 'zona' };
    return null;
  }
  const refObjeto = (c, o) => { const cen = garantirCenario(c); return o.tipo === 'vitima' ? cen.vitimas[o.i] : o.tipo === 'obst' ? cen.obstaculos[o.i] : o.tipo === 'zona' ? cen.zona : cen.partida; };

  function pintar() {
    const c = atual(); if (!c || !cv) return;
    const k = ajustarArena(cv, c.pista, 640);
    cx.setTransform(k, 0, 0, k, 0, 0);
    pintarArena(cx, c.pista, null);
    const dest = st.obj && refObjeto(c, st.obj);
    if (dest) {
      cx.save(); cx.strokeStyle = '#b84a00'; cx.lineWidth = 0.9; cx.setLineDash([2, 1.4]);
      if (st.obj.tipo === 'vitima') { cx.beginPath(); cx.arc(dest.x, dest.y, 4.2, 0, 7); cx.stroke(); }
      else if (st.obj.tipo === 'partida') { cx.beginPath(); cx.arc(dest.x, dest.y, 6, 0, 7); cx.stroke(); }
      else cx.strokeRect(dest.x - 0.8, dest.y - 0.8, dest.w + 1.6, dest.h + 1.6);
      cx.restore();
    }
    if (previa) { cx.save(); cx.strokeStyle = '#b84a00'; cx.lineWidth = 0.7; cx.setLineDash([1.5, 1]); cx.strokeRect(previa.x, previa.y, previa.w, previa.h); cx.restore(); }
  }

  function ligarArena(c) {
    cv.addEventListener('pointerdown', e => {
      const c2 = atual(); if (!c2) return;
      cv.focus(); const [x, y] = pos(e, c2), cen = garantirCenario(c2), f = st.ferramenta;
      if (f === 'sel') {
        const o = acharObjeto(c2, x, y); st.obj = o;
        if (o) { const r = refObjeto(c2, o); arrasto = { dx: x - r.x, dy: y - r.y, mexeu: false }; cv.setPointerCapture(e.pointerId); }
        pintar(); campoObjeto(); return;
      }
      if (f === 'obst' || f === 'zona') { arrasto = { x0: x, y0: y }; previa = { x, y, w: 0, h: 0 }; cv.setPointerCapture(e.pointerId); return; }
      if (f === 'viva' || f === 'morta') {
        if (cen.vitimas.length >= 30) return avisar('No máximo 30 vítimas.');
        cen.vitimas.push({ x, y, tipo: f }); st.obj = { tipo: 'vitima', i: cen.vitimas.length - 1 }; mudou(); return;
      }
      if (f === 'partida') { if (temLadrilhos(c2)) return avisar('Com ladrilhos, o robô parte do ladrilho de partida. Para escolher a posição, use uma base sem ladrilhos.'); cen.partida.x = x; cen.partida.y = y; st.obj = { tipo: 'partida' }; mudou(); return; }
      if (f === 'apagar') {
        const o = acharObjeto(c2, x, y);
        if (!o || o.tipo === 'partida') return;
        if (o.tipo === 'vitima') cen.vitimas.splice(o.i, 1); else if (o.tipo === 'obst') cen.obstaculos.splice(o.i, 1); else cen.zona = null;
        st.obj = null; mudou();
      }
    });
    cv.addEventListener('pointermove', e => {
      const c2 = atual(); if (!c2 || !arrasto) return;
      const [x, y] = pos(e, c2);
      if (st.ferramenta === 'sel' && st.obj) {
        const r = refObjeto(c2, st.obj); if (!r) return;
        let nx = x - arrasto.dx, ny = y - arrasto.dy;
        if (r.w !== undefined) { nx = Math.max(0, Math.min(W(c2) - r.w, nx)); ny = Math.max(0, Math.min(H(c2) - r.h, ny)); }
        r.x = nx; r.y = ny; arrasto.mexeu = true; pintar();
      } else if (previa) { previa = { x: Math.min(x, arrasto.x0), y: Math.min(y, arrasto.y0), w: Math.abs(x - arrasto.x0), h: Math.abs(y - arrasto.y0) }; pintar(); }
    });
    const solta = () => {
      const c2 = atual(); if (!c2 || !arrasto) return;
      const cen = garantirCenario(c2), a = arrasto; arrasto = null;
      if (st.ferramenta === 'sel') { if (a.mexeu) mudou(); return; }
      const p = previa; previa = null;
      if (!p || p.w < 2 || p.h < 2) return pintar();
      if (st.ferramenta === 'obst') { if (cen.obstaculos.length >= 40) return avisar('No máximo 40 obstáculos.'); cen.obstaculos.push({ x: p.x, y: p.y, w: p.w, h: p.h }); st.obj = { tipo: 'obst', i: cen.obstaculos.length - 1 }; }
      else { cen.zona = { x: p.x, y: p.y, w: p.w, h: p.h }; st.obj = { tipo: 'zona' }; }
      mudou();
    };
    cv.addEventListener('pointerup', solta); cv.addEventListener('pointercancel', solta);
    cv.addEventListener('keydown', e => {
      const c2 = atual(); if (!c2 || !st.obj || (e.key !== 'Delete' && e.key !== 'Backspace')) return;
      e.preventDefault(); apagarSelecionado();
    });
  }
  function apagarSelecionado() {
    const c = atual(); if (!c || !st.obj || st.obj.tipo === 'partida') return;
    const cen = garantirCenario(c);
    if (st.obj.tipo === 'vitima') cen.vitimas.splice(st.obj.i, 1); else if (st.obj.tipo === 'obst') cen.obstaculos.splice(st.obj.i, 1); else cen.zona = null;
    st.obj = null; mudou();
  }

  function campoObjeto() {
    const a = $('#ds-obj'); if (!a) return;
    a.textContent = '';
    const c = atual(); if (!c) return;
    const o = st.obj, r = o && refObjeto(c, o);
    if (!r) return a.append(el('p', { class: 'nota' }, 'Nada selecionado. Com "Selecionar e mover", clique em um objeto da arena para ver e editar as medidas (em cm).'));
    const nm = (rot, chave, mn, mx, pa) => campoL(rot, numero(r[chave], mn, mx, pa, v => { r[chave] = v; guardar(); pintar(); resumo(); }));
    const nome = { vitima: 'Vítima ' + (o.i + 1), obst: 'Obstáculo ' + ((o.i || 0) + 1), zona: 'Área de resgate', partida: 'Partida' }[o.tipo];
    const campos = [nm('x (cm)', 'x', 0, W(c), 1), nm('y (cm)', 'y', 0, H(c), 1)];
    if (o.tipo === 'obst' || o.tipo === 'zona') campos.push(nm('largura (cm)', 'w', 1, 300, 1), nm('altura (cm)', 'h', 1, 300, 1));
    if (o.tipo === 'vitima') campos.push(campoL('Tipo', opcoes([['viva', 'viva'], ['morta', 'morta']], r.tipo, v => { r.tipo = v; guardar(); pintar(); resumo(); })));
    if (o.tipo === 'partida') campos.push(nm('direção (graus)', 'graus', -360, 360, 15));
    a.append(el('h4', null, nome), el('div', { class: 'campos-l' }, ...campos),
      o.tipo === 'partida' ? el('p', { class: 'nota' }, '0° aponta para cima; 90° para a direita; 180° para baixo; 270° para a esquerda.') : el('div', { class: 'linha-botoes' }, el('button', { id: 'ds-apagar-sel', onclick: apagarSelecionado }, 'Apagar o selecionado')));
  }

  function mudou() { guardar(); pintar(); campoObjeto(); resumo(); }

  /* ---------- painéis ---------- */
  function resumo() {
    const a = $('#ds-resumo'); if (!a) return;
    const c = atual(); a.textContent = '';
    if (!c) return;
    const cen = garantirCenario(c), V = verificar(c), pm = pontosMax(c);
    a.append(el('div', { class: 'kpis' }, kpi('Arena', c.pista.cols * LADRILHO + ' × ' + c.pista.rows * LADRILHO + ' cm'), kpi('Obstáculos', String(cen.obstaculos.length)), kpi('Vítimas', cen.vitimas.length + ' (' + cen.vitimas.filter(v => v.tipo === 'viva').length + ' vivas)'), kpi('Pontos possíveis', String(pm), 'com o robô atual e as regras do desafio')),
      V.length ? listaAvisos(V) : el('p', { class: 'nota ok' }, 'O cenário passou nas verificações.'));
  }

  function dadosCard(c) {
    const set = (k, v) => { c[k] = v; if (k === 'nome') c.pista.nome = v; guardar(); if (k === 'nome') lista(); resumo(); };
    const nome = el('input', { type: 'text', id: 'ds-nome', maxlength: '30', value: c.nome }); nome.addEventListener('change', () => set('nome', nome.value.trim() || 'Desafio'));
    const obj = el('textarea', { id: 'ds-objetivo', rows: '3', maxlength: '400' }); obj.value = c.objetivo; obj.addEventListener('change', () => set('objetivo', obj.value));
    const nivel = opcoes(Object.entries(NIVEIS), c.nivel, v => { Object.assign(c, { nivel: v }, NIVEL_PRESET[v]); guardar(); montar(); }, 'ds-nivel');
    const ruido = el('input', { type: 'checkbox', id: 'ds-ruido' }); ruido.checked = c.ruido; ruido.addEventListener('change', () => set('ruido', ruido.checked));
    return cartao('Dados e dificuldade', [
      el('div', { class: 'campos-l' }, campoL('Nome', nome), campoL('Nível', nivel, 'Aplica ruído, física e colisão típicos do nível; ajuste abaixo se quiser.'),
        campoL('Tempo máximo da prova (s)', numero(c.tempoMax, 30, 1800, 10, v => set('tempoMax', v), 'ds-tempo')),
        campoL('Física', opcoes([['basica', 'Básica'], ['realista', 'Realista']], c.fisica, v => set('fisica', v), 'ds-fisica')),
        campoL('Colisão com obstáculo', opcoes([['falha', 'Reprova (falha de progresso)'], ['registrar', 'Só registra e quica']], c.colisao, v => set('colisao', v), 'ds-colisao')),
        el('label', { class: 'marca-caixa' }, ruido, ' Ruído nos sensores'),
        campoL('Vítima viva (pontos)', numero(c.vitimaViva, 0, 200, 1, v => set('vitimaViva', v), 'ds-viva')), campoL('Vítima morta (pontos)', numero(c.vitimaMorta, 0, 200, 1, v => set('vitimaMorta', v), 'ds-morta'))),
      campoL('Objetivo (aparece para quem faz o desafio)', obj)]);
  }

  function arenaCard(c) {
    const cen = garantirCenario(c);
    cv = el('canvas', { class: 'arena-mod', id: 'ds-arena', tabindex: '0', 'aria-label': 'Arena do desafio: desenhe obstáculos, vítimas e a área de resgate' }); cx = cv.getContext('2d');
    ligarArena(c);
    const ferr = el('div', { class: 'linha-botoes', role: 'group', 'aria-label': 'Ferramentas' }, ...FERRAMENTAS.map(([k, t]) => el('button', { id: 'ds-f-' + k, class: st.ferramenta === k ? 'ligado' : '', onclick: () => { st.ferramenta = k; document.querySelectorAll('[id^="ds-f-"]').forEach(b => b.classList.toggle('ligado', b.id === 'ds-f-' + k)); } }, t)));
    const base = el('select', { id: 'ds-base' }, el('option', { value: 'manter' }, 'Manter a base atual'), el('option', { value: 'vazia' }, 'Sala sem ladrilhos (sem linha)'),
      ...['volta', 'curvas', 'obr', 'rampas'].map(k => el('option', { value: k }, 'Ladrilhos: ' + PISTAS[k].nome)), el('option', { value: 'atual' }, 'Ladrilhos: pista aberta na aba Pista (' + estado.pista.nome + ')'));
    base.value = 'manter';
    base.addEventListener('change', () => {
      const v = base.value; if (v === 'manter') return;
      const o = v === 'vazia' ? { cols: c.pista.cols, rows: c.pista.rows, angulo: 20, celulas: {} } : clonar(v === 'atual' ? estado.pista : PISTAS[v]);
      Object.assign(c.pista, { cols: o.cols, rows: o.rows, angulo: o.angulo || 20, celulas: clonar(o.celulas) });
      st.obj = null; guardar(); montar();
    });
    const tam = (rot, k, mn, mx) => campoL(rot, numero(c.pista[k], mn, mx, 1, v => {
      c.pista[k] = Math.round(v);
      for (const key of Object.keys(c.pista.celulas)) { const [cc, rr] = key.split(',').map(Number); if (cc >= c.pista.cols || rr >= c.pista.rows) delete c.pista.celulas[key]; }
      const cen2 = garantirCenario(c); cen2.vitimas = cen2.vitimas.filter(q => q.x <= W(c) && q.y <= H(c)); cen2.obstaculos = cen2.obstaculos.filter(q => q.x < W(c) && q.y < H(c));
      guardar(); pintar(); resumo();
    }, 'ds-' + k));
    const paredes = el('input', { type: 'checkbox', id: 'ds-paredes' }); paredes.checked = cen.paredes; paredes.addEventListener('change', () => { cen.paredes = paredes.checked; mudou(); });
    return cartao('Arena', [ferr,
      el('div', { class: 'arena-quadro' }, cv),
      el('p', { class: 'nota' }, 'Obstáculo e área de resgate: arraste na arena para desenhar. Vítima e partida: um clique. Medidas em cm, de 1 em 1.'),
      el('div', { id: 'ds-obj' }),
      el('div', { class: 'campos-l' }, campoL('Base de ladrilhos', base, 'Trocar a base substitui os ladrilhos; obstáculos e vítimas ficam.'), tam('Colunas (30 cm cada)', 'cols', 2, 8), tam('Linhas (30 cm cada)', 'rows', 2, 6), el('label', { class: 'marca-caixa' }, paredes, ' Paredes ao redor'))]);
  }

  function criteriosCard(c) {
    const k = c.criterios;
    const cx_ = (id, rot, chave) => { const i = el('input', { type: 'checkbox', id }); i.checked = !!k[chave]; i.addEventListener('change', () => { k[chave] = i.checked; guardar(); resumo(); lista(); }); return el('label', { class: 'marca-caixa' }, i, ' ' + rot); };
    return cartao('Critérios de aprovação', [
      el('div', { class: 'campos-l' }, cx_('ds-c-chegou', 'Chegar ao fim da pista', 'chegou'), cx_('ds-c-pontos', 'Fazer todos os pontos possíveis', 'pontos'), cx_('ds-c-falha', 'Sem falhas de progresso', 'semFalha'), cx_('ds-c-colisao', 'Sem colisões', 'semColisao'),
        campoL('Vítimas levadas à área (mínimo; 0 = não exige)', numero(k.resgatadas, 0, 30, 1, v => { k.resgatadas = Math.round(v); guardar(); resumo(); }, 'ds-c-resgatadas')),
        campoL('Tempo máximo para terminar (s; 0 = não exige)', numero(k.tempo, 0, 1800, 5, v => { k.tempo = v; guardar(); resumo(); }, 'ds-c-tempo'))),
      el('p', { class: 'nota' }, 'O desafio é aprovado quando todos os critérios marcados são cumpridos. Sem nenhum marcado, só exige um programa sem erro de execução.')]);
  }

  function avaliar() {
    const c = atual(); if (!c) return;
    const prog = programaAtual();
    if (estado.fonteProg === 'blocos' && !estado.programa.main.length) return avisar('O programa em blocos está vazio.');
    if (estado.fonteProg === 'js' && !estado.academia.js.trim()) return avisar('O código JavaScript está vazio.');
    const erros = verificar(c).filter(v => v.nivel === 'erro');
    if (erros.length) return avisar('Corrija primeiro: ' + erros[0].texto);
    const b = $('#ds-avaliar'); b.disabled = true; b.textContent = 'Rodando…';
    setTimeout(() => {
      try {
        const d = pronto(c);
        const r = avaliarDesafio(d, estado.robo, prog, { fisica: Object.assign({}, estado.fisica, { modo: c.fisica }), ruido: c.ruido });
        if (r.erro) avisar(r.erro); else { Registro.adicionar(r.rec); TELAS.desempenho.avisarNovo(); st.resultado[c.id] = r; }
      } catch (e) { avisar('Não foi possível rodar: ' + e.message); }
      montarResultado();
      b.disabled = false; b.textContent = 'Avaliar com o programa atual';
    }, 20);
  }
  function montarResultado() {
    const a = $('#ds-res'); if (!a) return;
    a.textContent = '';
    const c = atual(), r = c && st.resultado[c.id];
    if (!r) return;
    a.append(...[el('h4', null, r.aprovado ? 'Resultado: atende todos os critérios' : 'Resultado: não atende todos os critérios'),
      tabela(['Critério', 'Medido', 'Situação'], r.criterios.map(q => ({ c: [q.texto, q.medido, selo(q.ok ? 'atende' : 'não atende', q.ok ? 'ok' : 'erro')] }))),
      r.erroPrograma ? el('p', { class: 'nota ruim' }, 'Erro no programa: ' + r.erroPrograma) : null,
      el('div', { class: 'linha-botoes' }, el('button', { id: 'ds-replay', onclick: () => TELAS.replay.abrirExecucao(r.rec.id) }, 'Abrir no Replay'))].filter(Boolean));
  }

  function acoesCard(c) {
    return cartao('Testar este desafio', [
      el('p', null, 'Roda o robô e o programa atuais (' + (estado.fonteProg === 'js' ? 'JavaScript da Academia' : 'blocos') + ') neste cenário, com a dificuldade e os critérios acima. O resultado entra no histórico de Desempenho.'),
      el('div', { class: 'linha-botoes' },
        el('button', { class: 'principal', id: 'ds-avaliar', onclick: avaliar }, 'Avaliar com o programa atual'),
        el('button', { id: 'ds-competicao', onclick: () => { MODULOS.competicao.escolher('d:' + c.id); abrirAba('competicao'); } }, 'Abrir na Competição (ao vivo)'),
        el('button', { id: 'ds-academia', onclick: () => { TELAS.academia.st.guia = 'desafios'; TELAS.academia.st.desafio = c.id; abrirAba('academia'); } }, 'Ver na Academia')),
      el('div', { id: 'ds-res' })], { dir: [selo('simulação', 'sim')] });
  }

  function gerenciarCard(c) {
    return cartao('Salvar e compartilhar', [
      el('p', { class: 'nota' }, 'Os desafios ficam salvos no projeto (botão "Salvar projeto") e neste navegador. Para levar a outro computador, exporte em JSON.'),
      el('div', { class: 'linha-botoes' },
        el('button', { id: 'ds-duplicar', onclick: () => { const n = clonar(c); n.id = novoId(); n.nome = (c.nome + ' (2)').slice(0, 30); n.pista.nome = n.nome; lista_().push(n); st.sel = n.id; st.obj = null; guardar(); montar(); } }, 'Duplicar'),
        el('button', { id: 'ds-exportar-um', onclick: () => baixar('desafio_' + c.nome.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').toLowerCase() + '.json', JSON.stringify({ formato: 'oficina-obr-desafios', versao: 1, desafios: [c] }, null, 1)) }, 'Exportar este (JSON)'),
        el('button', { id: 'ds-excluir', onclick: e => {
          const b = e.currentTarget;
          if (b.textContent !== 'Toque de novo para excluir') { b.textContent = 'Toque de novo para excluir'; setTimeout(() => { if (b.isConnected) b.textContent = 'Excluir'; }, 3000); return; }
          estado.desafios = lista_().filter(d => d.id !== c.id); st.sel = estado.desafios[0] ? estado.desafios[0].id : null; st.obj = null; guardar(); montar();
        } }, 'Excluir'))]);
  }

  /* ---------- lista e tela ---------- */
  function lista() {
    const a = $('#ds-lista'); if (!a) return;
    a.textContent = '';
    if (!lista_().length) return a.append(el('p', { class: 'nota' }, 'Nenhum desafio criado ainda. Crie um em branco ou parta de um modelo.'));
    a.append(el('ul', { class: 'lista-sel' }, ...lista_().map(d => el('li', null, el('button', { id: 'ds-item-' + d.id, 'aria-pressed': String(d.id === st.sel), onclick: () => { st.sel = d.id; st.obj = null; montar(); } },
      el('b', null, d.nome), el('small', null, NIVEIS[d.nivel] + ' · ' + d.tempoMax + ' s · ' + (garantirCenario(d).vitimas.length ? garantirCenario(d).vitimas.length + ' vítima(s) · ' : '') + criteriosDe(d).length + ' critério(s)'))))));
  }

  function importar(texto) {
    let dados;
    try { dados = JSON.parse(texto); } catch (e) { return avisar('Esse arquivo não é um JSON válido.'); }
    const l = Array.isArray(dados) ? dados : dados && Array.isArray(dados.desafios) ? dados.desafios : null;
    if (!l) return avisar('Esse arquivo não tem desafios do Astro Simulation.');
    const novos = saneDesafios(l);
    if (!novos.length) return avisar('Nenhum desafio válido no arquivo.');
    const ids = new Set(lista_().map(d => d.id));
    let n = 0;
    for (const d of novos) { if (lista_().length >= 40) break; if (ids.has(d.id)) d.id = novoId(); lista_().push(d); n++; st.sel = d.id; }
    guardar(); montar(); avisar(n + ' desafio(s) importado(s).');
  }

  function montar() {
    const R = raiz(); R.textContent = '';
    if (!lista_().some(d => d.id === st.sel)) st.sel = lista_()[0] ? lista_()[0].id : null;
    const c = atual();
    const modelos = [...DESAFIOS.map(d => [d.id, d.titulo]), ['atual', 'Pista aberta na aba Pista (' + estado.pista.nome + ')']];
    const modeloSel = opcoes(modelos, st.modelo, v => { st.modelo = v; }, 'ds-modelo');
    const arq = el('input', { type: 'file', accept: '.json,application/json', id: 'ds-arquivo', hidden: 'hidden' });
    arq.addEventListener('change', async () => { const f = arq.files[0]; arq.value = ''; if (f) importar(await f.text()); });
    const esq = cartao('Desafios criados', [el('div', { id: 'ds-lista' }),
      el('div', { class: 'linha-botoes' }, el('button', { class: 'principal', id: 'ds-novo', onclick: () => { if (lista_().length >= 40) return avisar('No máximo 40 desafios.'); const n = vazio(); lista_().push(n); st.sel = n.id; st.obj = null; guardar(); montar(); } }, 'Novo desafio em branco')),
      el('h4', null, 'Partir de um modelo'),
      el('div', { class: 'campos-l' }, campoL('Modelo', modeloSel)),
      el('div', { class: 'linha-botoes' }, el('button', { id: 'ds-de-modelo', onclick: () => {
        if (lista_().length >= 40) return avisar('No máximo 40 desafios.');
        let n;
        if (st.modelo === 'atual') { n = vazio(); n.nome = 'Pista aberta'; n.pista = Object.assign(clonar(estado.pista), { nome: n.nome }); garantirCenario(n); n.criterios.chegou = Object.values(n.pista.celulas).some(q => q.t === 'chegada'); }
        else n = deModelo(DESAFIOS.find(d => d.id === st.modelo));
        n.nome = n.nome.slice(0, 30); n.pista.nome = n.nome; lista_().push(n); st.sel = n.id; st.obj = null; guardar(); montar();
      } }, 'Criar a partir do modelo')),
      el('h4', null, 'Arquivo'),
      el('div', { class: 'linha-botoes' }, el('button', { id: 'ds-importar', onclick: () => arq.click() }, 'Importar JSON'), arq,
        el('button', { id: 'ds-exportar', disabled: lista_().length ? null : 'disabled', onclick: () => baixar('desafios_' + nomeArquivo() + '.json', JSON.stringify({ formato: 'oficina-obr-desafios', versao: 1, desafios: lista_() }, null, 1)) }, 'Exportar todos (JSON)'))]);
    const dir = c ? el('div', { class: 'grade-1' }, dadosCard(c), arenaCard(c), cartao('Verificação do cenário', [el('div', { id: 'ds-resumo' })]), criteriosCard(c), acoesCard(c), gerenciarCard(c))
      : cartao('Editor', [el('p', null, 'Crie um desafio para montar um cenário de treino: obstáculos livres, vítimas vivas e mortas, área de resgate, dificuldade e critérios de aprovação.'), el('p', { class: 'nota' }, 'Os desafios criados aparecem na Competição (prova) e na Academia (desafios do robô).')]);
    R.append(el('div', { class: 'mod-pag' }, topoMod('Editor de desafios', 'Monte cenários de treino com obstáculos personalizados, vítimas e área de resgate, defina a dificuldade e os critérios, e salve para usar na Competição e na Academia.'), el('div', { class: 'duas-col' }, esq, dir)));
    lista();
    if (c) { pintar(); campoObjeto(); resumo(); montarResultado(); }
  }

  MODULOS.desafios = {
    iniciar() { montar(); }, abrir() { montar(); },
    atualizar(oque) { if (oque === 'robo' || oque === 'pista') { resumo(); } },
    projetoAberto() { st.sel = null; st.obj = null; st.resultado = {}; montar(); },
  };
  return {
    st, montar,
    /* para a Competição: nome, pista e regras de cada desafio criado */
    lista: () => lista_().map(d => ({ id: d.id, nome: d.nome, pista: d.pista, regras: pronto(d).regras, ruido: d.ruido, fisica: d.fisica })),
    /* para a Academia: no formato que avaliarDesafio usa */
    prontos: () => lista_().map(pronto),
  };
})();

TELAS.desafios = Desafios;
